/* Taybah invitation page (room.html). Vanilla, no dependencies, no storage, no analytics.
   The invite key is read from the URL fragment (lower-cased). It leaves the page only in the preview request body and in the app link.
   Every name from the API is written with textContent, never innerHTML. */
(function () {
  'use strict';

  var page = document.querySelector('[data-room-page]');
  if (!page || !window.fetch) return;

  var API = 'https://app.taybah-app.com/api/v1/quiz/rooms/preview';
  var TIMEOUT_MS = 10000;
  var AUTO_OPEN_DELAY_MS = 600;
  var KEY_RE = /^[0-9a-f]{32}$/;

  var lang = document.documentElement.lang === 'en' ? 'en' : 'ar';
  var key = (location.hash || '').slice(1).toLowerCase();
  var validKey = KEY_RE.test(key);
  var joinLink = 'taybah://quiz/rooms/join?key=' + key;
  var appLink = 'taybah://quiz';
  var openLink = page.querySelector('[data-room-open]');
  var retryBtn = page.querySelector('[data-room-retry]');
  var langLink = page.querySelector('[data-room-lang]');
  var autoOpened = false;

  /* Icon names as the frames write them (with the article in Arabic). */
  var ICONS = {
    ar: { crescent: 'الهلال', star: 'النجمة', lantern: 'الفانوس', palm: 'النخلة', compass: 'البوصلة', sun: 'الشمس', minaret: 'المئذنة', pen: 'القلم', mountain: 'الجبل', wave: 'الموجة' },
    en: { crescent: 'Crescent', star: 'Star', lantern: 'Lantern', palm: 'Palm', compass: 'Compass', sun: 'Sun', minaret: 'Minaret', pen: 'Pen', mountain: 'Mountain', wave: 'Wave' }
  };

  var arPlural = new Intl.PluralRules('ar');

  var T = {
    ar: {
      room: function (n) { return 'غرفة ' + n; },
      from: function (n) { return 'من ' + n; },
      solo: 'فردي', teams: 'فريقان', timed: 'ضد الوقت', fastest: 'الأسرع',
      /* 3-10 use the plural (few); 11 and up, and 15/20/30, use the accusative singular (many). */
      questions: function (n) { return num(n) + (arPlural.select(Number(n)) === 'few' ? ' أسئلة' : ' سؤالًا'); },
      seconds: function (n) { return num(n) + (arPlural.select(Number(n)) === 'few' ? ' ثوانٍ' : ' ثانية'); },
      members: function (c, l) { return 'دخل ' + c + ' من ' + l; },
      players: function (c, l) { return c + ' من ' + l; }
    },
    en: {
      room: function (n) { return n + "'s room"; },
      from: function (n) { return 'From ' + n; },
      solo: 'Solo', teams: 'Two teams', timed: 'Against the clock', fastest: 'Fastest',
      questions: function (n) { return n + ' questions'; },
      seconds: function (n) { return n + ' seconds'; },
      members: function (c, l) { return c + ' of ' + l + ' joined'; },
      players: function (c, l) { return c + ' of ' + l; }
    }
  };
  var L = T[lang];

  function num(n) {
    return Number(n).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US');
  }

  function iconName(icon) {
    return (icon && ICONS[lang][icon]) || '';
  }

  /* Host name if one was typed, otherwise the icon's name. */
  function hostLabel(host) {
    host = host || {};
    return (host.name ? String(host.name) : '') || iconName(host.icon);
  }

  function $(sel) {
    return page.querySelector(sel);
  }

  function setText(sel, text) {
    var el = $(sel);
    if (el) el.textContent = text;
  }

  function show(state) {
    page.setAttribute('data-room-state', state);
    page.querySelectorAll('[data-room-block]').forEach(function (el) {
      el.hidden = el.getAttribute('data-room-block') !== state;
    });
    if (retryBtn) retryBtn.hidden = state !== 'error';
    if (openLink) {
      if (state === 'ended') openLink.setAttribute('href', appLink);
      else openLink.setAttribute('href', validKey ? joinLink : appLink);
    }
  }

  /* The language link keeps the fragment, so the key stays with the page. */
  if (langLink) {
    langLink.setAttribute('href', langLink.getAttribute('href') + location.hash);
  }

  function isPhone() {
    var ua = navigator.userAgent;
    return /iPhone|iPad|iPod|Android/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  }

  /* Opens the app once per page load, a moment after the details show. Never repeats. */
  function maybeAutoOpen() {
    if (autoOpened || !isPhone()) return;
    autoOpened = true;
    setTimeout(function () {
      window.location.href = joinLink;
    }, AUTO_OPEN_DELAY_MS);
  }

  function renderRoom(room) {
    var opts = room.options || {};
    setText('[data-room-title]', L.room(hostLabel(room.host)));
    setText('[data-room-count]', L.members(num(room.member_count), num(room.member_limit)));
    setText('[data-fact="competition"]', opts.teams ? L.teams : L.solo);
    setText('[data-fact="mode"]', opts.mode === 'fastest' ? L.fastest : L.timed);
    setText('[data-fact="questions"]', L.questions(opts.question_count));
    setText('[data-fact="seconds"]', L.seconds(opts.seconds));
    show('open');
    maybeAutoOpen();
  }

  function renderChallenge(ch) {
    setText('[data-room-challenge-host]', L.from(hostLabel(ch.host)));
    setText('[data-fact="challenge-questions"]', L.questions(ch.question_count));
    setText('[data-fact="challenge-seconds"]', L.seconds(ch.seconds));
    setText('[data-fact="challenge-players"]', L.players(num(ch.player_count), num(ch.player_limit)));
    var full = $('[data-room-challenge-full]');
    if (full) full.hidden = ch.state !== 'full';
    show('challenge');
    maybeAutoOpen();
  }

  function route(body) {
    if (body && body.kind === 'challenge' && body.challenge) return renderChallenge(body.challenge);
    if (body && body.kind === 'room' && body.room) {
      var room = body.room;
      if (room.state === 'full') return show('full');
      if (room.state === 'playing') return show('playing');
      return renderRoom(room);
    }
    throw new Error('unexpected body');
  }

  function load() {
    if (!validKey) {
      show('ended');
      return;
    }
    show('loading');

    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, TIMEOUT_MS);

    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ invite_key: key }),
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      clearTimeout(timer);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error('http ' + res.status);
      return res.json();
    }).then(function (body) {
      if (body === null) show('ended');
      else route(body);
    }).catch(function () {
      clearTimeout(timer);
      show('error');
    });
  }

  if (retryBtn) {
    retryBtn.addEventListener('click', function () {
      load();
    });
  }

  load();
})();
