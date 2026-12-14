// Section « Avis des clientes » de l'Accueil : avis Google lus sur /api/avis, écrits en texte seul (jamais de HTML venu de l'extérieur).
// Aucune réponse, erreur ou 204 : la section reste cachée.
(function () {
  var sec = document.querySelector('[data-avis]');
  if (!sec || !window.fetch) return;
  var loc = sec.getAttribute('data-locale') || document.documentElement.lang;
  var fill = function (tpl, k, v) { return (sec.getAttribute(tpl) || '').replace('{' + k + '}', v); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // Note Google seule (avis pas encore branchés) : « 4,6 ★ sur Google · 42 avis », note en gras, étoile décorative
  var showNote = function (n) {
    var box = document.querySelector('[data-note-google]');
    if (!box || typeof n.rating !== 'number' || typeof n.count !== 'number') return;
    var num = new Intl.NumberFormat(loc, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    var score = box.querySelector('[data-note-score]');
    (box.getAttribute('data-badge') || '{avg} ★ · {n}').split(/(\{avg\}|\{n\}|★)/).forEach(function (part) {
      if (part === '{avg}') score.appendChild(el('b', null, num.format(n.rating)));
      else if (part === '{n}') score.appendChild(document.createTextNode(String(n.count)));
      else if (part === '★') score.appendChild(el('span', 'note-google__star', '★')).setAttribute('aria-hidden', 'true');
      else if (part) score.appendChild(document.createTextNode(part));
    });
    if (/^https:\/\//.test(n.url || '')) box.querySelector('[data-note-link]').href = n.url;
    box.hidden = false;
  };
  fetch('/api/avis', { headers: { Accept: 'application/json' } })
    .then(function (r) { return r.status === 200 ? r.json() : null; })
    .then(function (d) {
      if (d && d.note) return showNote(d.note);
      if (!d || !d.reviews || !d.reviews.length) return;
      var num = new Intl.NumberFormat(loc, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
      var month = new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric' });
      var score = sec.querySelector('[data-avis-score]');
      // « 4,9 sur 5 · 37 avis Google » : la note en gras, le reste du gabarit de la langue autour
      var parts = (sec.getAttribute('data-rating') || '{avg}').split('{avg}');
      if (d.average) {
        score.appendChild(document.createTextNode(parts[0]));
        score.appendChild(el('b', null, num.format(d.average)));
        score.appendChild(document.createTextNode((parts[1] || '') + ' · '));
      }
      score.appendChild(document.createTextNode(fill('data-count', 'n', d.total)));
      var list = sec.querySelector('[data-avis-list]');
      d.reviews.forEach(function (r) {
        var li = el('li', 'avis__item');
        var stars = el('p', 'avis__stars', '★★★★★'.slice(0, r.rating) + '☆☆☆☆☆'.slice(0, 5 - r.rating));
        stars.setAttribute('role', 'img');
        stars.setAttribute('aria-label', fill('data-stars', 'n', r.rating));
        li.appendChild(stars);
        var txt = li.appendChild(el('p', 'avis__text', r.text));
        if (r.more && /^https:\/\//.test(d.more || '')) {
          var a = el('a', 'avis__more', sec.getAttribute('data-more'));
          a.href = d.more; a.target = '_blank'; a.rel = 'noopener';
          txt.appendChild(document.createTextNode(' ')); txt.appendChild(a);
        }
        var who = el('p', 'avis__who');
        who.appendChild(el('span', 'avis__initial', (r.author.trim()[0] || 'G').toUpperCase())).setAttribute('aria-hidden', 'true');
        var name = el('span');
        name.appendChild(el('b', null, r.author));
        name.appendChild(document.createTextNode(' · ' + month.format(new Date(r.date))));
        who.appendChild(name);
        li.appendChild(who);
        list.appendChild(li);
      });
      sec.hidden = false;
      rail(list);
    })
    .catch(function () {});

  // Flèches du carrousel : une carte par clic ; désactivées au début et à la fin de la liste
  function rail(list) {
    var prev = sec.querySelector('[data-avis-prev]');
    var next = sec.querySelector('[data-avis-next]');
    if (!prev || !next) return;
    var step = function () { var c = list.firstElementChild; return c ? c.getBoundingClientRect().width + 20 : list.clientWidth; };
    var sync = function () {
      prev.disabled = list.scrollLeft <= 2;
      next.disabled = list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
    };
    prev.addEventListener('click', function () { list.scrollBy({ left: -step() }); });
    next.addEventListener('click', function () { list.scrollBy({ left: step() }); });
    list.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    sync();
  }
})();
