// URL вашего Cloudflare Worker (подключён к Gemini Vision)
window.NEWLOOK_CONCIERGE_ENDPOINT = window.NEWLOOK_CONCIERGE_ENDPOINT || 'https://newlook-concierge.av-araxit.workers.dev';

(function () {
  var header = document.querySelector('header');
  if (header) {
    var syncHeader = function () {
      header.classList.toggle('scrolled', window.scrollY > 8);
    };
    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });

    var navWrap = header.querySelector('.nav');
    var navLinks = header.querySelector('.nav-links');
    if (navWrap && navLinks && !header.querySelector('.nav-toggle')) {
      var toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'nav-toggle';
      toggleBtn.setAttribute('aria-label', 'Открыть меню');
      toggleBtn.setAttribute('aria-expanded', 'false');
      toggleBtn.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="square"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';
      navWrap.insertBefore(toggleBtn, navLinks);

      toggleBtn.addEventListener('click', function () {
        var open = header.classList.toggle('nav-open');
        toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });

      navLinks.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', function () {
          header.classList.remove('nav-open');
          toggleBtn.setAttribute('aria-expanded', 'false');
        });
      });

      document.addEventListener('click', function (e) {
        if (header.classList.contains('nav-open') && !header.contains(e.target)) {
          header.classList.remove('nav-open');
          toggleBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }
  }

  document.querySelectorAll('.faq-q').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.closest('.faq-item');
      if (!item) return;
      var willOpen = !item.classList.contains('open');
      item.classList.toggle('open', willOpen);
      var sign = btn.querySelector('.plus');
      if (sign) sign.textContent = willOpen ? '−' : '+';
    });
  });

  document.querySelectorAll('.copy-link[data-copy]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      var val = el.getAttribute('data-copy');
      var target = el.querySelector('.channel-go') || el;
      var orig = target.getAttribute('data-label') || target.textContent;
      target.setAttribute('data-label', orig);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).catch(function () {});
      } else {
        var ta = document.createElement('textarea');
        ta.value = val;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (err) {}
        document.body.removeChild(ta);
      }
      target.textContent = 'Скопировано';
      setTimeout(function () { target.textContent = orig; }, 1400);
    });
  });

  initConciergeWidget();
})();

