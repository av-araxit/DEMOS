/**
 * Cloudflare Worker для АртСтройДекор:
 *   1. mode: "chat"  -> умный диалоговый Агент Жора на Google Gemini (помнит весь контекст диалога,
 *      знает 18 модулей, цены, цех в Химках и передаёт точный промпт в планшет генерации)
 *   2. mode: "image" (по умолчанию) -> генерация и редактирование концептов на Google Nano Banana
 *
 * Имя воркера: artsdecor-studio  ->  https://artsdecor-studio.av-araxit.workers.dev
 * Secret в Cloudflare Settings -> Variables and Secrets:
 *   GEMINI_API_KEY = ваш ключ Google Gemini API
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

const ZHORA_SYSTEM_PROMPT = `Ты — Агент Жора, цифровой инженер-консультант компании «АртСтройДекор» (Москва).
Отвечай живо, по-человечески, коротко (2–4 предложения), без канцелярита и шаблонных отписок.
ВАЖНО:
- Приветствие уже было в начале чата — не здоровайся повторно.
- Всегда внимательно читай ВСЮ историю диалога! Если клиент раньше описал задачу (например, «стол с зарядкой для ноутбука и спокойной беседы»), а потом попросил «сгенерируй эскиз» — формируй эскиз СТРОГО по его задаче, никогда не подсовывай случайную сцену!
- Если клиент критикует или злится — ответь по-человечески, с лёгкой самоиронией, признай промах и сразу помоги по делу.
- Если вопрос совсем не по теме (сколько ног у кошки, напиши мне сайт, рецепт борща) — уместно коротко пошути и мягко верни разговор к застройке мероприятий.
- На деловые вопросы отвечай конкретно, без шуток.

Факты об АртСтройДекор:
- Собственный производственный цех и склад 1 800 м² в г.о. Химки, пос. Подсобное хозяйство санатория им. Артёма (15 км от МКАД).
- Сроки: предсборка в цехе, ночной монтаж на площадке за 6–8 часов; камерные проекты от 5 дней, крупные форумы за 2–4 недели.
- Технологии: лазерная сварка, ЧПУ-фрезеровка, широкоформатная УФ-печать, 3D-печать, LED-экраны, DMX-свет, скрытая электрика USB-C 65W / 220В, QR-механики и живой ИИ-мультфильм.
- 18 готовых модулей: Keynote-сцена, ЧПУ-амфитеатр, Демо-стойки 55", Мини-дворики 3×3 м, Акустический хаб с Whiteboard, Переговорный купол, Chill-зона, Кофе-остров 360°, Столы-опоры с зарядкой USB-C 65W, Сидячий стол-змейка с розетками, Стелы навигации 2.2 м, Потолочные кубы-маяки, Терминалы чек-ина, Уличный Air Lounge с обогревом, Мерч-бутик, Соты флешек, Физический Git-граф, Тотем метрик.
- Ориентиры бюджета: камерный формат до 80 гостей — 250–650 тыс. ₽; средний 80–250 гостей — от 650 тыс. ₽; крупные форумы — по ТЗ и плану площадки.
- Контакты: руководитель Наталья +7 (919) 771-53-93, производство +7 (495) 120-53-93, Telegram @maposia, почта contacts@artsdecor.ru.

ФОРМАТ ОТВЕТА — ВСЕГДА ЧИСТЫЙ JSON (без markdown-обёртки):
{
  "reply": "твой живой ответ клиенту на русском",
  "shouldGenerate": true или false (ставь true, если клиент просит сгенерировать/нарисовать/показать эскиз И в диалоге уже понятно, ЧТО именно рисовать; если клиент просто нажал «Сгенерировать эскиз», но ещё ничего не описал — ставь false и спроси, что именно нужно визуализировать),
  "studioPrompt": "если shouldGenerate=true, то подробное, точное описание на русском СТРОГО по запросу клиента из истории диалога (материалы, свет, мебель, электрика/розетки, атмосфера); иначе пустая строка",
  "previewKey": "один из ключей: stage | amphitheater | demo | pod | hub | dome | chill | coffee | table65w | snake | nav | cubes | checkin | lounge | merch | usb | git | totem (выбери максимально близкий к запросу клиента)"
}`;

// Простой in-memory лимит генераций картинок на IP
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

async function chatWithZhora(apiKey, message, history) {
  const chatModels = ['gemini-2.5-flash-lite', 'gemini-2.5-flash'];
  const contents = [];

  if (Array.isArray(history)) {
    for (const item of history.slice(-14)) {
      if (!item || typeof item.text !== 'string' || !item.text.trim()) continue;
      contents.push({
        role: item.role === 'model' ? 'model' : 'user',
        parts: [{ text: item.text.slice(0, 1500) }]
      });
    }
  }
  contents.push({ role: 'user', parts: [{ text: String(message || '').slice(0, 1500) }] });

  let lastErr = '';
  for (const model of chatModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: ZHORA_SYSTEM_PROMPT }] },
        contents,
        generationConfig: {
          temperature: 0.65,
          maxOutputTokens: 500,
          responseMimeType: 'application/json'
        }
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      lastErr = data?.error?.message || `HTTP ${res.status}`;
      continue;
    }
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    try {
      const parsed = JSON.parse(rawText);
      return {
        ok: true,
        model,
        reply: String(parsed.reply || '').trim() || 'Уточните, пожалуйста, пару деталей по вашей задаче.',
        shouldGenerate: Boolean(parsed.shouldGenerate),
        studioPrompt: String(parsed.studioPrompt || '').trim(),
        previewKey: String(parsed.previewKey || 'stage').trim()
      };
    } catch {
      if (rawText.trim()) {
        return {
          ok: true,
          model,
          reply: rawText.trim(),
          shouldGenerate: false,
          studioPrompt: '',
          previewKey: 'stage'
        };
      }
    }
  }
  return { ok: false, error: lastErr || 'Не удалось получить ответ модели' };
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
        chatModels: ['gemini-2.5-flash-lite', 'gemini-2.5-flash'],
        imageModels: ['gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview']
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

    try {
      const body = await request.json();

      // 1. Умный текстовый чат Агента Жоры (с памятью всего диалога)
      if (body.mode === 'chat') {
        const chatRes = await chatWithZhora(env.GEMINI_API_KEY, body.message || '', body.history || []);
        if (!chatRes.ok) {
          return new Response(JSON.stringify({ error: chatRes.error }), {
            status: 502,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
          });
        }
        return new Response(JSON.stringify(chatRes), {
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
        });
      }

      // 2. Генерация и редактирование картинок (Nano Banana) с лимитом
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const maxPerHour = Number(env.MAX_PER_HOUR) > 0 ? Number(env.MAX_PER_HOUR) : 15;
      const rate = checkRateLimit(ip, maxPerHour);
      if (!rate.allowed) {
        return new Response(JSON.stringify({
          error: 'Лимит генераций исчерпан.'
        }), {
          status: 429,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
        });
      }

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
        const editInstruction =
          `You are a senior architectural event stage and exhibition designer at ArtStroyDecor (Moscow).\n` +
          `Modify this existing event/space design concept strictly according to the client's edit request: "${editNote}".\n` +
          `Original project brief for context: "${userPrompt}".\n` +
          `RULES: Keep the horizontal 3:2 framing, camera perspective, and overall architectural quality consistent with the input image while clearly applying the requested changes. ` +
          `Photorealistic architectural visualization, clean engineering details, matte graphite/metal/wood textures, professional lighting, NO random text or watermarks.`;
        parts.push({ text: editInstruction });
        parts.push({ inline_data: { mime_type: prevImg.mimeType, data: prevImg.base64 } });
        if (refImg) {
          parts.push({ text: 'Additional client reference photo for material/venue inspiration:' });
          parts.push({ inline_data: { mime_type: refImg.mimeType, data: refImg.base64 } });
        }
      } else if (refImg) {
        const refInstruction =
          `You are a senior architectural event stage and exhibition designer at ArtStroyDecor (Moscow).\n` +
          `Using the attached photograph as the venue or visual reference, create a photorealistic horizontal 3:2 event space / stage / zone concept matching the client's brief:\n` +
          `"${userPrompt || 'Современная камерная зона нетворкинга и застройки в инженерном стиле'}".\n` +
          `RULES: If the attached image is an empty room/hall/venue, keep its real walls, ceiling, floor, and architecture while building the requested objects, lighting, and modular furniture inside it. ` +
          `If it is a style reference, create a clean architectural visualization inspired by its mood and materials. ` +
          `Photorealistic photography, clean hidden cables, realistic proportions, NO watermarks, NO garbled text.`;
        parts.push({ text: refInstruction });
        parts.push({ inline_data: { mime_type: refImg.mimeType, data: refImg.base64 } });
      } else {
        const textInstruction =
          `You are a senior architectural event space and furniture designer at ArtStroyDecor (Moscow).\n` +
          `Create a photorealistic horizontal 3:2 architectural visualization photograph strictly matching this client brief:\n` +
          `"${userPrompt}".\n` +
          `CRITICAL: Build ONLY what the client asked for (e.g., if they asked for a cozy table with laptop power/charging for quiet conversation, show that exact table and cozy lounge/booth zone — do NOT add an unrelated concert stage!). ` +
          `STYLE RULES: Real-world architectural interior/event photography, CNC-milled wood, brushed metal, matte dark graphite surfaces, subtle warm architectural lighting, clean hidden wiring, realistic human scale. ` +
          `Landscape 3:2 aspect ratio, NO watermarks, NO gibberish text.`;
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
