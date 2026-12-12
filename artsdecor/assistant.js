// Интерактивный чат-ассистент АртСтройДекор (тёмный стиль, работает на всех страницах)
(function () {
  if (document.getElementById('ad-chat-fab')) return;

  const ASSISTANT_NAME = 'Жора на проводе';
  const WRENCH_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4.5 4.5 0 0 0-5.9 5.9l-5.5 5.5a1.8 1.8 0 0 0 2.6 2.6l5.5-5.5a4.5 4.5 0 0 0 5.9-5.9l-2.6 2.6-2.6-2.6 2.6-2.6z"/></svg>';
  const FAB_METABALL_SVG = `<svg width="248" height="62" viewBox="0 0 248 62" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="adWrenchBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#273659"/>
        <stop offset="100%" stop-color="#161d2e"/>
      </linearGradient>
      <linearGradient id="adWrenchStroke" x1="0" y1="0" x2="1" y2="0.8">
        <stop offset="0%" stop-color="#93c5fd" stop-opacity="0.9"/>
        <stop offset="55%" stop-color="#60a5fa" stop-opacity="0.65"/>
        <stop offset="100%" stop-color="#3b5280" stop-opacity="0.5"/>
      </linearGradient>
    </defs>
    <!-- Сама кнопка в форме открытого рожкового гаечного ключа -->
    <path d="M8 14 C14 5 24 3 34 3 C46 3 54 11 63 14 L226 14 C237 14 245 21 245 31 C245 41 237 48 226 48 L63 48 C54 51 46 59 34 59 C24 59 14 57 8 48 L8 42 L28 42 C32 42 35 37 35 31 C35 25 32 20 28 20 L8 20 Z" fill="url(#adWrenchBg)" stroke="url(#adWrenchStroke)" stroke-width="1.5" stroke-linejoin="round"/>
    <!-- Лёгкая внутренняя фаска на ручке ключа -->
    <line x1="66" y1="19" x2="224" y2="19" stroke="#93c5fd" stroke-opacity="0.16" stroke-width="1" stroke-linecap="round"/>
    <!-- Надпись прямо на ручке ключа -->
    <text x="68" y="36" fill="#f1f5f9" font-family="Inter,-apple-system,sans-serif" font-size="14" font-weight="500" letter-spacing="0.01em">Жора на проводе</text>
    <!-- Тонкий индикатор онлайна на кончике ручки -->
    <circle cx="228" cy="31" r="3.5" fill="#60a5fa"/>
  </svg>`;
  const css = `
    #ad-chat-fab {
      position: fixed; right: 22px; bottom: 20px; z-index: 90;
      padding: 0; border: 0; background: transparent; cursor: pointer;
      filter: drop-shadow(0 10px 26px rgba(0,0,0,0.5));
      transition: transform .16s ease, filter .16s ease;
    }
    #ad-chat-fab:hover { transform: translateY(-2px); filter: drop-shadow(0 12px 30px rgba(59,130,246,0.28)); }
    #ad-chat-fab svg { display: block; }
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
    .ad-ch-head-left svg { color: #93c5fd; flex: none; }
    .ad-ch-title { font-size: 14px; font-weight: 600; color: #ffffff; }
    .ad-ch-sub { font-size: 11.5px; color: #cbd5e1; }
    .ad-ch-close { border: 0; background: transparent; color: #cbd5e1; font-size: 18px; cursor: pointer; padding: 2px 6px; border-radius: 5px; }
    .ad-ch-close:hover { background: #344466; color: #fff; }
    .ad-ch-log { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
    .ad-msg { max-width: 86%; padding: 9px 12px; border-radius: 10px; font-size: 13px; line-height: 1.48; }
    .ad-msg.bot { align-self: flex-start; background: #283145; color: #f1f5f9; border: 1px solid #394663; }
    .ad-msg.usr { align-self: flex-end; background: #3b82f6; color: #ffffff; border: 0; }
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
  fab.innerHTML = FAB_METABALL_SVG;
  document.body.appendChild(fab);

  const box = document.createElement('div');
  box.id = 'ad-chat-box';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', ASSISTANT_NAME);
  box.innerHTML = `
    <div class="ad-ch-head">
      <div class="ad-ch-head-left">
        ${WRENCH_SVG}
        <div>
          <div class="ad-ch-title">${ASSISTANT_NAME}</div>
          <div class="ad-ch-sub">На связи · Расчёт сцен, цех 1 800 м², монтаж</div>
        </div>
      </div>
      <button type="button" class="ad-ch-close" id="adChClose" aria-label="Закрыть">✕</button>
    </div>
    <div class="ad-ch-log" id="adChLog">
      <div class="ad-msg bot">Привет! Я Жора, цифровой агент АртСтройДекор. Подскажу по срокам, технологиям цеха, стоимости застройки или передам задачу напрямую руководителю проекта.</div>
    </div>
    <div class="ad-chips" id="adChChips">
      <button type="button" class="ad-chip">Сроки и ночной монтаж</button>
      <button type="button" class="ad-chip">Цех в Химках</button>
      <button type="button" class="ad-chip">Рассчитать сцену</button>
      <button type="button" class="ad-chip">Связаться с Натальей</button>
    </div>
    <form class="ad-ch-form" id="adChForm">
      <input id="adChInp" type="text" placeholder="Напишите вопрос или контакт…" autocomplete="off">
      <button type="submit">→</button>
    </form>
  `;
  document.body.appendChild(box);

  const log = document.getElementById('adChLog');
  const inp = document.getElementById('adChInp');
  const form = document.getElementById('adChForm');
  const closeBtn = document.getElementById('adChClose');

  const addMsg = (text, who) => {
    const d = document.createElement('div');
    d.className = 'ad-msg ' + who;
    d.textContent = text;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
  };

  const offTopicJokes = [
    'Ого, задачка не из нашего цеха! Мои алгоритмы заточены под фермы, свет и 1 800 м² производства — а в остальном я просто красиво мигаю диодами. Давайте лучше прикинем застройку под ваше событие?',
    'Я бы помог, но начальник цеха Сергей сказал, что если я снова отвлекусь от сцен, он измерит мой корпус штангенциркулем. Расскажите лучше про вашу площадку и дату мероприятия!',
    'Интересный поворот! Правда, я лучше всего разбираюсь в том, как превратить пустой зал в крутую сцену за одну ночь. У вас намечается форум, презентация или корпоратив?'
  ];
  let jokeIdx = 0;

  const reply = (q) => {
    const s = q.toLowerCase();
    if (/сайт|верст|код|програм|приложен|бот|разработ/.test(s)) {
      return 'Я бы с радостью сверстал вам сайт прямо сейчас, но Наталья строго запретила мне подрабатывать на стороне — мои нейроны приписаны к АртСтройДекор! А вот сделать интерактивный QR-сайт и живой ИИ-мультфильм для вашего мероприятия — это ко мне. Какой формат события планируете?';
    }
    if (/кто ты|робот|живой|настоящ|жора|привет|здравств/.test(s)) {
      return 'Я Жора — единственный сотрудник АртСтройДекор, который не пьёт кофе на ночном монтаже и не боится высоты. Помогаю с расчётом сцен, цехом и интерактивом. Какую задачу по застройке обсудим?';
    }
    if (/погод|рецепт|борщ|анекдот|шутк|смысл жизни|любов|котик|кот[её]н/.test(s)) {
      return 'По котикам у нас главная Ирина — она как раз ловит рыжего, чтобы не снёс макет сцены. А я отвечаю за идеальный свет и геометрию в зале! Расскажите, какое мероприятие у вас намечается?';
    }
    if (/сроки|монтаж|ночн|быстр/.test(s)) {
      return 'Основную сборку и тестирование узлов мы делаем заранее в цехе 1 800 м², поэтому ночной монтаж на площадке занимает 6–8 часов. Обращаться лучше за 1–3 недели до события.';
    }
    if (/химк|цех|адрес|приехать|склад|хаб/.test(s)) {
      return 'Наш производственный цех и Московский хаб (1 800 м²) находятся в г.о. Химки, пос. Подсобное хозяйство санатория им. Артёма (15 км от МКАД по Ленинградскому ш.). Можем согласовать визит и показать образцы.';
    }
    if (/цен|стоим|расч[её]т|смет|бюджет|сцен|зал|форум|конференц|корпоратив|декор|экран|свет/.test(s)) {
      return 'Для точной сметы пришлите план площадки, дату и формат (сцена, переговорные дворики, экраны, QR-интерактив). Можно прикрепить файлы на странице «Связаться с нами» или оставить телефон прямо здесь.';
    }
    if (/натал|контакт|телефон|позвон|связ|wa|tg|телег/.test(s)) {
      return 'Прямой телефон: +7 (919) 771-53-93, Telegram: @maposia, почта: contacts@artsdecor.ru. Или оставьте ваш номер здесь — перезвоним в течение рабочего дня.';
    }
    if (/\+?\d[\d\s\-()]{8,}|@/.test(s)) {
      return 'Принял ваш контакт! Передал запрос руководителю проекта — свяжемся с вами в ближайшее рабочее время.';
    }
    const j = offTopicJokes[jokeIdx % offTopicJokes.length];
    jokeIdx++;
    return j;
  };

  const send = (txt) => {
    const v = String(txt || '').trim();
    if (!v) return;
    addMsg(v, 'usr');
    setTimeout(() => addMsg(reply(v), 'bot'), 280);
  };

  fab.addEventListener('click', () => { box.classList.toggle('open'); if (box.classList.contains('open')) inp.focus(); });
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