function parseStudioContact(raw) {
  var text = String(raw || '').trim();
  if (!text) return { ok: false, reason: 'empty' };

  // 1. Проверка email (полный или с забытым доменом .ru/.com)
  var emailTokens = text.match(/[^\s,;]+@[^\s,;]+/g) || [];
  for (var i = 0; i < emailTokens.length; i++) {
    var tok = emailTokens[i].replace(/[.,!?;:]+$/, '');
    if (/^[^\s@]+@[^\s@]+\.[a-zA-Zа-яА-ЯёЁ]{2,}$/.test(tok)) {
      return { ok: true, type: 'email', value: tok };
    }
    if (/^[^\s@]+@[^\s@.]+$/.test(tok)) {
      return {
        ok: false,
        reason: 'bad_email',
        msg: 'Кажется, в адресе электронной почты не хватает окончания (например, .ru или .com). Проверьте, пожалуйста, это email или ваш ник в Telegram?'
      };
    }
  }

  // 2. Проверка Telegram (@username или t.me/username)
  var tgLink = text.match(/(?:https?:\/\/)?t\.me\/([a-zA-Z][a-zA-Z0-9_]{4,31})/i);
  if (tgLink) return { ok: true, type: 'telegram', value: '@' + tgLink[1] };

  var tgHandle = text.match(/(?:^|[\s,;])@([a-zA-Z][a-zA-Z0-9_]{4,31})(?=$|[\s,;.!?])/);
  if (tgHandle) return { ok: true, type: 'telegram', value: '@' + tgHandle[1] };

  var shortHandle = text.match(/(?:^|[\s,;])@([^\s,;]+)/);
  if (shortHandle) {
    return {
      ok: false,
      reason: 'bad_telegram',
      msg: 'Ник в Telegram обычно состоит минимум из 5 латинских символов после @. Проверьте, пожалуйста, написание.'
    };
  }

  // 3. Проверка телефона в свободном формате (без шаблонов и масок)
  var digits = text.replace(/\D/g, '');
  if (digits.length > 0) {
    var hasPlus = /^\s*\+/.test(text);
    var isSameDigits = /^(\d)\1+$/.test(digits);
    var isValidRu11 = (digits.length === 11 && (digits[0] === '7' || digits[0] === '8'));
    var isValidRu10 = (digits.length === 10 && digits[0] === '9');
    var isValidIntl = (hasPlus && digits.length >= 11 && digits.length <= 15 && digits[0] !== '7' && digits[0] !== '8');

    if ((isValidRu11 || isValidRu10 || isValidIntl) && !isSameDigits) {
      return { ok: true, type: 'phone', value: text };
    }
    if (digits.length >= 4 && digits.length < 10) {
      return {
        ok: false,
        reason: 'phone_short',
        msg: 'Похоже на номер телефона, но цифр не хватает — скорее всего, по этому номеру не удастся дозвониться. Проверьте, пожалуйста, номер целиком.'
      };
    }
    if (digits.length > 11 || (digits.length === 10 && digits[0] !== '9') || (digits.length === 11 && digits[0] !== '7' && digits[0] !== '8') || isSameDigits) {
      return {
        ok: false,
        reason: 'phone_wrong',
        msg: 'Похоже, в номере телефона ошибка или лишние цифры — по нему не получится дозвониться. Уточните, пожалуйста, номер, либо напишите email или @username в Telegram.'
      };
    }
  }

  return {
    ok: false,
    reason: 'unknown',
    msg: 'Не удалось распознать контакт. Укажите, пожалуйста, телефон с правильным количеством цифр, email (с доменом .ru/.com) или @username в Telegram.'
  };
}

function validateStudioName(raw) {
  var text = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!text) return { ok: false, msg: 'Укажите, пожалуйста, ваше имя.' };
  if (text.length < 2 || text.length > 60 || !/^[А-Яа-яЁёA-Za-z][А-Яа-яЁёA-Za-z\s.'’\-]*$/.test(text)) {
    return { ok: false, msg: 'Укажите корректное имя — только буквы, без цифр и посторонних символов.' };
  }
  var letters = (text.match(/[А-Яа-яЁёA-Za-z]/g) || []).join('');
  if (letters.length < 2 || /^([А-Яа-яЁёA-Za-z])\1{2,}$/i.test(letters)) {
    return { ok: false, msg: 'Похоже, имя заполнено некорректно — укажите настоящее имя.' };
  }
  return { ok: true, value: text };
}

function submitStudioMessage(formId, statusId) {
  var form = document.getElementById(formId);
  var status = document.getElementById(statusId);
  if (!form || !status) return;
  var nameInput = form.querySelector('[data-field="name"]');
  var phoneInput = form.querySelector('[data-field="phone"]');
  var consentInput = form.querySelector('[data-field="consent"]');
  var nameVal = nameInput ? nameInput.value.trim() : '';
  var phoneVal = phoneInput ? phoneInput.value.trim() : '';
  if (nameInput) {
    var nameCheck = validateStudioName(nameVal);
    if (!nameCheck.ok) {
      status.textContent = nameCheck.msg;
      status.classList.add('show');
      nameInput.focus();
      return;
    }
  }
  if (!phoneVal) {
    status.textContent = 'Укажите, пожалуйста, телефон, email или @telegram, чтобы мы могли ответить вам.';
    status.classList.add('show');
    if (phoneInput) phoneInput.focus();
    return;
  }
  var parsed = parseStudioContact(phoneVal);
  if (!parsed.ok) {
    status.textContent = parsed.msg || 'Укажите, пожалуйста, корректный телефон, email или @username в Telegram.';
    status.classList.add('show');
    if (phoneInput) phoneInput.focus();
    return;
  }
  if (consentInput && !consentInput.checked) {
    status.textContent = 'Пожалуйста, подтвердите согласие на обработку персональных данных.';
    status.classList.add('show');
    consentInput.focus();
    return;
  }
  status.textContent = 'Контакт принят — свяжемся с вами в ближайшее время.';
  status.classList.add('show');
  form.reset();
}

