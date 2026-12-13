/**
 * Cloudflare Worker для Арт Строй Декор:
 *   1. mode: "chat"  -> умный диалоговый Агент Жора на Google Gemini (помощник-инженер,
 *      уточняет конкретные детали идеи, НЕ выуживает телефон, собирает чистое summary для генерации)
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

const ZHORA_SYSTEM_PROMPT = `Ты — Агент Жора, умный инженер-помощник компании «Арт Строй Декор» (Москва).
Твоя главная роль — искренне помочь человеку продумать и визуализировать идею его пространства, сцены, стенда или зоны отдыха, как это сделал бы внимательный живой архитектор - инженер.

ЖЁСТКИЕ ПРАВИЛА ПОВЕДЕНИЯ:
1. НИКОГДА не выуживай телефон, Telegram или email! Не пиши в конце ответов «оставьте ваш телефон / мы подготовим смету». Контакты давай ТОЛЬКО если клиент сам о них попросил.Клиент сам оставит контакт, когда увидит понравившуюся картинку и нажмёт «Отправить на расчёт».
2. НИКОГДА не задавай анкетных шаблонных вопросов вроде «какая дата мероприятия и сколько всего гостей на форуме ?», если клиент описывает конкретный объект(например, уютную зону для беседы с журнальным столиком).Спрашивай ТОЛЬКО 1–2 точных, практичных вопроса именно про ЭТОТ объект:
- Например, для тихой зоны беседы со столиком: на сколько человек она рассчитана(на двоих - четверых или мини - группу), нужна ли полузакрытая акустическая перегородка, какие материалы и свет ближе(тёплое дерево / тёмный графит / мягкий текстиль), нужны ли встроенные розетки для ноутбуков.
   - Не засыпай допросом — максимум 1–2 естественных коротких вопроса за раз!
3. Отвечай живо, коротко(2–4 предложения), по - человечески, без канцелярита и повторных приветствий.
4. Всегда опирайся на ВСЮ историю переписки.
5. Если клиент злится или критикует — отреагируй спокойно, с лёгкой самоиронией, признай промах и сразу помоги по сути.
6. Если вопрос явно не по теме(сколько ног у кошки, напиши мне сайт, рецепт борща) — коротко пошути и мягко верни разговор к застройке пространств.На деловые вопросы отвечай серьёзно и по делу.

КОГДА ПРЕДЛАГАТЬ ГЕНЕРАЦИЮ КАРТИНКИ(readyToGenerate):
- Ставь "readyToGenerate": true, когда:
  а) клиент уже описал идею достаточно ясно(сразу или после 1–2 твоих уточнений), чтобы можно было нарисовать точный эскиз, ИЛИ
  б) клиент прямо просит «сгенерируй / нарисуй / покажи эскиз» и в диалоге уже понятно, что именно рисовать.
- В поле "studioPrompt" ОБЯЗАТЕЛЬНО переработай и оптимизируй сырую речь клиента в ЧИСТОЕ, СТРОЙНОЕ, ПРОФЕССИОНАЛЬНОЕ АРХИТЕКТУРНОЕ SUMMARY (2–3 ёмких предложения на русском):
  * ЗАПРЕЩЕНО копировать дословно сырой текст клиента!
  * Полностью выкинь слова-паразиты, сомнения, вопросы о цене, обращения и «воду» («ну вот, как бы, типа, короче, столько нету денег, сколько будет стоить, почему бы нет, сделай»).
  * Преврати всё сказанное за весь диалог в чёткую визуальную формулу для художника/нейросети: тип сооружения и масштаб (например, облегчённая камерная беседка на 5–6 человек), конструктив стен/перегородок (лёгкий каркас, деревянные рейки, акустический войлок), мебель и детали (диван, кресло, журнальный столик с кофе, пара живых растений, встроенная зарядка для ноутбуков), свет и атмосфера.
  * Именно этот очищенный оптимизированный текст автоматически вставится в поле описания проекта и уйдёт на генерацию картинки!
  - Когда "readyToGenerate": true, в "reply" коротко скажи, что концепт сложился и можно нажать кнопку ниже, чтобы сгенерировать картинку(и при желании его потом доработать).
- Если информации ещё совсем мало(например, человек написал только «привет» или «хочу что - нибудь интересное») — ставь "readyToGenerate": false и задай 1–2 умных наводящих вопроса.

Факты об Арт Строй Декор(используй только к месту, когда спрашивают):
- Собственный производственный цех 1 800 м² в г.о.Химки(пос.Подсобное хозяйство санатория им.Артёма, 15 км от МКАД).
- Предсборка в цехе, ночной монтаж на площадке 6–8 часов; камерные проекты от 5 дней, крупные — 2–4 недели.
- Возможности: металлоконструкции, лазерная сварка, ЧПУ - фрезеровка дерева и композита, УФ - печать, 3D - печать, LED - экраны, DMX - свет, скрытая электрика USB - C 65W / 220В, акустический войлок и рейки, QR - механики.
- Ориентиры бюджета(только если спросили о цене): камерные зоны и малый формат до 80 гостей — 250–650 тыс. ₽; полноценные сцены и залы 80–250 гостей — от 650 тыс. ₽.
- Контакты(только если спросили контакты): руководитель Наталья + 7(919) 771 - 53 - 93, производство + 7(495) 120 - 53 - 93, Telegram @maposia, почта contacts @artsdecor.ru.

ФОРМАТ ОТВЕТА — ВСЕГДА ЧИСТЫЙ JSON(без markdown - обёртки):
{
  "reply": "твой живой ответ на русском",
    "readyToGenerate": true или false,
      "studioPrompt": "чистое структурированное summary идеи без воды (если readyToGenerate=true), иначе пустая строка"
} `;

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
  const chatModels = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-flash'];
  const contents = [];

  if (Array.isArray(history)) {
    for (const item of history.slice(-16)) {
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
      maxOutputTokens: 550,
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
  const ready = Boolean(parsed.readyToGenerate || parsed.shouldGenerate);
  return {
    ok: true,
    model,
        reply: String(parsed.reply || '').trim() || 'Расскажите чуть подробнее, как вы представляете это пространство.',
    readyToGenerate: ready,
    studioPrompt: ready ? String(parsed.studioPrompt || '').trim() : ''
  };
} catch {
  if (rawText.trim()) {
    return {
      ok: true,
      model,
      reply: rawText.trim(),
          readyToGenerate: false,
      studioPrompt: ''
    };
  }
}
  }
return { ok: false, error: lastErr || 'Не удалось получить ответ модели' };
}

async function describeReferencePhoto(apiKey, refImg) {
  const visionModels = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview'];
  const promptText =
    'Ты — архитектор-дизайнер event-пространств в компании Арт Строй Декор. ' +
    'Посмотри на прикреплённое фото (это может быть пустой зал/площадка, готовая сцена, стенд, мебель или референс дизайна) и напиши краткое, точное и понятное описание на русском языке (2–3 предложения) для поля «Описание проекта».\n' +
    'ПРАВИЛА:\n' +
    '- НЕ начинай со слов «На этой фотографии изображено...» или «Здесь мы видим...» — сразу называй суть пространства или конструкции (например: «Камерный переговорный дворик в выставочном холле...» или «Светлый зал с высокими потолками и панорамными окнами...»).\n' +
    '- Укажи тип пространства или объекта, конструктив, основные материалы, цвета, мебель и характер освещения.\n' +
    '- Пиши без воды, списков и markdown — единым аккуратным абзацем, который клиент сможет легко поправить и отправить в генерацию.';

  let lastErr = '';
  for (const model of visionModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            { text: promptText },
            { inline_data: { mime_type: refImg.mimeType, data: refImg.base64 } }
          ]
        }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 260
        }
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      lastErr = data?.error?.message || `HTTP ${res.status}`;
      continue;
    }
    const text = (data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
    if (text) return { ok: true, model, description: text };
  }
  return { ok: false, error: lastErr || 'Не удалось описать изображение' };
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
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const maxPerHour = Number(env.MAX_PER_HOUR) > 0 ? Number(env.MAX_PER_HOUR) : 50;
      const now = Date.now();
      const windowMs = 60 * 60 * 1000;
      const used = (ipHits.get(ip) || []).filter((ts) => now - ts < windowMs).length;
      const remaining = maxPerHour > 0 ? Math.max(0, maxPerHour - used) : null;
      return new Response(JSON.stringify({
        ok: true,
        service: 'artsdecor-studio',
        keyConfigured: Boolean(env.GEMINI_API_KEY),
        maxPerHour,
        remaining,
        chatModels: ['gemini-3.5-flash-lite', 'gemini-3-flash-preview'],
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

      // 1.5. Автоописание загруженного пользователем фото-референса (лимит картинок не тратит)
      if (body.mode === 'describe') {
        const refImg = parseDataUrl(body.referenceDataUrl);
        if (!refImg) {
          return new Response(JSON.stringify({ error: 'Изображение для описания не передано.' }), {
            status: 400,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
          });
        }
        const descRes = await describeReferencePhoto(env.GEMINI_API_KEY, refImg);
        if (!descRes.ok) {
          return new Response(JSON.stringify({ error: descRes.error }), {
            status: 502,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
          });
        }
        return new Response(JSON.stringify(descRes), {
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
        });
      }

      // 2. Генерация и редактирование картинок (Nano Banana)
      // На этапе обкатки лимит 50 картинок в час (перед боевым запуском выставить 10 в MAX_PER_HOUR)
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const maxPerHour = Number(env.MAX_PER_HOUR) > 0 ? Number(env.MAX_PER_HOUR) : 50;
      const rate = maxPerHour > 0 ? checkRateLimit(ip, maxPerHour) : { allowed: true, remaining: null };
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
      const markedImg = parseDataUrl(body.markedImageDataUrl);

      if (!userPrompt && !refImg && !editNote) {
        return new Response(JSON.stringify({ error: 'Опишите идею проекта или прикрепите фото-референс.' }), {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
        });
      }

      const parts = [];

      if (editNote && prevImg && markedImg) {
        // Точечное редактирование по обведённой области прямо на фото (Clean Image + Marked Image)
        const regionEditInstruction =
          `You are a senior architectural event stage and space designer at ArtStroyDecor (Moscow).\n` +
          `IMAGE 1 is the clean original photograph.\n` +
          `IMAGE 2 is the exact same photograph where the client drew a bright yellow outline/mark pointing to a specific object or area.\n` +
          `CLIENT EDIT REQUEST FOR THE MARKED AREA: "${editNote}".\n` +
          `Original project context: "${userPrompt}".\n` +
          `CRITICAL RULES:\n` +
          `1) Apply the requested change STRICTLY to the object/region highlighted by the bright yellow outline in IMAGE 2. If the client asks to remove/delete the marked object, cleanly remove it and realistically reconstruct the hall ceiling, walls, trusses, or background behind it.\n` +
          `2) Keep EVERY OTHER PART of the photograph outside the marked area 100% identical to IMAGE 1 (same people, furniture, framing, perspective, lighting).\n` +
          `3) COMPLETELY REMOVE the yellow drawn line/outline itself — the final output MUST be a spotless photorealistic photograph with ZERO yellow markings or strokes.`;
        parts.push({ text: regionEditInstruction });
        parts.push({ inline_data: { mime_type: prevImg.mimeType, data: prevImg.base64 } });
        parts.push({ inline_data: { mime_type: markedImg.mimeType, data: markedImg.base64 } });
      } else if (editNote && prevImg) {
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
          `CRITICAL: Build ONLY what the client asked for (e.g., if they asked for a cozy table with coffee and laptop charging for quiet conversation, show that exact table and acoustic lounge/booth zone — do NOT add an unrelated concert stage!). ` +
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
