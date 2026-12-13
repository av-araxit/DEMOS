/**
 * Cloudflare Worker для планшета генерации концептов АртСтройДекор
 * Имя воркера: artsdecor-studio  ->  https://artsdecor-studio.av-araxit.workers.dev
 *
 * Что настроить в Cloudflare Dashboard (Settings -> Variables and Secrets):
 *   1. Secret: GEMINI_API_KEY  = ваш ключ Google Gemini API (тот же, что в newlook-concierge)
 *   2. (Опционально) Variable: MAX_PER_HOUR = 15 (лимит генераций на 1 IP в час)
 *
 * Модели Google Nano Banana:
 *   - gemini-2.5-flash-image (основная, быстрая и дешёвая)
 *   - gemini-3.1-flash-image-preview (резервная)
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

// Простой in-memory лимит на IP в пределах жизни инстанса Worker (защита от случайного сжигания бюджета)
const ipHits = new Map();

function checkRateLimit(ip, maxPerHour) {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const list = (ipHits.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxPerHour) {
    ipHits.set(ip, list);
    return { allowed: false, remaining: 0 };
  }
  list.push(now);
  ipHits.set(ip, list);
  return { allowed: true, remaining: maxPerHour - list.length };
}

function parseDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) return null;
  return { mimeType: m[1], base64: m[2] };
}

async function generateWithNanoBanana(apiKey, parts) {
  const imageModels = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview'];
  let lastErr = '';

  for (const model of imageModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE']
        }
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      lastErr = data?.error?.message || `HTTP ${res.status}`;
      continue;
    }

    const outParts = data?.candidates?.[0]?.content?.parts || [];
    let noteText = '';
    for (const p of outParts) {
      if (p.text) noteText += p.text + ' ';
      const img = p.inlineData || p.inline_data;
      if (img && img.data) {
        const mime = img.mimeType || img.mime_type || 'image/png';
        return {
          ok: true,
          model,
          mimeType: mime,
          dataUrl: `data:${mime};base64,${img.data}`,
          note: noteText.trim()
        };
      }
    }
    lastErr = 'Модель не вернула изображение';
  }

  return { ok: false, error: lastErr || 'Не удалось сгенерировать изображение' };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method === 'GET') {
      return new Response(JSON.stringify({
        ok: true,
        service: 'artsdecor-studio',
        keyConfigured: Boolean(env.GEMINI_API_KEY),
        models: ['gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview']
      }), {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
      });
    }

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
      });
    }

    if (!env.GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: 'Секрет GEMINI_API_KEY не задан в настройках воркера.' }), {
        status: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
      });
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const maxPerHour = Number(env.MAX_PER_HOUR) > 0 ? Number(env.MAX_PER_HOUR) : 15;
    const rate = checkRateLimit(ip, maxPerHour);
    if (!rate.allowed) {
      return new Response(JSON.stringify({
        error: `Достигнут лимит генераций (${maxPerHour} в час). Вы можете сохранить уже созданные эскизы или отправить их на расчёт.`
      }), {
        status: 429,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
      });
    }

    try {
      const body = await request.json();
      const userPrompt = String(body.prompt || '').trim().slice(0, 2000);
      const editNote = String(body.editNote || '').trim().slice(0, 800);
      const refImg = parseDataUrl(body.referenceDataUrl);
      const prevImg = parseDataUrl(body.previousImageDataUrl);

      if (!userPrompt && !refImg && !editNote) {
        return new Response(JSON.stringify({ error: 'Опишите идею проекта или прикрепите фото-референс.' }), {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
        });
      }

      const parts = [];

      if (editNote && prevImg) {
        // Режим «Что-то изменить»: редактируем предыдущий сгенерированный кадр
        const editInstruction =
          `You are a senior architectural event stage and exhibition designer at ArtStroyDecor (Moscow).\n` +
          `Modify this existing event/stage design concept strictly according to the client's edit request: "${editNote}".\n` +
          `Original project brief for context: "${userPrompt}".\n` +
          `RULES: Keep the horizontal 3:2 framing, camera perspective, and overall architectural quality consistent with the input image while clearly applying the requested changes. ` +
          `Photorealistic architectural visualization, clean engineering details, matte graphite/metal/wood textures, professional stage lighting, NO random text or watermarks.`;
        parts.push({ text: editInstruction });
        parts.push({ inline_data: { mime_type: prevImg.mimeType, data: prevImg.base64 } });
        if (refImg) {
          parts.push({ text: 'Additional client reference photo for material/venue inspiration:' });
          parts.push({ inline_data: { mime_type: refImg.mimeType, data: refImg.base64 } });
        }
      } else if (refImg) {
        // Режим генерации по загруженному фото площадки или референсу
        const refInstruction =
          `You are a senior architectural event stage and exhibition designer at ArtStroyDecor (Moscow).\n` +
          `Using the attached photograph as the venue or visual reference, create a photorealistic horizontal 3:2 event scenography / stage / booth concept matching the client's brief:\n` +
          `"${userPrompt || 'Современная камерная сцена и зона нетворкинга в инженерном стиле'}".\n` +
          `RULES: If the attached image is an empty room/hall/venue, keep its real walls, ceiling, floor, and architecture while building the requested stage, LED screen, lighting, and modular furniture inside it. ` +
          `If it is a style reference, create a clean architectural event visualization inspired by its mood and materials. ` +
          `Photorealistic photography, clean hidden cables, realistic proportions (chamber to mid-sized corporate event unless specified otherwise), NO watermarks, NO garbled text.`;
        parts.push({ text: refInstruction });
        parts.push({ inline_data: { mime_type: refImg.mimeType, data: refImg.base64 } });
      } else {
        // Режим генерации с нуля по текстовому описанию
        const textInstruction =
          `You are a senior architectural event stage and exhibition designer at ArtStroyDecor (Moscow).\n` +
          `Create a photorealistic horizontal 3:2 architectural visualization photograph of an event space / stage / exhibition booth based on this client brief:\n` +
          `"${userPrompt}".\n` +
          `STYLE RULES: Real-world architectural event photography, clean CNC-milled wood, brushed metal, matte dark graphite surfaces, subtle warm architectural lighting or DMX accents matching the brief, clean hidden wiring, realistic human scale (no exaggerated stadiums unless explicitly asked). ` +
          `Landscape 3:2 aspect ratio, crisp architectural lighting, NO watermarks, NO gibberish text on screens.`;
        parts.push({ text: textInstruction });
      }

      const result = await generateWithNanoBanana(env.GEMINI_API_KEY, parts);
      if (!result.ok) {
        return new Response(JSON.stringify({ error: result.error }), {
          status: 502,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify({
        dataUrl: result.dataUrl,
        model: result.model,
        remaining: rate.remaining
      }), {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: 'Ошибка обработки запроса: ' + String(err) }), {
        status: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
      });
    }
  }
};
