(function () {
  var header = document.querySelector('header');
  if (header) {
    var syncHeader = function () {
      header.classList.toggle('scrolled', window.scrollY > 8);
    };
    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });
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
      var orig = el.getAttribute('data-label') || el.textContent;
      el.setAttribute('data-label', orig);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val);
      }
      el.textContent = 'Скопировано';
      setTimeout(function () { el.textContent = orig; }, 1400);
    });
  });
})();

function submitStudioMessage(formId, statusId) {
  var form = document.getElementById(formId);
  var status = document.getElementById(statusId);
  if (!form || !status) return;
  var nameInput = form.querySelector('[data-field="name"]');
  var phoneInput = form.querySelector('[data-field="phone"]');
  var nameVal = nameInput ? nameInput.value.trim() : '';
  var phoneVal = phoneInput ? phoneInput.value.trim() : '';
  if (!nameVal && !phoneVal) {
    status.textContent = 'Укажите имя или номер телефона, чтобы мы могли ответить вам.';
    status.classList.add('show');
    return;
  }
  status.textContent = 'Сообщение получено — свяжемся с вами в ближайшее время.';
  status.classList.add('show');
  form.reset();
}
