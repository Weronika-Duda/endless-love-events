/* Endless Love Events – LP demonstracyjny
 * Zdarzenia w dataLayer (pod GTM, spotkanie 3):
 *   cta_click     { cta_location }
 *   form_start    { form_id }                       – raz na stronę
 *   lead_success  { form_id, consultation_type, wedding_date_known } – raz, po poprawnej walidacji
 * Do dataLayer NIE trafiają: imię, e-mail, data ślubu, treść wiadomości.
 * Widoczność sekcji #oferta mierzy wyzwalacz widoczności elementu w GTM.
 */
(function () {
  'use strict';

  window.dataLayer = window.dataLayer || [];
  function push(obj) { window.dataLayer.push(obj); }

  /* ---------- CTA ---------- */
  document.querySelectorAll('[data-cta-location]').forEach(function (el) {
    el.addEventListener('click', function () {
      push({ event: 'cta_click', cta_location: el.getAttribute('data-cta-location') });
    });
  });

  /* ---------- Karuzela planera ----------
   * Kropki odpowiadają pozycjom, do których da się przewinąć (na komputerze widać kilka stron naraz,
   * więc pozycji jest mniej niż stron). Liczba kropek przelicza się przy zmianie szerokości okna.
   */
  var track = document.getElementById('planer-track');
  if (track) {
    var slides = Array.prototype.slice.call(track.querySelectorAll('.slide'));
    var prev = document.querySelector('.carousel-btn[data-dir="-1"]');
    var next = document.querySelector('.carousel-btn[data-dir="1"]');
    var dotsBox = document.querySelector('.carousel-dots');
    var dots = [];

    function step() {
      return slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : track.clientWidth;
    }
    function maxScroll() { return Math.max(0, track.scrollWidth - track.clientWidth); }
    function positions() { return Math.max(1, Math.ceil(maxScroll() / step() - 0.05) + 1); }
    function atEnd() { return track.scrollLeft >= maxScroll() - 4; }
    function current() {
      if (atEnd()) return positions() - 1;
      return Math.min(positions() - 1, Math.round(track.scrollLeft / step()));
    }
    function smooth() {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    }
    function goTo(i) {
      var n = positions();
      i = Math.max(0, Math.min(n - 1, i));
      var left = i === n - 1 ? maxScroll() : i * step();
      track.scrollTo({ left: left, behavior: smooth() });
    }
    function buildDots() {
      var n = positions();
      if (dots.length === n) return;
      dotsBox.innerHTML = '';
      dots = [];
      for (var i = 0; i < n; i++) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', 'Pozycja ' + (i + 1) + ' z ' + n);
        b.addEventListener('click', (function (k) { return function () { goTo(k); }; })(i));
        dotsBox.appendChild(b);
        dots.push(b);
      }
      dotsBox.hidden = n < 2;
    }
    function update() {
      buildDots();
      var idx = current();
      dots.forEach(function (d, i) {
        if (i === idx) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
      });
      prev.disabled = track.scrollLeft <= 4;
      next.disabled = atEnd();
    }
    prev.addEventListener('click', function () { goTo(current() - 1); });
    next.addEventListener('click', function () { goTo(current() + 1); });
    var t;
    track.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(update, 60); }, { passive: true });
    window.addEventListener('resize', update);
    window.addEventListener('load', update);
    update();
  }

  /* ---------- Formularz ---------- */
  var form = document.getElementById('konsultacja');
  if (!form) return;

  var f = {
    name: document.getElementById('f-name'),
    email: document.getElementById('f-email'),
    month: document.getElementById('f-month'),
    year: document.getElementById('f-year'),
    noDate: document.getElementById('f-nodate'),
    types: form.querySelectorAll('input[name="consultation_type"]')
  };
  var statusBox = document.getElementById('form-status');
  var successBox = document.getElementById('form-success');
  var submitBtn = form.querySelector('button[type="submit"]');
  var submittedOnce = false;
  var leadSent = false;
  var formStarted = false;

  // Lata: bieżący + 3 kolejne
  var now = new Date();
  for (var y = now.getFullYear(); y <= now.getFullYear() + 3; y++) {
    var o = document.createElement('option');
    o.value = String(y); o.textContent = String(y);
    f.year.appendChild(o);
  }

  // form_start – pierwsza zmiana wartości dowolnego pola, raz na stronę
  function onFirstChange() {
    if (formStarted) return;
    formStarted = true;
    push({ event: 'form_start', form_id: 'konsultacja' });
  }
  form.addEventListener('input', onFirstChange);
  form.addEventListener('change', onFirstChange);

  // „Jeszcze nie znamy daty” wyłącza i czyści pola daty
  f.noDate.addEventListener('change', function () {
    var off = f.noDate.checked;
    [f.month, f.year].forEach(function (s) { s.disabled = off; if (off) s.value = ''; });
    if (submittedOnce || off) validateDate();
  });

  function setError(fieldEls, errId, msg) {
    var err = document.getElementById(errId);
    err.textContent = msg || '';
    fieldEls.forEach(function (el) {
      if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    });
    return !msg;
  }

  function validateName() {
    var v = f.name.value.trim();
    var msg = '';
    if (!v) msg = 'Wpiszcie imię.';
    else if (v.length < 2) msg = 'Imię musi mieć co najmniej 2 znaki.';
    return setError([f.name], 'err-name', msg);
  }

  function validateEmail() {
    var v = f.email.value.trim();
    var msg = '';
    if (!v) msg = 'Wpiszcie adres e-mail.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = 'Wpiszcie poprawny adres e-mail, np. ania@example.com.';
    return setError([f.email], 'err-email', msg);
  }

  function validateDate() {
    var msg = '';
    if (!f.noDate.checked) {
      var m = parseInt(f.month.value, 10);
      var y = parseInt(f.year.value, 10);
      if (!m && !y) msg = 'Wybierzcie miesiąc i rok ślubu albo zaznaczcie „Jeszcze nie znamy daty”.';
      else if (!m) msg = 'Wybierzcie miesiąc ślubu.';
      else if (!y) msg = 'Wybierzcie rok ślubu.';
      else if (y === now.getFullYear() && m < now.getMonth() + 1) msg = 'Ten miesiąc już minął – wybierzcie przyszły termin.';
    }
    return setError([f.month, f.year], 'err-date', msg);
  }

  function selectedType() {
    var sel = form.querySelector('input[name="consultation_type"]:checked');
    return sel ? sel.value : '';
  }
  function validateType() {
    return setError(Array.prototype.slice.call(f.types), 'err-type',
      selectedType() ? '' : 'Wybierzcie formę konsultacji.');
  }

  // Walidacja przy opuszczeniu pola – tylko jeśli coś wpisano albo po pierwszej próbie wysłania.
  // Błąd znika już podczas pisania poprawnej wartości – inaczej zniknięcie komunikatu przy „blur”
  // przesuwa formularz w chwili kliknięcia kolejnego pola i kliknięcie trafia obok.
  f.name.addEventListener('blur', function () { if (submittedOnce || f.name.value) validateName(); });
  f.email.addEventListener('blur', function () { if (submittedOnce || f.email.value) validateEmail(); });
  f.name.addEventListener('input', function () { if (f.name.getAttribute('aria-invalid')) validateName(); });
  f.email.addEventListener('input', function () { if (f.email.getAttribute('aria-invalid')) validateEmail(); });
  [f.month, f.year].forEach(function (s) {
    s.addEventListener('change', function () { if (submittedOnce || (f.month.value && f.year.value)) validateDate(); });
  });
  Array.prototype.forEach.call(f.types, function (r) {
    r.addEventListener('change', function () { if (submittedOnce) validateType(); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (leadSent) return; // ochrona przed podwójnym wysłaniem
    submittedOnce = true;

    var checks = [
      { ok: validateName(), el: f.name },
      { ok: validateEmail(), el: f.email },
      { ok: validateDate(), el: f.noDate.checked ? f.noDate : (f.month.value ? f.year : f.month) },
      { ok: validateType(), el: f.types[0] }
    ];
    var failed = checks.filter(function (c) { return !c.ok; });

    if (failed.length) {
      statusBox.textContent = failed.length === 1
        ? 'Popraw 1 pole zaznaczone poniżej.'
        : 'Popraw ' + failed.length + ' pola zaznaczone poniżej.';
      // Najpierw pokaż komunikat zbiorczy (nie może schować się pod nagłówkiem), potem fokus na pierwszym błędzie
      statusBox.scrollIntoView({ block: 'start', behavior: 'auto' });
      failed[0].el.focus({ preventScroll: true });
      return;
    }

    // Sukces demonstracji
    leadSent = true;
    submitBtn.disabled = true;
    statusBox.textContent = '';
    push({
      event: 'lead_success',
      form_id: 'konsultacja',
      consultation_type: selectedType(),
      wedding_date_known: f.noDate.checked ? 'nie' : 'tak'
    });
    form.hidden = true;
    successBox.hidden = false;
    successBox.focus();
    updateSticky();
  });

  /* ---------- Przyklejone CTA na telefonie ---------- */
  var sticky = document.getElementById('sticky-cta');
  var stickyLink = sticky.querySelector('a');
  var hero = document.getElementById('hero');
  var formSection = document.getElementById('zgloszenie');
  var heroVisible = true;
  var formVisible = false;

  function updateSticky() {
    var mobile = window.matchMedia('(max-width: 767px)').matches;
    var show = mobile && !heroVisible && !formVisible && !leadSent;
    sticky.classList.toggle('is-visible', show);
    sticky.setAttribute('aria-hidden', show ? 'false' : 'true');
    stickyLink.tabIndex = show ? 0 : -1;
    document.body.classList.toggle('has-sticky', mobile);
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      heroVisible = entries[0].isIntersecting; updateSticky();
    }, { threshold: 0 }).observe(hero);
    new IntersectionObserver(function (entries) {
      formVisible = entries[0].isIntersecting; updateSticky();
    }, { threshold: 0 }).observe(formSection);
  }
  window.addEventListener('resize', updateSticky);
  updateSticky();

  /* ---------- Ustawienia zgód ----------
   * Na spotkaniu 3 podepniecie tu CMP, np. Cookiebot.renew().
   */
  var consentBtn = document.getElementById('consent-settings');
  consentBtn.addEventListener('click', function () {
    if (window.Cookiebot && typeof window.Cookiebot.renew === 'function') {
      window.Cookiebot.renew();
    }
  });
})();
