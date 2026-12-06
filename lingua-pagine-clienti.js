/*
 * Lingua delle pagine pubbliche che leggono le clienti di Greta Events.
 * Italiano, English, Espanol, Francais, Deutsch.
 *
 * Il testo italiano resta nell'HTML (lo vedono i motori di ricerca e chi non ha JavaScript);
 * le altre lingue si attivano da qui. Lingua scelta, in quest'ordine:
 *   1. ?lang=xx nell'indirizzo
 *   2. quello che la persona ha scelto in precedenza (localStorage)
 *   3. la lingua del browser
 *   4. italiano
 * Un testo senza traduzione, o una lingua sconosciuta, ricade sull'italiano.
 *
 * Pagine statiche: ogni elemento da tradurre ha data-t="id" e la pagina definisce
 * window.TRADUZIONI_PAGINA = { id: [inglese, spagnolo, francese, tedesco], _titolo: [...] }.
 * Pagine dinamiche (questionario): GretaLingua.t(testoItaliano, dizionario).
 */
(function () {
  var LINGUE = [
    ['it', 'Italiano'],
    ['en', 'English'],
    ['es', 'Español'],
    ['fr', 'Français'],
    ['de', 'Deutsch']
  ];
  var POSTO = { en: 0, es: 1, fr: 2, de: 3 };
  var CHIAVE = 'greta-events-lingua';

  function valida(codice) {
    if (!codice) return null;
    var base = String(codice).slice(0, 2).toLowerCase();
    for (var i = 0; i < LINGUE.length; i++) if (LINGUE[i][0] === base) return base;
    return null;
  }
  function daIndirizzo() {
    try { return valida(new URLSearchParams(location.search).get('lang')); } catch (e) { return null; }
  }
  function daMemoria() {
    try { return valida(localStorage.getItem(CHIAVE)); } catch (e) { return null; }
  }
  function daBrowser() {
    var elenco = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language];
    for (var i = 0; i < elenco.length; i++) {
      var l = valida(elenco[i]);
      if (l) return l;
    }
    return null;
  }
  function ricorda(lingua) {
    try { localStorage.setItem(CHIAVE, lingua); } catch (e) {}
  }

  var corrente = 'it';
  var opzioni = {};
  var botoni = [];

  // Traduce un testo italiano con un dizionario { 'testo italiano': [en, es, fr, de] }.
  function t(italiano, dizionario) {
    if (corrente === 'it' || !dizionario) return italiano;
    var voce = dizionario[italiano];
    var testo = voce && voce[POSTO[corrente]];
    return testo ? testo : italiano;
  }

  function applicaStatico() {
    var T = window.TRADUZIONI_PAGINA || {};
    var nodi = document.querySelectorAll('[data-t]');
    for (var i = 0; i < nodi.length; i++) {
      var n = nodi[i];
      if (n._italiano === undefined) n._italiano = n.innerHTML;
      var voce = T[n.getAttribute('data-t')];
      var testo = corrente !== 'it' && voce ? voce[POSTO[corrente]] : null;
      n.innerHTML = testo ? testo : n._italiano;
    }
    if (!document._titoloItaliano) document._titoloItaliano = document.title;
    var titolo = corrente !== 'it' && T._titolo ? T._titolo[POSTO[corrente]] : null;
    document.title = titolo ? titolo : document._titoloItaliano;

    // I collegamenti alle altre pagine portano con se' la lingua scelta.
    var link = document.querySelectorAll('a[href]');
    for (var j = 0; j < link.length; j++) {
      var a = link[j];
      if (a._hrefOriginale === undefined) a._hrefOriginale = a.getAttribute('href');
      if (/^\/(privacy|regole-chat|assistenza|elimina-account)-events\.html$/.test(a._hrefOriginale)) {
        a.setAttribute('href', corrente === 'it' ? a._hrefOriginale : a._hrefOriginale + '?lang=' + corrente);
      }
    }
  }

  function aggiornaSelettore() {
    for (var i = 0; i < botoni.length; i++) {
      var attivo = botoni[i].getAttribute('data-lingua') === corrente;
      botoni[i].setAttribute('aria-pressed', attivo ? 'true' : 'false');
      botoni[i].className = attivo ? 'lingua-bottone attivo' : 'lingua-bottone';
    }
  }

  function imposta(lingua, daScelta) {
    corrente = valida(lingua) || 'it';
    document.documentElement.setAttribute('lang', corrente);
    if (daScelta) {
      ricorda(corrente);
      try {
        var url = new URL(location.href);
        url.searchParams.set('lang', corrente);
        history.replaceState(null, '', url.pathname + url.search + url.hash);
      } catch (e) {}
    }
    if (opzioni.statico !== false) applicaStatico();
    aggiornaSelettore();
    if (typeof opzioni.dopo === 'function') opzioni.dopo(corrente);
  }

  function costruisciSelettore() {
    var stile = document.createElement('style');
    stile.textContent =
      '.lingue{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;max-width:720px;margin:0 auto;padding:16px 16px 0}' +
      '.lingua-bottone{font-family:inherit;font-size:16px;font-weight:600;min-height:44px;padding:8px 14px;border-radius:999px;' +
      'border:1.5px solid var(--lingua-colore,#6e1f3b);background:var(--lingua-sfondo,#fff);color:var(--lingua-colore,#6e1f3b);cursor:pointer;line-height:1.2}' +
      '.lingua-bottone.attivo{background:var(--lingua-colore,#6e1f3b);color:var(--lingua-sul-colore,#fff)}' +
      '.lingua-bottone:focus-visible{outline:3px solid var(--lingua-fuoco,#b8862e);outline-offset:2px}';
    document.head.appendChild(stile);

    var nav = document.createElement('nav');
    nav.className = 'lingue';
    nav.setAttribute('aria-label', 'Lingua / Language');
    LINGUE.forEach(function (voce) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lingua-bottone';
      b.setAttribute('data-lingua', voce[0]);
      b.setAttribute('lang', voce[0]);
      b.textContent = voce[1];
      b.addEventListener('click', function () { imposta(voce[0], true); });
      nav.appendChild(b);
      botoni.push(b);
    });
    document.body.insertBefore(nav, document.body.firstChild);
  }

  function inizia(opz) {
    opzioni = opz || {};
    costruisciSelettore();
    var scelta = daIndirizzo();
    if (scelta) ricorda(scelta);
    imposta(scelta || daMemoria() || daBrowser() || 'it', false);
  }

  window.GretaLingua = {
    LINGUE: LINGUE,
    inizia: inizia,
    imposta: function (l) { imposta(l, true); },
    t: t,
    lingua: function () { return corrente; }
  };
})();
