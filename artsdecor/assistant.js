// Интерактивный чат-ассистент АртСтройДекор (тёмный стиль, работает на всех страницах)
(function () {
  if (document.getElementById('ad-chat-fab')) return;

  const ASSISTANT_NAME = 'Жора на проводе';
  const WRENCH_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4.5 4.5 0 0 0-5.9 5.9l-5.5 5.5a1.8 1.8 0 0 0 2.6 2.6l5.5-5.5a4.5 4.5 0 0 0 5.9-5.9l-2.6 2.6-2.6-2.6 2.6-2.6z"/></svg>';
  const FAB_METABALL_SVG = `<svg width="176" height="46" viewBox="0 0 176 46" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="adWrenchBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#354b78"/>
        <stop offset="100%" stop-color="#223050"/>
      </linearGradient>
      <linearGradient id="adWrenchStroke" x1="0" y1="0" x2="1" y2="0.8">
        <stop offset="0%" stop-color="#bfdbfe" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#60a5fa" stop-opacity="0.65"/>
      </linearGradient>
    </defs>
    <!-- Компактный тонкий ключ (вариант 4), сдвинутый текст влево и обрезанный хвост без точек -->
    <path d="M4 9 C9 3 16 2 23 2 C31 2 36 8 42 11 L162 11 C169 11 174 16 174 23 C174 30 169 35 162 35 L42 35 C36 38 31 44 23 44 C16 44 9 43 4 37 L4 33 L21 33 C25 33 27 29 27 23 C27 17 25 13 21 13 L4 13 Z" fill="url(#adWrenchBg)" stroke="url(#adWrenchStroke)" stroke-width="1.4" stroke-linejoin="round"/>
    <text x="44" y="27.5" fill="#ffffff" font-family="Inter,-apple-system,sans-serif" font-size="12.5" font-weight="500">Жора на проводе</text>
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

  const reply = (q) => {
    const s = q.toLowerCase();

    // 1. Явно деловые запросы (цена, количество гостей, формат события, сроки, цех, технологии, контакты)
    if (/\+?\d[\d\s\-()]{8,}|@[a-z0-9_]{3,}|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(s)) {
      return 'Принял ваш контакт! Передал запрос руководителю проекта Наталье — свяжемся с вами в ближайшее рабочее время.';
    }
    if (/сроки|монтаж|ночн|быстр|когда|успеет|дней|недел/.test(s)) {
      return 'Основную сборку и тестирование узлов мы делаем заранее в цехе 1 800 м², поэтому ночной монтаж на площадке занимает 6–8 часов. Обращаться лучше за 1–3 недели до события (камерные проекты делаем от 5 дней).';
    }
    if (/химк|цех|адрес|приехать|склад|хаб|где вы|находит/.test(s)) {
      return 'Наш производственный цех и Московский хаб (1 800 м²) находятся в г.о. Химки, пос. Подсобное хозяйство санатория им. Артёма (15 км от МКАД по Ленинградскому ш.). Можем согласовать визит и показать образцы материалов.';
    }
    if (/ндс|договор|оплат|безнал|юрлиц|документ|пожар|сертификат/.test(s)) {
      return 'Работаем по договору с юрлицами и агентствами, предоставляем закрывающие документы, сертификаты пожарной безопасности на материалы и инженерные расчёты нагрузок для площадки.';
    }
    if (/чпу|сварк|лазер|уф|печат|3d|экран|led|dmx|qr|мульт|оборудован|технолог/.test(s)) {
      return 'У нас собственный станочный парк в цехе 1 800 м²: лазерная сварка, ЧПУ-фрезеровка, широкоформатная УФ-печать, 3D-печать, LED-экраны, DMX-свет и интерактивные QR-платформы с ИИ-мультфильмом. Расскажите, что нужно под ваше событие?';
    }
    const guestsMatch = s.match(/(\d+)\s*(?:чел|гост|участн|сотрудн|персон)/);
    if (/стои|цен|прайс|бюджет|смет|расч[её]т|денег|рубл|поч[её]м|сколько\s+(?:будет|стоит|выйдет|нужно)|акци|мероприят|ивент|событ|презентац|выставк|стенд|подиум|фотозон|переговор|дворик|застрой|оформл|декор|сцен|зал|форум|конференц|корпоратив/.test(s)) {
      if (guestsMatch) {
        const n = Number(guestsMatch[1]);
        const tier = n <= 80
          ? `Камерный формат на ${n} человек — один из наших любимых! Застройка (стильный портал/задник, свет, фотозона или лаунж) обычно укладывается в 250–650 тыс. ₽ в зависимости от LED-экрана и материалов.`
          : n <= 250
          ? `Формат на ${n} человек — наш профильный масштаб: полноценная сцена с подиумом, экраном, DMX-светом и зонированием обычно стартует от 650 тыс. ₽.`
          : `Масштаб на ${n} человек требует детальной схемы зонирования, силовой сцены и переговорных зон — подготовим точную смету по плану площадки.`;
        return `${tier} Оставьте ваш телефон или Telegram — инженерный отдел пришлёт расчёт и схему за 24 часа.`;
      }
      return 'Стоимость зависит от масштаба сцены, материалов, экрана и света. Подскажите дату, ориентировочное число гостей и ваш телефон или Telegram — подготовим точную смету и схему зонирования за 24 часа.';
    }
    if (/натал|контакт|телефон|позвон|связ|wa|tg|телег|почт|email/.test(s)) {
      return 'Прямой телефон руководителя: +7 (919) 771-53-93, производство: +7 (495) 120-53-93, Telegram: @maposia, почта: contacts@artsdecor.ru. Или оставьте ваш номер здесь — перезвоним в течение рабочего дня.';
    }

    // 2. Уместные шутки ТОЛЬКО на явно непрофильные вопросы (с возвратом в тему АртСтройДекор)
    if (/сайт|верст|код|програм|приложен|разработ/.test(s)) {
      return 'Я бы с радостью сверстал вам сайт прямо сейчас, но Наталья строго запретила мне подрабатывать на стороне — мои нейроны приписаны к АртСтройДекор! А вот сделать интерактивный QR-сайт к вашей сцене — это ко мне. Оставьте телефон, обсудим ваше событие?';
    }
    if (/кошк|котик|кот[её]н|собак|ног|лап/.test(s)) {
      return 'Давай считать: зависит от того, где начнём и где закончим — так можно и 25 ног насчитать! Но лучше давайте проверим это прямо на сцене, которую мы построим для вашего события. Оставьте ваш телефон — обсудим проект?';
    }
    if (/погод|рецепт|борщ|анекдот|шутк|смысл жизни|любов|футбол|политик|крипт|биткоин/.test(s)) {
      return 'По этой части я силён только в теории — мои алгоритмы заточены под сцены, свет и 1 800 м² производства. Зато превратить пустой зал в живую историю мы умеем на 100%! Оставьте телефон или расскажите о вашем мероприятии?';
    }
    if (/кто ты|робот|живой|настоящ|жора|привет|здравств|добр/.test(s)) {
      return 'Привет! Я Жора — цифровой агент АртСтройДекор. Подскажу по стоимости застройки, срокам ночного монтажа, цеху в Химках или передам задачу Наталье. Какое событие планируете?';
    }

    // 3. Нейтральный деловой ответ по умолчанию (без неуместных шуток)
    return 'Уточните, пожалуйста, пару деталей по вашей задаче: формат мероприятия, дату и примерное число гостей — или оставьте телефон / Telegram, и мы подготовим расчёт и предложение.';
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
