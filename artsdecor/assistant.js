// Интерактивный чат-ассистент Арт Строй Декор («Агент Жора», подключён к Gemini через Cloudflare Worker)
(function () {
  if (document.getElementById('ad-chat-fab')) return;

  window.ARTSDECOR_CHAT_ENDPOINT = window.ARTSDECOR_CHAT_ENDPOINT || 'https://artsdecor-studio.av-araxit.workers.dev';

  const ASSISTANT_NAME = 'Агент Жора';
  const DOT_SVG = '<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#f59e0b;flex:none;" aria-hidden="true"></span>';

  // Единая строгая валидация имени и контакта (телефон / Telegram / email) для всех форм сайта
  const validateName = (raw) => {
    const text = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!text) return { ok: false, msg: 'Пожалуйста, укажите ваше имя.' };
    if (text.length < 2 || text.length > 60) {
      return { ok: false, msg: 'Имя должно содержать от 2 до 60 символов.' };
    }
    if (!/^[А-Яа-яЁёA-Za-z][А-Яа-яЁёA-Za-z\s.'’\-]*$/.test(text)) {
      return { ok: false, msg: 'Укажите корректное имя — только буквы, без цифр и посторонних символов.' };
    }
    const letters = (text.match(/[А-Яа-яЁёA-Za-z]/g) || []).join('');
    if (letters.length < 2 || /^([А-Яа-яЁёA-Za-z])\1{2,}$/i.test(letters)) {
      return { ok: false, msg: 'Похоже, имя заполнено некорректно — укажите настоящее имя.' };
    }
    return { ok: true, value: text };
  };

  const validateContact = (raw) => {
    const text = String(raw || '').trim();
    if (!text) return { ok: false, msg: 'Пожалуйста, укажите номер телефона или Telegram.' };

    // 1. Telegram (@username или t.me/username)
    if (text.startsWith('@') || /(?:^|\s)(?:https?:\/\/)?t\.me\//i.test(text)) {
      const m = text.match(/^(?:@|(?:https?:\/\/)?t\.me\/)([A-Za-z][A-Za-z0-9_]{3,31})$/i);
      if (m) return { ok: true, type: 'telegram', value: '@' + m[1] };
      return {
        ok: false,
        msg: 'Ник в Telegram должен начинаться с @ и содержать от 4 латинских букв, цифр или «_».'
      };
    }

    // 2. Email (если указан символ @ в середине)
    if (text.includes('@')) {
      if (/^[^\s@]+@[^\s@]+\.[A-Za-zА-Яа-яЁё]{2,}$/.test(text)) {
        return { ok: true, type: 'email', value: text };
      }
      return {
        ok: false,
        msg: 'Проверьте адрес электронной почты (например, name@company.ru) или укажите телефон.'
      };
    }

    // 3. Телефон в свободном формате (только допустимые символы номера, реальное число цифр)
    if (!/^[+\d\s()\-]+$/.test(text)) {
      return {
        ok: false,
        msg: 'Номер телефона не должен содержать букв и посторонних символов. Введите номер (например, +7 999 000-00-00) или @username в Telegram.'
      };
    }
    const digits = text.replace(/\D/g, '');
    const hasPlus = text.startsWith('+');
    const isSameDigits = /^(\d)\1+$/.test(digits);
    const isFakeSeq = /^(?:0123456789|1234567890|9876543210|71234567890|81234567890|70000000000|80000000000)$/.test(digits);
    const isValidRu11 = digits.length === 11 && (digits[0] === '7' || digits[0] === '8');
    const isValidRu10 = digits.length === 10 && /^[3489]/.test(digits[0]);
    const isValidIntl = hasPlus && digits.length >= 10 && digits.length <= 15 && digits[0] !== '7' && digits[0] !== '8';

    if ((isValidRu11 || isValidRu10 || isValidIntl) && !isSameDigits && !isFakeSeq) {
      return { ok: true, type: 'phone', value: text };
    }
    if (digits.length < 10) {
      return {
        ok: false,
        msg: 'В номере телефона не хватает цифр — укажите номер целиком (например, +7 999 000-00-00).'
      };
    }
    return {
      ok: false,
      msg: 'Похоже, номер телефона указан с ошибкой — проверьте цифры или укажите @username в Telegram.'
    };
  };

  const validateLeadForm = (nameEl, phoneEl, consentEl) => {
    [nameEl, phoneEl].forEach((el) => el && el.classList.remove('ad-field-err'));
    const nRes = validateName(nameEl ? nameEl.value : '');
    if (!nRes.ok) {
      if (nameEl) { nameEl.classList.add('ad-field-err'); nameEl.focus(); }
      return nRes;
    }
    const cRes = validateContact(phoneEl ? phoneEl.value : '');
    if (!cRes.ok) {
      if (phoneEl) { phoneEl.classList.add('ad-field-err'); phoneEl.focus(); }
      return cRes;
    }
    if (consentEl && !consentEl.checked) {
      consentEl.focus();
      return { ok: false, msg: 'Пожалуйста, подтвердите согласие на обработку персональных данных.' };
    }
    return { ok: true, name: nRes.value, contact: cRes.value, contactType: cRes.type };
  };

  window.ArtsDecorValidate = { validateName, validateContact, validateLeadForm };
  document.addEventListener('input', (e) => {
    if (e.target && e.target.classList && e.target.classList.contains('ad-field-err')) {
      e.target.classList.remove('ad-field-err');
    }
  });

  const css = `
    .ad-field-err {
      border-color: #ef4444 !important;
      box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.35) !important;
    }
    #ad-chat-box, #ad-chat-box *, #ad-chat-box *::before, #ad-chat-box *::after {
      box-sizing: border-box;
    }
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
      width: min(385px, calc(100vw - 32px)); height: min(520px, calc(100vh - 115px));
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
    .ad-msg { max-width: 88%; padding: 9px 12px; border-radius: 10px; font-size: 13px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }
    .ad-msg.bot { align-self: flex-start; background: #283145; color: #f1f5f9; border: 1px solid #394663; }
    .ad-msg.bot.typing { color: #94a3b8; font-style: italic; }
    .ad-msg.usr { align-self: flex-end; background: #3b82f6; color: #ffffff; border: 0; }
    .ad-gen-box {
      margin-top: 10px; padding-top: 9px; border-top: 1px solid rgba(148, 163, 184, 0.2);
      display: flex; flex-direction: column; gap: 6px;
    }
    .ad-gen-summary {
      font-size: 11.8px; line-height: 1.45; color: #cbd5e1;
      background: rgba(20, 24, 33, 0.55); border-radius: 6px; padding: 7px 9px;
    }
    .ad-msg-action {
      align-self: flex-start;
      display: inline-flex; align-items: center; gap: 5px; padding: 2px 2px 3px;
      border: 0; border-bottom: 1.5px solid #f59e0b; background: transparent; color: #ffffff;
      font-family: inherit; font-size: 12.8px; font-weight: 400; cursor: pointer;
      transition: color .14s ease, border-color .14s ease;
    }
    .ad-msg-action:hover { color: #f59e0b; border-bottom-color: #fbbf24; }
    .ad-msg-action::after { content: "↗"; color: #f59e0b; font-size: 12px; }

    /* Compact single-line pop-up menu bar */
    .ad-menu-bar {
      position: relative;
      display: flex; align-items: center; justify-content: space-between;
      padding: 5px 12px; background: #21293c; border-top: 1px solid #334263;
    }
    .ad-menu-toggle {
      display: inline-flex; align-items: center; gap: 6px;
      border: 0; background: transparent; color: #cbd5e1;
      font-family: inherit; font-size: 12px; cursor: pointer; padding: 3px 6px; border-radius: 6px;
      transition: background .14s ease, color .14s ease;
    }
    .ad-menu-toggle:hover, .ad-menu-toggle.open { background: #2e3b57; color: #ffffff; }
    .ad-menu-popup {
      position: absolute; left: 10px; right: 10px; bottom: calc(100% + 6px);
      background: #253048; border: 1px solid #3f527a; border-radius: 9px;
      box-shadow: 0 12px 28px rgba(0,0,0,0.52);
      padding: 6px; display: none; flex-direction: column; gap: 2px; z-index: 5;
    }
    .ad-menu-popup.open { display: flex; }
    .ad-menu-item {
      border: 0; background: transparent; color: #e2e8f0; text-align: left;
      font-family: inherit; font-size: 12.5px; padding: 7px 10px; border-radius: 6px;
      cursor: pointer; transition: background .12s ease, color .12s ease;
    }
    .ad-menu-item:hover { background: #334366; color: #ffffff; }
    .ad-menu-hint { font-size: 11px; color: #8a99b5; }

    .ad-ch-form { display: flex; align-items: flex-end; gap: 8px; padding: 10px 12px; background: #242d42; border-top: 1px solid #334263; }
    .ad-ch-form textarea {
      flex: 1; min-width: 0; min-height: 38px; max-height: 92px;
      background: #161b26; border: 1px solid #3f4f73; border-radius: 7px;
      padding: 9px 11px; color: #ffffff;
      font-family: inherit; font-size: 13px; line-height: 1.35;
      outline: none; resize: none; overflow-y: auto;
    }
    .ad-ch-form textarea:focus { border-color: #60a5fa; }
    .ad-ch-form button {
      flex: none; height: 38px; min-width: 44px;
      border: 0; background: #3b82f6; color: #ffffff; font-size: 15px; font-weight: 600;
      padding: 0 14px; border-radius: 7px; cursor: pointer; transition: background .14s ease;
    }
    .ad-ch-form button:hover { background: #2563eb; }

    /* Mobile Hamburger Menu (all pages <= 960px, exact New Look 28x28 style, zero background box) */
    .ad-nav-toggle {
      display: none;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      padding: 0;
      margin-right: 6px;
      border: 0 !important;
      outline: none !important;
      box-shadow: none !important;
      background: transparent !important;
      -webkit-tap-highlight-color: transparent;
      color: #f1f5f9;
      cursor: pointer;
      flex: none;
      transition: opacity 0.14s ease;
    }
    .ad-nav-toggle:hover,
    .ad-nav-toggle:active,
    .ad-nav-toggle:focus {
      background: transparent !important;
      opacity: 0.72;
    }
    .ad-nav-toggle svg { display: block; width: 28px; height: 28px; }

    /* Unified Compact Footer Alignment (all 5 blocks evenly spaced across width) */
    .site-footer .footer-compact {
      display: flex !important;
      align-items: flex-start !important;
      justify-content: space-between !important;
      gap: 20px 24px !important;
    }
    .site-footer .footer-left {
      display: flex !important;
      flex-direction: column !important;
      gap: 8px !important;
      flex: none;
    }
    .site-footer .footer-col-stack {
      display: flex !important;
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 6px !important;
      margin-top: 2px;
    }
    .site-footer .footer-col-stack a {
      font-size: 13px !important;
      line-height: 1.36 !important;
      color: var(--text-secondary, #b6bfcc);
      text-decoration: none;
      white-space: nowrap;
      transition: color 0.14s ease;
    }
    .site-footer .footer-col-stack a:hover {
      color: var(--text-primary, #f1f5f9);
    }
    .site-footer .footer-policy-col {
      font-size: 13px !important;
      line-height: 1.36 !important;
      color: var(--text-secondary, #b6bfcc) !important;
      text-decoration: none !important;
      text-align: left !important;
      white-space: nowrap;
      margin-top: 2px;
      transition: color 0.14s ease;
    }
    .site-footer .footer-policy-col:hover {
      color: var(--text-primary, #f1f5f9) !important;
    }
    .site-footer .footer-addr {
      font-size: 13px !important;
      line-height: 1.36 !important;
      color: var(--text-secondary, #b6bfcc) !important;
      text-align: left !important;
      white-space: nowrap;
      margin-top: 2px;
    }
    @media (max-width: 1080px) {
      .site-footer .footer-compact {
        flex-wrap: wrap !important;
        justify-content: flex-start !important;
        gap: 18px 32px !important;
      }
      .site-footer .footer-left {
        width: 100%;
      }
    }
    @media (max-width: 640px) {
      .site-footer .footer-compact {
        flex-direction: column !important;
        align-items: flex-start !important;
        gap: 14px !important;
      }
      .site-footer .footer-col-stack,
      .site-footer .footer-policy-col,
      .site-footer .footer-addr {
        margin-top: 0;
      }
      .site-footer .footer-addr {
        white-space: normal !important;
      }
    }
    @media (max-width: 960px) {
      html, body {
        overflow-x: clip !important;
        max-width: 100% !important;
      }
      /* Prevent iOS Safari auto-zoom when focusing any text field (<16px triggers page zoom) */
      .ad-ch-form textarea {
        font-size: 16px !important;
      }
      .site-header {
        position: sticky;
        top: 0;
        z-index: 60;
      }
      .site-header .header-inner {
        height: 60px !important;
        flex-wrap: nowrap !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 12px !important;
      }
      .site-header .brand-svg,
      .site-header .brand-logo-svg {
        height: 26px !important;
        width: auto !important;
      }
      .ad-nav-toggle {
        display: inline-flex;
      }
      .site-header .main-nav {
        display: none !important;
        position: fixed;
        top: 60px;
        left: 0;
        right: 0;
        z-index: 59;
        background: rgba(24, 27, 33, 0.98);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border-bottom: 1px solid #2e3440;
        padding: 14px 20px 22px;
        flex-direction: column !important;
        align-items: flex-start !important;
        gap: 4px !important;
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.6);
      }
      .site-header.nav-open .main-nav {
        display: flex !important;
      }
      .site-header.nav-open .main-nav .btn-ui {
        width: 100%;
        height: 40px;
        justify-content: flex-start;
        padding: 0 10px;
        font-size: 16px;
      }
      .site-header.nav-open .main-nav .nav-cta {
        margin: 10px 0 0 10px;
        height: 36px;
        font-size: 16px;
      }
    }
    @media (max-width: 640px) {
      input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]),
      textarea,
      select {
        font-size: 16px !important;
      }
      #ad-chat-fab {
        right: 16px;
        bottom: calc(44px + env(safe-area-inset-bottom, 0px));
        max-width: calc(100vw - 32px);
      }
      body.ad-chat-open #ad-chat-fab {
        display: none !important;
      }
      #ad-chat-box {
        left: 12px;
        right: 12px;
        width: auto;
        max-width: calc(100vw - 24px);
        bottom: calc(42px + env(safe-area-inset-bottom, 0px));
        height: min(70dvh, 520px);
        max-height: calc(100dvh - 76px - env(safe-area-inset-bottom, 0px));
        border-radius: 14px;
        overscroll-behavior: contain;
      }
      .ad-ch-head { padding: 11px 13px; }
      .ad-ch-log {
        padding: 12px;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
      }
      .ad-msg { max-width: 90%; font-size: 14px; }
      .ad-menu-bar { padding: 6px 10px; }
      .ad-menu-hint { display: none; }
      .ad-ch-form { padding: 8px 10px; gap: 8px; }
      .ad-ch-form textarea { min-height: 40px; padding: 9px 11px; }
      .ad-ch-form button { height: 40px; min-width: 46px; }
    }
  `;
  const styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  // Mobile Hamburger Menu (3 horizontal bars aligned with brand logo, offset from right edge)
  (() => {
    const header = document.querySelector('.site-header');
    const headerInner = header?.querySelector('.header-inner');
    const nav = header?.querySelector('.main-nav');
    if (!header || !headerInner || !nav || header.querySelector('.ad-nav-toggle')) return;

    const BURGER_SVG = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="square"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';
    const CLOSE_SVG = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="square"><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ad-nav-toggle';
    btn.setAttribute('aria-label', 'Открыть меню');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = BURGER_SVG;
    headerInner.insertBefore(btn, nav);

    const setOpen = (open) => {
      header.classList.toggle('nav-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      btn.innerHTML = open ? CLOSE_SVG : BURGER_SVG;
    };

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setOpen(!header.classList.contains('nav-open'));
    });
    nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('click', (e) => {
      if (header.classList.contains('nav-open') && !header.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && header.classList.contains('nav-open')) setOpen(false);
    });
  })();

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
          <div class="ad-ch-sub">На связи · Идеи и эскизы · Контакты</div>
        </div>
      </div>
      <button type="button" class="ad-ch-close" id="adChClose" aria-label="Закрыть">✕</button>
    </div>
    <div class="ad-ch-log" id="adChLog">
      <div class="ad-msg bot">Привет! Я Жора, цифровой помощник Арт Строй Декор. Опишите своими словами, какую зону, сцену или мебель вы хотите — помогу уточнить детали и собрать точный эскиз.</div>
    </div>
    <div class="ad-menu-bar">
      <button type="button" class="ad-menu-toggle" id="adMenuToggle" aria-expanded="false">☰ Быстрые вопросы ▴</button>
      <span class="ad-menu-hint">Опишите идею ниже</span>
      <div class="ad-menu-popup" id="adMenuPopup" role="menu">
        <button type="button" class="ad-menu-item" data-q="Какие у вас сроки производства и монтажа?">Сроки и ночной монтаж</button>
        <button type="button" class="ad-menu-item" data-q="Где находится ваш цех и можно ли приехать посмотреть образцы?">Цех в Химках</button>
        <button type="button" class="ad-menu-item" data-q="Сколько примерно стоит камерная застройка или зона отдыха?">Ориентир по бюджету</button>
        <button type="button" class="ad-menu-item" data-q="Как связаться с руководителем проекта Натальей?">Контакты Натальи</button>
      </div>
    </div>
    <div class="ad-ch-form" id="adChForm">
      <textarea id="adChInp" rows="1" placeholder="Опишите идею или задайте вопрос…" autocomplete="off" autocorrect="on" autocapitalize="sentences" spellcheck="true" enterkeyhint="send" data-form-type="other" data-lpignore="true"></textarea>
      <button type="button" id="adChSend" aria-label="Отправить">→</button>
    </div>
  `;
  document.body.appendChild(box);

  const log = document.getElementById('adChLog');
  const inp = document.getElementById('adChInp');
  const sendBtn = document.getElementById('adChSend');
  const closeBtn = document.getElementById('adChClose');
  const menuToggle = document.getElementById('adMenuToggle');
  const menuPopup = document.getElementById('adMenuPopup');

  const isMobileChat = () => window.matchMedia('(max-width: 640px)').matches;
  const resetBoxViewport = () => {
    box.style.top = '';
    box.style.bottom = '';
    box.style.left = '';
    box.style.right = '';
    box.style.width = '';
    box.style.height = '';
    box.style.maxHeight = '';
  };
  const syncMobileViewport = () => {
    if (!box.classList.contains('open') || !isMobileChat()) {
      resetBoxViewport();
      return;
    }
    const vv = window.visualViewport;
    if (!vv) {
      resetBoxViewport();
      return;
    }
    const pad = 8;
    const availW = Math.max(260, Math.floor(vv.width - pad * 2));
    const availH = Math.max(220, Math.floor(vv.height - pad * 2));
    const keyboardOpen = vv.height < window.innerHeight - 100;
    if (keyboardOpen) {
      box.style.left = Math.round(vv.offsetLeft + pad) + 'px';
      box.style.right = 'auto';
      box.style.width = availW + 'px';
      box.style.top = Math.round(vv.offsetTop + pad) + 'px';
      box.style.bottom = 'auto';
      box.style.height = availH + 'px';
      box.style.maxHeight = availH + 'px';
      log.scrollTop = log.scrollHeight;
    } else {
      resetBoxViewport();
    }
  };
  const setChatOpen = (open) => {
    box.classList.toggle('open', open);
    document.body.classList.toggle('ad-chat-open', open);
    if (!open) {
      setMenuOpen(false);
      inp.blur();
      resetBoxViewport();
    } else {
      syncMobileViewport();
      if (!isMobileChat() && !window.matchMedia('(pointer: coarse)').matches) {
        inp.focus();
      }
    }
  };
  const autoResizeInput = () => {
    inp.style.height = 'auto';
    inp.style.height = Math.min(92, Math.max(38, inp.scrollHeight)) + 'px';
  };

  const chatHistory = [];
  let isWaiting = false;

  const setMenuOpen = (open) => {
    menuPopup.classList.toggle('open', open);
    menuToggle.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuToggle.textContent = open ? '☰ Быстрые вопросы ▾' : '☰ Быстрые вопросы ▴';
  };

  menuToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    setMenuOpen(!menuPopup.classList.contains('open'));
  });
  menuPopup.addEventListener('click', (e) => {
    const item = e.target.closest('.ad-menu-item');
    if (!item) return;
    setMenuOpen(false);
    send(item.dataset.q || item.textContent);
  });
  box.addEventListener('click', (e) => {
    if (!menuPopup.contains(e.target) && e.target !== menuToggle) setMenuOpen(false);
  });

  const addMsg = (payload, who) => {
    const d = document.createElement('div');
    d.className = 'ad-msg ' + who;
    if (typeof payload === 'string') {
      d.textContent = payload;
    } else {
      const p = document.createElement('div');
      p.textContent = payload.text || '';
      d.appendChild(p);
      if (payload.readyToGenerate && payload.studioPrompt) {
        const gBox = document.createElement('div');
        gBox.className = 'ad-gen-box';

        const sum = document.createElement('div');
        sum.className = 'ad-gen-summary';
        sum.textContent = payload.studioPrompt;
        gBox.appendChild(sum);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ad-msg-action';
        btn.textContent = 'Нажмите сюда для генерации картинки';
        btn.addEventListener('click', () => {
          if (window.ArtsDecorStudio && typeof window.ArtsDecorStudio.openWithPrompt === 'function') {
            setChatOpen(false);
            window.ArtsDecorStudio.openWithPrompt(payload.studioPrompt);
          } else {
            window.location.href = './modules.html?prompt=' + encodeURIComponent(payload.studioPrompt) + '#design-studio';
          }
        });
        gBox.appendChild(btn);
        d.appendChild(gBox);
      }
    }
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  };

  // Запасной локальный режим (если воркер недоступен без VPN) — без картинок и без выуживания телефона
  const localFallbackReply = (q) => {
    const s = q.toLowerCase();
    if (/придур|идиот|дебил|туп|глуп|дурак|тормоз/.test(s)) {
      return { text: 'Справедливо, каюсь — затупил! Расскажите спокойно, что именно хочется построить, и я разберусь по сути.' };
    }
    if (/сроки|монтаж|ночн/.test(s)) {
      return { text: 'Узлы мы заранее собираем в цехе 1 800 м², поэтому ночной монтаж на площадке занимает 6–8 часов. Камерные проекты делаем от 5 дней, крупные — за 2–4 недели.' };
    }
    if (/химк|цех|адрес|приехать|образец|образц/.test(s)) {
      return { text: 'Цех 1 800 м² расположен в г.о. Химки, пос. Подсобное хозяйство санатория им. Артёма (15 км от МКАД). Можно приехать и вживую посмотреть материалы и предсборку.' };
    }
    if (/натал|контакт|телефон|связ/.test(s)) {
      return { text: 'Прямой телефон Натальи: +7 (919) 771-53-93, цех: +7 (495) 120-53-93, Telegram: @maposia, почта: contacts@artsdecor.ru.' };
    }
    if (/стои|цен|бюджет|прайс/.test(s)) {
      return { text: 'Камерные зоны и малый формат обычно укладываются в 250–650 тыс. ₽, крупные сцены и залы — от 650 тыс. ₽. Если опишете, что именно нужно, помогу собрать визуальный эскиз.' };
    }
    if (/кошк|котик|кот[её]н|собак|ног|лап/.test(s)) {
      return { text: 'Зависит от того, с какой стороны считать — так можно и 25 ног насчитать! Но лучше давайте придумаем классное пространство под вашу задачу. Какую зону хочется сделать?' };
    }
    if (/сайт|верст|код|програм/.test(s)) {
      return { text: 'Наталья запретила мне верстать сайты на стороне — я работаю только по архитектуре пространств и QR-интерактиву! Расскажите, какую зону для людей вы задумали?' };
    }
    return {
      text: 'Интересная идея! Подскажите, на сколько человек рассчитана эта зона и какие материалы ближе — тёплое дерево с мягким светом или строгий тёмный графит?',
      readyToGenerate: q.trim().length > 35,
      studioPrompt: q.trim().length > 35 ? q.trim() : ''
    };
  };

  const askWorker = async (userText) => {
    const resp = await fetch(window.ARTSDECOR_CHAT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'chat',
        message: userText,
        history: chatHistory.slice(-16)
      })
    });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const data = await resp.json();
    if (!data || !data.reply) throw new Error('Invalid chat response');
    return {
      text: data.reply,
      readyToGenerate: Boolean(data.readyToGenerate && data.studioPrompt),
      studioPrompt: String(data.studioPrompt || '').trim()
    };
  };

  const send = async (txt) => {
    const v = String(txt || '').trim();
    if (!v || isWaiting) return;

    addMsg(v, 'usr');
    isWaiting = true;
    const typingEl = addMsg('Жора печатает…', 'bot typing');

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

  const submitInput = () => {
    const v = inp.value.trim();
    if (!v) return;
    inp.value = '';
    autoResizeInput();
    send(v);
  };

  fab.addEventListener('click', () => {
    setChatOpen(!box.classList.contains('open'));
  });
  closeBtn.addEventListener('click', () => {
    setChatOpen(false);
  });
  sendBtn.addEventListener('click', submitInput);
  inp.addEventListener('input', autoResizeInput);
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitInput();
    }
  });
  inp.addEventListener('focus', () => {
    if (isMobileChat()) {
      setTimeout(syncMobileViewport, 60);
      setTimeout(syncMobileViewport, 280);
    }
  });
  inp.addEventListener('blur', () => {
    if (isMobileChat()) setTimeout(syncMobileViewport, 120);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncMobileViewport);
    window.visualViewport.addEventListener('scroll', syncMobileViewport);
  }
  window.addEventListener('resize', syncMobileViewport);
})();