window.askNewLookRobot = function (message, imageFile, options) {
  var opts = options || {};
  var endpoint = window.NEWLOOK_CONCIERGE_ENDPOINT;
  if (!endpoint) {
    return localRobotFallback(message, !!imageFile).then(function (txt) {
      return opts.fullResponse ? { reply: txt } : txt;
    });
  }
  var toBase64 = imageFile ? fileToBase64(imageFile) : Promise.resolve(null);
  return toBase64.then(function (imgData) {
    var payload = {
      message: message,
      mode: opts.mode || 'chat',
      accents: opts.accents || '',
      task: opts.task || '',
      density: opts.density || 'balanced',
      twoPassMode: opts.twoPassMode || 'auto',
      history: Array.isArray(opts.history) ? opts.history : []
    };
    if (imgData) {
      payload.imageBase64 = imgData.base64;
      payload.mimeType = imgData.mimeType;
    }
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (data && data.reply) {
        return opts.fullResponse ? data : data.reply;
      }
      return localRobotFallback(message, !!imageFile).then(function (txt) {
        return opts.fullResponse ? { reply: txt } : txt;
      });
    }).catch(function () {
      return localRobotFallback(message, !!imageFile).then(function (txt) {
        return opts.fullResponse ? { reply: txt } : txt;
      });
    });
  });
};

function fileToBase64(file) {
  return new Promise(function (resolve) {
    var reader = new FileReader();
    reader.onload = function () {
      var res = String(reader.result || '');
      var idx = res.indexOf(',');
      resolve({
        base64: idx >= 0 ? res.slice(idx + 1) : res,
        mimeType: file.type || 'image/jpeg'
      });
    };
    reader.onerror = function () { resolve(null); };
    reader.readAsDataURL(file);
  });
}

function localRobotFallback(message, hasImage) {
  var q = (message || '').toLowerCase();
  if (hasImage) {
    return Promise.resolve(
      'Снимок площадки принят. Для такого пространства мы обычно подбираем зеркальные подиумы, стойки с живой флористикой и тёплый вечерний свет — похожие решения можно посмотреть в проектах «Чайка» и «Усадьба Суханово» в разделе Портфолио. Оставьте контакт в форме ниже или напишите в Telegram / WhatsApp, чтобы мы подготовили и прислали точную визуализацию под ваш зал.'
    );
  }
  if (q.indexOf('цен') >= 0 || q.indexOf('стоит') >= 0 || q.indexOf('аренд') >= 0 || q.indexOf('зеркал') >= 0) {
    return fetch('./assets/rental/catalog.json').then(function (r) { return r.json(); }).then(function (items) {
      var sample = items.slice(0, 3).map(function (it) { return it.caption; }).join('; ');
      return 'На собственном складе в Москве 72 позиции аренды. Например: ' + sample + '. Все категории открыты в разделе «Аренда декора».';
    }).catch(function () {
      return 'На нашем складе в Москве 72 позиции декора — зеркальные конструкции, вазы, посуда и крупногабаритный декор. Подробности в разделе «Аренда декора».';
    });
  }
  if (q.indexOf('срок') >= 0 || q.indexOf('когд') >= 0 || q.indexOf('врем') >= 0) {
    return Promise.resolve('Для камерных ужинов, витрин и фотозон достаточно 3–7 дней. Для крупных свадеб и усадебных проектов лучше обращаться за 3–6 недель.');
  }
  return Promise.resolve('Здравствуйте! Я ночной ассистент студии NEW LOOK. Прикрепите фото вашей площадки скрепочкой ниже или спросите про аренду декора, сроки и проекты — отвечу сразу.');
}

