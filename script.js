/* Endless Love Events – LP demonstracyjny
 * Sygnały w lokalnej warstwie danych dataLayer (wejście dla GTM, spotkanie 3):
 *   cta_click     { cta_location } – raz na rzeczywiste kliknięcie CTA
 *   form_start    { form_id }      – pierwsza zmiana wartości pola w tym wyświetleniu strony
 *   lead_success  { form_id }      – poprawny demonstracyjny sukces, najwyżej raz na wyświetlenie
 * Do dataLayer NIE trafiają wartości pól (e-mail, termin, forma konsultacji).
 * Sama tablica dataLayer niczego nie wysyła do Google ani Meta.
 * Widoczność sekcji #oferta zmierzy wyzwalacz widoczności elementu w GTM.
 */
(function () {
  'use strict';

  window.dataLayer = window.dataLayer || [];
  function push(obj) { window.dataLayer.push(obj); }

  /* ---------- CTA ---------- */
  document.querySelectorAll('[data-cta-location]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      if (!e.isTrusted) return; // tylko rzeczywiste kliknięcia (mysz, dotyk, Enter), nie wywołania z kodu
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

  /* ---------- Formularz demonstracyjny ----------
   * Formularz nie ma atrybutu action i nic nie wysyła: brak żądania do serwera,
   * a preventDefault() blokuje dopisanie wartości pól do adresu URL.
   */
  var FORM_ID = 'lead-form';
  var form = document.getElementById(FORM_ID);
  if (!form) return;

  var f = {
    email: document.getElementById('f-email'),
    month: document.getElementById('f-month'),
    year: document.getElementById('f-year'),
    noDate: document.getElementById('f-nodate'),
    types: form.querySelectorAll('input[name="consultation_type"]')
  };
  var statusBox = document.getElementById('form-status');
  var successBox = document.getElementById('form-success');
  var submitBtn = document.getElementById('lead-submit');
  var submittedOnce = false;
  var leadSent = false;   // sukces najwyżej raz w tym wyświetleniu strony
  var formStarted = false;

  // Lata: bieżący + 3 kolejne
  var now = new Date();
  for (var y = now.getFullYear(); y <= now.getFullYear() + 3; y++) {
    var o = document.createElement('option');
    o.value = String(y); o.textContent = String(y);
    f.year.appendChild(o);
  }

  // SYGNAŁ form_start – pierwsza zmiana wartości dowolnego pola, raz na wyświetlenie strony
  function onFirstChange() {
    if (formStarted) return;
    formStarted = true;
    push({ event: 'form_start', form_id: FORM_ID });
  }
  form.addEventListener('input', onFirstChange);
  form.addEventListener('change', onFirstChange);

  // „Jeszcze nie znamy daty” wyłącza i czyści pola daty
  f.noDate.addEventListener('change', function () {
    var off = f.noDate.checked;
    [f.month, f.year].forEach(function (s) { s.disabled = off; if (off) s.value = ''; });
    if (submittedOnce || off) validateDate();
  });

  /* ---------- WALIDACJA ---------- */
  function setError(fieldEls, errId, msg) {
    var err = document.getElementById(errId);
    err.textContent = msg || '';
    fieldEls.forEach(function (el) {
      if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    });
    if (submittedOnce) updateSummary();
    return !msg;
  }

  // Ramka zbiorcza nad formularzem aktualizuje się przy każdej poprawce pola
  // (poprawka po teście: wcześniej pokazywała „Popraw 3 pola” nawet po poprawieniu wszystkich).
  function updateSummary() {
    var n = ['err-email', 'err-date', 'err-type'].filter(function (id) {
      return document.getElementById(id).textContent.trim() !== '';
    }).length;
    statusBox.textContent = n === 0 ? '' : (n === 1 ? 'Popraw 1 pole zaznaczone poniżej.' : 'Popraw ' + n + ' pola zaznaczone poniżej.');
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
  f.email.addEventListener('blur', function () { if (submittedOnce || f.email.value) validateEmail(); });
  f.email.addEventListener('input', function () { if (f.email.getAttribute('aria-invalid')) validateEmail(); });
  [f.month, f.year].forEach(function (s) {
    s.addEventListener('change', function () { if (submittedOnce || (f.month.value && f.year.value)) validateDate(); });
  });
  Array.prototype.forEach.call(f.types, function (r) {
    r.addEventListener('change', function () { if (submittedOnce) validateType(); });
  });

  /* ---------- WYSŁANIE (symulacja) ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();          // brak wysyłki i brak danych w adresie URL
    if (leadSent) return;        // ochrona przed drugim sukcesem w tym wyświetleniu strony
    submittedOnce = true;

    // 1) Walidacja wszystkich pól
    var checks = [
      { ok: validateEmail(), el: f.email },
      { ok: validateDate(), el: f.noDate.checked ? f.noDate : (f.month.value ? f.year : f.month) },
      { ok: validateType(), el: f.types[0] }
    ];
    var failed = checks.filter(function (c) { return !c.ok; });

    if (failed.length) {
      // Błędne dane: komunikat i STOP – lead_success nie jest wysyłany
      statusBox.textContent = failed.length === 1
        ? 'Popraw 1 pole zaznaczone poniżej.'
        : 'Popraw ' + failed.length + ' pola zaznaczone poniżej.';
      statusBox.scrollIntoView({ block: 'start', behavior: 'auto' });
      failed[0].el.focus({ preventScroll: true });
      return;
    }

    // 2) Potwierdzony (symulowany) sukces – dopiero TUTAJ wysyłamy sygnał.
    // W prawdziwej usłudze ten blok wykonywałby się po potwierdzeniu z serwera.
    leadSent = true;
    submitBtn.disabled = true;   // przycisk zostaje zablokowany
    statusBox.textContent = '';
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'lead_success',
      form_id: FORM_ID           // bez wartości pól
    });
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
  /* FAQ: po rozwinięciu pytania przy dolnej krawędzi ekranu przewiń tak, żeby odpowiedzi
   * nie zasłaniał przyklejony przycisk (obserwacja 3 z testu zastępczego). */
  [].forEach.call(document.querySelectorAll('details'), function (d) {
    d.addEventListener('toggle', function () {
      /* Sprawdzamy po przeliczeniu układu: rozwinięta odpowiedź może odsunąć formularz
       * poza ekran, a wtedy przyklejony przycisk wraca – liczymy więc jego wysokość zawsze,
       * gdy jest w użyciu (telefon), a nie tylko wtedy, gdy jest akurat widoczny. */
      if (!d.open || !document.body.classList.contains('has-sticky')) return;
      requestAnimationFrame(function () {
        var bottom = d.getBoundingClientRect().bottom;
        var limit = window.innerHeight - sticky.offsetHeight - 16;
        if (bottom > limit) {
          var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          window.scrollBy({ top: bottom - limit, behavior: reduce ? 'auto' : 'smooth' });
        }
      });
    });
  });

  window.addEventListener('resize', updateSticky);
  updateSticky();

  /* ---------- Ustawienia prywatności (Cookiebot) ----------
   * Cookiebot ładuje się przez GTM (szablon Cookiebot CMP), nie bezpośrednio na stronie.
   * Przycisk w stopce pozwala zmienić decyzję także po zamknięciu banera.
   */
  var privacyBtn = document.getElementById('privacy-settings');
  privacyBtn.addEventListener('click', function () {
    if (window.Cookiebot && typeof window.Cookiebot.renew === 'function') {
      window.Cookiebot.renew();
    }
  });

  /* Zmiana zapisanej decyzji → jedno przeładowanie strony.
   * Po zapisaniu nowej decyzji Cookiebot wywołuje zdarzenie CookiebotOnConsentReady.
   * Porównujemy poprzedni i nowy stan kategorii i przeładowujemy, gdy którakolwiek się zmieniła:
   * – cofnięcie: żeby załadowane już biblioteki (GA4, Meta, Clarity) nie działały dalej;
   * – nowa zgoda: tagi GTM „raz na stronę”, zablokowane wcześniej przez brak zgody,
   *   nie uruchamiają się już w tej samej odsłonie (sprawdzone w teście 28.12.2026).
   * Jeśli w tej odsłonie nie było jeszcze żadnego stanu zgody, nie przeładowujemy.
   * Brak pętli: po przeładowaniu punkt odniesienia ustawia się od nowa z zapisanej decyzji,
   * więc kolejne CookiebotOnConsentReady nie widzi już zmiany.
   */
  var CATEGORIES = ['preferences', 'statistics', 'marketing'];
  var lastConsent = null;
  function readConsent() {
    var c = (window.Cookiebot && window.Cookiebot.consent) || {};
    var o = {};
    CATEGORIES.forEach(function (k) { o[k] = !!c[k]; });
    return o;
  }
  window.addEventListener('CookiebotOnConsentReady', function () {
    var current = readConsent();
    if (lastConsent) {
      var changed = CATEGORIES.some(function (k) { return lastConsent[k] !== current[k]; });
      if (changed) {
        lastConsent = current;
        window.location.reload();
        return;
      }
    }
    lastConsent = current;
  });
})();
