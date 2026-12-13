// Интерактивный чат-ассистент АртСтройДекор («Агент Жора», подключён к Gemini через Cloudflare Worker)
(function () {
  if (document.getElementById('ad-chat-fab')) return;

  window.ARTSDECOR_CHAT_ENDPOINT = window.ARTSDECOR_CHAT_ENDPOINT || 'https://artsdecor-studio.av-araxit.workers.dev';

  const ASSISTANT_NAME = 'Агент Жора';
  const DOT_SVG = '<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#f59e0b;flex:none;" aria-hidden="true"></span>';

  const PREVIEW_MAP = {
    stage: './assets/modules/it_mod_01.jpg',
    amphitheater: './assets/modules/it_v2_01.jpg',
    demo: './assets/modules/it_mod_07.jpg',
    pod: './assets/modules/it_v2_02.jpg',
    hub: './assets/modules/it_mod_02.jpg',
    dome: './assets/modules/it_v2_03.jpg',
    chill: './assets/modules/it_v2_08.jpg',
    coffee: './assets/modules/it_v2_04.jpg',
    table65w: './assets/modules/it_mod_06.jpg',
    snake: './assets/modules/it_v2_05.jpg',
    nav: './assets/modules/it_mod_03.jpg',
    cubes: './assets/modules/it_v2_06.jpg',
    checkin: './assets/modules/it_v2_09.jpg',
    lounge: './assets/modules/it_mod_08.jpg',
    merch: './assets/modules/it_mod_05.jpg',
    usb: './assets/modules/it_v2_07.jpg',
    git: './assets/modules/it_mod_04.jpg',
    totem: './assets/modules/it_v2_10.jpg'
  };

  const css = `
    #ad-chat-fab {
      position: fixed; right: 22px; bottom: 20px; z-index: 90;
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      height: 44px; padding: 0 22px;
      border: 0; border-radius: 999px;
      background: linear-gradient(135deg, #354b78, #223050);
      color: #ffffff;
      font-family: Inter, -apple-system, sans-serif; font-size: 14.5px; font-weight: 400; line-height: 1;
      white-space: nowrap; cursor: pointer;
      box-shadow: 0 10px 26px rgba(0,0,0,0.48);
      transition: transform .16s ease, background .16s ease, box-shadow .16s ease;
    }
    #ad-chat-fab:hover {
      transform: translateY(-2px);
      background: linear-gradient(135deg, #3e588c, #28395e);
      box-shadow: 0 12px 30px rgba(59,130,246,0.28);
    }
    #ad-chat-box {
      position: fixed; right: 24px; bottom: 86px; z-index: 95;
      width: min(375px, calc(100vw - 32px)); height: min(500px, calc(100vh - 115px));
      background: #1e2433; border: 1px solid #3c4d73; border-radius: 12px;
      box-shadow: 0 22px 56px rgba(0,0,0,0.65), 0 0 0 1px rgba(96,165,250,0.14);
      display: none; flex-direction: column; overflow: hidden;
      font-family: Inter, -apple-system, sans-serif; color: #f1f5f9;
    }
    #ad-chat-box.open { display: flex; }
    .ad-ch-head {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 13px 16px; background: #26314a; border-bottom: 1px solid #3c4d73;
    }
    .ad-ch-head-left { display: flex; align-items: center; gap: 9px; }
    .ad-ch-title { font-size: 14px; font-weight: 600; color: #ffffff; }
    .ad-ch-sub { font-size: 11.5px; color: #cbd5e1; }
    .ad-ch-close { border: 0; background: transparent; color: #cbd5e1; font-size: 18px; cursor: pointer; padding: 2px 6px; border-radius: 5px; }
    .ad-ch-close:hover { background: #344466; color: #fff; }
    .ad-ch-log { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
    .ad-msg { max-width: 86%; padding: 9px 12px; border-radius: 10px; font-size: 13px; line-height: 1.48; white-space: pre-wrap; }
    .ad-msg.bot { align-self: flex-start; background: #283145; color: #f1f5f9; border: 1px solid #394663; }
    .ad-msg.bot.typing { color: #94a3b8; font-style: italic; }
    .ad-msg.usr { align-self: flex-end; background: #3b82f6; color: #ffffff; border: 0; }
    .ad-msg-preview {
      margin-top: 8px; border-radius: 7px; overflow: hidden; border: 1px solid #3c4d73; background: #141821;
    }
    .ad-msg-preview img { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; display: block; }
    .ad-msg-action {
      display: inline-flex; align-items: center; gap: 5px; margin-top: 8px; padding: 0 2px 2px;
      border: 0; border-bottom: 1.4px solid #f59e0b; background: transparent; color: #f8fafc;
      font-family: inherit; font-size: 12.5px; font-weight: 400; cursor: pointer;
      transition: color .14s ease, border-color .14s ease;
    }
    .ad-msg-action:hover { color: #f59e0b; border-bottom-color: #fbbf24; }
    .ad-msg-action::after { content: "↗"; color: #f59e0b; font-size: 11.5px; }
    .ad-chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 14px 10px; }
    .ad-chip {
      border: 1px solid #3d4d70; background: #252e42; color: #e2e8f0; font-size: 11.5px;
      padding: 5px 10px; border-radius: 999px; cursor: pointer; transition: border-color .14s, background .14s, color .14s;
    }
    .ad-chip:hover { border-color: #60a5fa; background: #313e59; color: #ffffff; }
    .ad-ch-form { display: flex; gap: 8px; padding: 11px 12px; background: #242d42; border-top: 1px solid #3c4d73; }
    .ad-ch-form input {
      flex: 1; background: #161b26; border: 1px solid #3f4f73; border-radius: 7px;
      padding: 9px 11px; color: #ffffff; font-size: 13px; outline: none;
    }
    .ad-ch-form input:focus { border-color: #60a5fa; }
    .ad-ch-form button {
      border: 0; background: #3b82f6; color: #ffffff; font-size: 14px; font-weight: 600;
      padding: 0 15px; border-radius: 7px; cursor: pointer; transition: background .14s ease;
    }
    .ad-ch-form button:hover { background: #2563eb; }
  `;
  const styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  const fab = document.createElement('button');
  fab.id = 'ad-chat-fab';
  fab.type = 'button';
  fab.setAttribute('aria-label', ASSISTANT_NAME);
  fab.textContent = ASSISTANT_NAME;
  document.body.appendChild(fab);

  const box = document.createElement('div');
  box.id = 'ad-chat-box';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', ASSISTANT_NAME);
  box.innerHTML = `
    <div class="ad-ch-head">
      <div class="ad-ch-head-left">
        ${DOT_SVG}
        <div>
          <div class="ad-ch-title">${ASSISTANT_NAME}</div>
          <div class="ad-ch-sub">На связи · Расчёт цен · Контакты</div>
        </div>
      </div>
      <button type="button" class="ad-ch-close" id="adChClose" aria-label="Закрыть">✕</button>
    </div>
    <div class="ad-ch-log" id="adChLog">
      <div class="ad-msg bot">Привет! Я Жора, цифровой агент АртСтройДекор. Подскажу по срокам, модулям, ценам или помогу собрать визуальный эскиз под вашу задачу.</div>
    </div>
    <div class="ad-chips" id="adChChips">
      <button type="button" class="ad-chip">Сгенерировать эскиз</button>
      <button type="button" class="ad-chip">Сроки и ночной монтаж</button>
      <button type="button" class="ad-chip">Цех в Химках</button>
      <button type="button" class="ad-chip">Рассчитать сцену</button>
      <button type="button" class="ad-chip">Связаться с Натальей</button>
    </div>
    <form class="ad-ch-form" id="adChForm">
      <input id="adChInp" type="text" placeholder="Напишите вопрос или опишите идею…" autocomplete="off">
      <button type="submit">→</button>
    </form>
  `;
  document.body.appendChild(box);

  const log = document.getElementById('adChLog');
  const inp = document.getElementById('adChInp');
  const form = document.getElementById('adChForm');
  const closeBtn = document.getElementById('adChClose');

  const chatHistory = [];
  let lastDesignContext = '';
  let isWaiting = false;

  const pickPreviewByText = (text) => {
    const s = String(text || '').toLowerCase();
    if (/ноут|заряд|розетк|питан|usb|65w|коворк/.test(s) && /сид|змейк|спокойн|бесед|стол/.test(s)) return PREVIEW_MAP.snake;
    if (/ноут|заряд|розетк|питан|usb|65w|стол/.test(s)) return PREVIEW_MAP.table65w;
    if (/кофе|бар|барист/.test(s)) return PREVIEW_MAP.coffee;
    if (/дворик|камерн.*зон|побесед|переговор|уют|диван/.test(s)) return PREVIEW_MAP.pod;
    if (/доск|маркер|whiteboard|хаб/.test(s)) return PREVIEW_MAP.hub;
    if (/купол/.test(s)) return PREVIEW_MAP.dome;
    if (/чилл|chill|лежак|отдых/.test(s)) return PREVIEW_MAP.chill;
    if (/амфитеатр|ступен/.test(s)) return PREVIEW_MAP.amphitheater;
    if (/демо|стойк.*софт|экран 55/.test(s)) return PREVIEW_MAP.demo;
    if (/навигац|стел/.test(s)) return PREVIEW_MAP.nav;
    if (/куб|маяк/.test(s)) return PREVIEW_MAP.cubes;
    if (/чек-ин|регистрац|бейдж/.test(s)) return PREVIEW_MAP.checkin;
    if (/улиц|lounge|обогрев|курил/.test(s)) return PREVIEW_MAP.lounge;
    if (/мерч|худи|рейл/.test(s)) return PREVIEW_MAP.merch;
    if (/флеш|сот|подар/.test(s)) return PREVIEW_MAP.usb;
    if (/git|гит|граф/.test(s)) return PREVIEW_MAP.git;
    if (/тотем|метрик/.test(s)) return PREVIEW_MAP.totem;
    return PREVIEW_MAP.stage;
  };

  const addMsg = (payload, who) => {
    const d = document.createElement('div');
    d.className = 'ad-msg ' + who;
    if (typeof payload === 'string') {
      d.textContent = payload;
    } else {
      const p = document.createElement('div');
      p.textContent = payload.text || '';
      d.appendChild(p);
      if (payload.previewImg) {
        const wrap = document.createElement('div');
        wrap.className = 'ad-msg-preview';
        const img = document.createElement('img');
        img.src = payload.previewImg;
        img.alt = 'Ориентир под ваш запрос';
        wrap.appendChild(img);
        d.appendChild(wrap);
      }
      if (payload.studioPrompt) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ad-msg-action';
        btn.textContent = 'Сгенерировать эскиз в планшете';
        btn.addEventListener('click', () => {
          if (window.ArtsDecorStudio && typeof window.ArtsDecorStudio.openWithPrompt === 'function') {
            box.classList.remove('open');
            window.ArtsDecorStudio.openWithPrompt(payload.studioPrompt);
          } else {
            window.location.href = './modules.html?prompt=' + encodeURIComponent(payload.studioPrompt) + '#design-studio';
          }
        });
        d.appendChild(btn);
      }
    }
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  };

  // Запасной умный локальный ответ (если воркер ещё не обновлён или недоступен без VPN)
  const localFallbackReply = (q) => {
    const s = q.toLowerCase();

    if (/придур|идиот|дебил|туп|глуп|дурак|тормоз/.test(s)) {
      return {
        text: 'Справедливо, затупил — беру на себя! Напишите одним предложением, что именно вам построить или нарисовать, и я отработаю по делу без лишних слов.'
      };
    }

    if (/сгенерир|нарисуй|эскиз|визуализ|макет|концепт|картинк|покажи\s+как/.test(s)) {
      const isGenericChip = /^сгенерировать эскиз$/i.test(q.trim());
      const promptToUse = isGenericChip ? lastDesignContext : q.trim();
      if (!promptToUse) {
        return {
          text: 'С радостью! Напишите пару слов, что именно нужно нарисовать — например, стол с зарядкой для ноутбуков, камерный мини-дворик, кофе-остров или сцену — и я сразу открою генерацию под ваш запрос.'
        };
      }
      return {
        text: `Понял задачу: «${promptToUse}». Подобрал ближайший ориентир — нажмите кнопку ниже, чтобы сгенерировать эскиз точно по этому описанию в планшете.`,
        previewImg: pickPreviewByText(promptToUse),
        studioPrompt: promptToUse
      };
    }

    if (/\+?\d[\d\s\-()]{8,}|@[a-z0-9_]{3,}|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(s)) {
      return { text: 'Принял контакт! Передал запрос руководителю проекта Наталье — свяжемся с вами в ближайшее рабочее время.' };
    }
    if (/сроки|монтаж|ночн|быстр|когда|успеет|дней|недел/.test(s)) {
      return { text: 'Основную сборку и тестирование узлов мы делаем заранее в цехе 1 800 м², поэтому ночной монтаж на площадке занимает 6–8 часов. Обращаться лучше за 1–3 недели (камерные проекты делаем от 5 дней).' };
    }
    if (/химк|цех|адрес|приехать|склад|хаб|где вы|находит/.test(s)) {
      return { text: 'Наш производственный цех 1 800 м² находится в г.о. Химки, пос. Подсобное хозяйство санатория им. Артёма (15 км от МКАД по Ленинградскому ш.). Можем согласовать визит и показать образцы.' };
    }
    if (/ноут|заряд|розетк|питан|usb|стол|побесед|переговор|дворик|кофе|камерн/.test(s)) {
      lastDesignContext = q.trim();
      return {
        text: 'Отличная задача! У нас есть готовые модули под это — столы с встроенной зарядкой USB-C 65W / 220В, стол-змейка и камерные акустические мини-дворики для спокойной беседы. Хотите сразу сгенерировать эскиз по вашему описанию?',
        previewImg: pickPreviewByText(q),
        studioPrompt: q.trim()
      };
    }
    if (/натал|контакт|телефон|позвон|связ|wa|tg|телег|почт|email/.test(s)) {
      return { text: 'Прямой телефон руководителя: +7 (919) 771-53-93, производство: +7 (495) 120-53-93, Telegram: @maposia, почта: contacts@artsdecor.ru.' };
    }
    if (/кошк|котик|кот[её]н|собак|ног|лап/.test(s)) {
      return { text: 'Давай считать: зависит от того, где начнём и где закончим — так можно и 25 ног насчитать! Но лучше давайте построим крутую зону для вашего мероприятия. Расскажите, что планируете?' };
    }
    if (/сайт|верст|код|програм|приложен|разработ/.test(s)) {
      return { text: 'Я бы сверстал вам сайт, но Наталья строго запретила мне подрабатывать на стороне! А вот сделать интерактивную QR-платформу к вашей застройке — это к нам. Расскажите о мероприятии?' };
    }
    if (/стои|цен|прайс|бюджет|смет|расч[её]т|сцен|зал|стенд|форум|конференц|мероприят/.test(s)) {
      lastDesignContext = q.trim();
      return { text: 'Камерный формат до 80 человек обычно укладывается в 250–650 тыс. ₽, масштабные сцены — от 650 тыс. ₽. Оставьте телефон или Telegram — инженерный отдел подготовит точную смету за 24 часа.' };
    }

    return { text: 'Расскажите чуть подробнее, какая зона или конструкция вам нужна (или оставьте телефон / Telegram) — помогу подобрать решение или сгенерировать эскиз.' };
  };

  const askWorker = async (userText) => {
    const resp = await fetch(window.ARTSDECOR_CHAT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'chat',
        message: userText,
        history: chatHistory.slice(-14)
      })
    });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const data = await resp.json();
    if (!data || !data.reply) throw new Error('Invalid chat response');
    const out = { text: data.reply };
    if (data.shouldGenerate && data.studioPrompt) {
      out.studioPrompt = data.studioPrompt;
      out.previewImg = PREVIEW_MAP[data.previewKey] || pickPreviewByText(data.studioPrompt);
    }
    return out;
  };

  const send = async (txt) => {
    const v = String(txt || '').trim();
    if (!v || isWaiting) return;

    // Сохраняем содержательное описание клиента для контекста эскизов
    if (!/^сгенерировать эскиз$/i.test(v) && v.length > 14 && !/придур|идиот|дебил|туп/.test(v.toLowerCase())) {
      lastDesignContext = v;
    }

    addMsg(v, 'usr');
    isWaiting = true;
    const typingEl = addMsg('Жора думает…', 'bot typing');

    let botPayload;
    try {
      botPayload = await askWorker(v);
    } catch {
      botPayload = localFallbackReply(v);
    } finally {
      typingEl.remove();
      isWaiting = false;
    }

    chatHistory.push({ role: 'user', text: v });
    chatHistory.push({ role: 'model', text: botPayload.text });
    addMsg(botPayload, 'bot');
  };

  fab.addEventListener('click', () => {
    box.classList.toggle('open');
    if (box.classList.contains('open')) inp.focus();
  });
  closeBtn.addEventListener('click', () => box.classList.remove('open'));
  document.getElementById('adChChips').addEventListener('click', (e) => {
    const b = e.target.closest('.ad-chip');
    if (b) send(b.textContent);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = inp.value.trim();
    if (!v) return;
    inp.value = '';
    send(v);
  });
})();