function initConciergeWidget() {
  if (document.getElementById('nlBotFab')) return;

  var fab = document.createElement('button');
  fab.type = 'button';
  fab.id = 'nlBotFab';
  fab.className = 'nl-bot-fab';
  fab.innerHTML = '<span>Консьерж NEW LOOK · 24/7</span>';

  var mskHour = (new Date().getUTCHours() + 3) % 24;
  var isNight = mskHour >= 22 || mskHour < 9;
  var greeting = isNight
    ? 'Здравствуйте! Сейчас в Москве ночь и команда отдыхает, но я на связи: подберу декор со склада или посмотрю на фотографию вашей площадки.'
    : 'Здравствуйте! Помогу подобрать декор со склада, сориентирую по срокам и проектам или посмотрю на фотографию вашей площадки.';

  var panel = document.createElement('div');
  panel.id = 'nlBotPanel';
  panel.className = 'nl-bot-panel';
  panel.innerHTML =
    '<div class="nl-bot-head">' +
      '<div>' +
        '<div class="nl-bot-title">Ассистент студии</div>' +
        '<div class="nl-bot-sub">Подбор декора по вашему фото · 24/7</div>' +
      '</div>' +
      '<div style="display:flex; align-items:center; gap:8px;">' +
        '<button type="button" id="nlBotReset" title="Начать новый диалог" style="background:none; border:0; color:rgba(255,255,255,0.68); font-size:12px; cursor:pointer; padding:4px 6px;">Новый</button>' +
        '<button type="button" class="nl-bot-close" id="nlBotClose" aria-label="Закрыть">&times;</button>' +
      '</div>' +
    '</div>' +
    '<div class="nl-bot-msgs" id="nlBotMsgs">' +
      '<div class="nl-msg bot">' + greeting + '</div>' +
    '</div>' +
    '<div class="nl-bot-foot">' +
      '<div id="nlBotFileLabel" style="display:none; font-size:12.5px; color:var(--moss);"></div>' +
      '<textarea class="nl-bot-input" id="nlBotInput" rows="3" placeholder="Опишите площадку, задачу или прикрепите фото..."></textarea>' +
      '<div class="nl-bot-row">' +
        '<label class="nl-bot-iconbtn" style="margin:0;" title="Прикрепить фото площадки">Прикрепить фото<input type="file" id="nlBotFile" accept="image/*" style="display:none;"></label>' +
        '<button type="button" class="nl-bot-send" id="nlBotSend">Отправить</button>' +
      '</div>' +
    '</div>';

  document.body.appendChild(fab);
  document.body.appendChild(panel);

  var STORE_KEY = 'newlook_concierge_history_v1';
  var OPEN_KEY = 'newlook_concierge_open_v1';
  var pendingFile = null;
  var chatHistory = [];
  var msgs = document.getElementById('nlBotMsgs');
  var fileInput = document.getElementById('nlBotFile');
  var fileLabel = document.getElementById('nlBotFileLabel');
  var input = document.getElementById('nlBotInput');

  try {
    var saved = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    if (Array.isArray(saved)) {
      chatHistory = saved.filter(function (m) {
        return m && (m.role === 'user' || m.role === 'model') && typeof m.text === 'string' && m.text.trim();
      });
    }
    if (localStorage.getItem(OPEN_KEY) === '1') {
      panel.classList.add('open');
      fab.classList.add('open');
    }
  } catch (e) {}

  chatHistory.forEach(function (m) {
    var b = document.createElement('div');
    b.className = 'nl-msg ' + (m.role === 'user' ? 'user' : 'bot');
    b.textContent = m.text;
    msgs.appendChild(b);
  });
  msgs.scrollTop = msgs.scrollHeight;

  function saveHistory() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(chatHistory.slice(-24)));
    } catch (e) {}
  }

  fab.onclick = function () {
    var isOpen = panel.classList.toggle('open');
    fab.classList.toggle('open', isOpen);
    try { localStorage.setItem(OPEN_KEY, isOpen ? '1' : '0'); } catch (e) {}
    if (isOpen) msgs.scrollTop = msgs.scrollHeight;
  };
  document.getElementById('nlBotClose').onclick = function () {
    panel.classList.remove('open');
    fab.classList.remove('open');
    try { localStorage.setItem(OPEN_KEY, '0'); } catch (e) {}
  };
  document.getElementById('nlBotReset').onclick = function () {
    chatHistory = [];
    saveHistory();
    msgs.innerHTML = '<div class="nl-msg bot">' + greeting + '</div>';
  };

  fileInput.onchange = function (e) {
    pendingFile = e.target.files[0] || null;
    if (pendingFile) {
      fileLabel.textContent = 'Прикреплено фото: ' + pendingFile.name;
      fileLabel.style.display = 'block';
    } else {
      fileLabel.style.display = 'none';
    }
  };

  function sendBot() {
    var text = input.value.trim();
    if (!text && !pendingFile) return;

    var userBubble = document.createElement('div');
    userBubble.className = 'nl-msg user';
    if (pendingFile) {
      var img = document.createElement('img');
      img.src = URL.createObjectURL(pendingFile);
      userBubble.appendChild(img);
    }
    var span = document.createElement('div');
    span.textContent = text || 'Посмотрите, пожалуйста, на фото площадки и предложите декор.';
    userBubble.appendChild(span);
    msgs.appendChild(userBubble);
    msgs.scrollTop = msgs.scrollHeight;

    var sentFile = pendingFile;
    pendingFile = null;
    fileInput.value = '';
    fileLabel.style.display = 'none';
    input.value = '';

    var waitBubble = document.createElement('div');
    waitBubble.className = 'nl-msg bot';
    waitBubble.textContent = sentFile ? 'Смотрю на фотографию вашей площадки...' : 'Подбираю ответ по базе студии...';
    msgs.appendChild(waitBubble);
    msgs.scrollTop = msgs.scrollHeight;

    var sentText = span.textContent;
    if (!sentFile && /^[+\d@.\w\s()-]{3,60}$/.test(sentText) && (/\d{4,}/.test(sentText) || /@|t\.me\//i.test(sentText))) {
      var chatContact = parseStudioContact(sentText);
      if (!chatContact.ok && chatContact.msg) {
        waitBubble.textContent = chatContact.msg;
        chatHistory.push({ role: 'user', text: sentText });
        chatHistory.push({ role: 'model', text: waitBubble.textContent });
        saveHistory();
        msgs.scrollTop = msgs.scrollHeight;
        return;
      }
    }

    var hadTurns = chatHistory.length > 0;
    window.askNewLookRobot(sentText, sentFile, { history: chatHistory.slice(-12) }).then(function (reply) {
      var cleanReply = String(reply || '');
      if (hadTurns) {
        cleanReply = cleanReply.replace(/^(Здравствуйте|Добрый день|Добрый вечер|Доброе утро|Приветствую|Привет)[!,.:\s]+/i, '');
        if (cleanReply) cleanReply = cleanReply.charAt(0).toUpperCase() + cleanReply.slice(1);
      }
      waitBubble.textContent = cleanReply || reply;
      chatHistory.push({ role: 'user', text: sentText });
      chatHistory.push({ role: 'model', text: waitBubble.textContent });
      saveHistory();
      msgs.scrollTop = msgs.scrollHeight;
    });
  }

  document.getElementById('nlBotSend').onclick = sendBot;
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      sendBot();
    }
  });
}
