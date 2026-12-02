/* Bandeau de la campagne en cours (Promo.astro) : lit /api/campagne puis remplit le bandeau et le ruban de l'accueil.
   Fichier séparé : la CSP du site (script-src 'self', db/securite.mjs) interdit tout script inline. Chargé en defer,
   le DOM est déjà là ; le compteur se recale aussi sur DOMContentLoaded si le script arrive avant. */
(()=>{
  const p=document.querySelector('.promo');if(!p)return;
  const lang=p.dataset.lang,force=new URLSearchParams(location.search).has('promo');
  const ruban=()=>document.querySelector('.hero__ruban');
  // --promo-h : hauteur du bandeau collant, l'en-tête se cale dessous (sticky lui aussi) ; 0 quand il est caché ou défile (téléphone)
  const haut=()=>document.documentElement.style.setProperty('--promo-h',(!p.hidden&&getComputedStyle(p).position==='sticky'?p.offsetHeight:0)+'px');
  const show=v=>{p.hidden=!v;const r=ruban();if(r)r.hidden=!v||!r.querySelector('.ruban__txt').textContent;haut();};
  addEventListener('resize',haut);
  const D=p.querySelector('[data-d]'),H=p.querySelector('[data-h]'),M=p.querySelector('[data-m]');
  fetch('/api/campagne'+(force?'?apercu':''),{credentials:'omit'}).then(r=>r.ok&&r.status!==204?r.json():null).then(c=>{
    if(!c)return;
    const key='promo-fermee:'+c.slug;
    try{if(!force&&sessionStorage.getItem(key)==='1')return;}catch{}
    const t=c.title[lang]||c.title.fr,o=c.offer[lang]||c.offer.fr||'';
    p.querySelector('.promo__title').textContent=t;p.querySelector('.promo__offer').textContent=o;p.setAttribute('aria-label',o?t+'. '+o:t);
    const rt=document.querySelector('.hero__ruban .ruban__txt');if(rt)rt.textContent=c.ribbon[lang]||c.ribbon.fr||'';
    // Le bouton mène droit au soin offert (étape 2 de la réservation, ?soin=slug), s'il y en a un
    const btn=p.querySelector('.promo__btn');if(btn&&c.gift){const u=new URL(btn.getAttribute('href'),location.origin);u.searchParams.set('soin',c.gift);btn.href=u.pathname+u.search;}
    const start=Date.parse(c.start),end=Date.parse(c.end);
    const tick=()=>{
      const now=Date.now();
      if(!force&&(now<start||now>end)){show(false);return;}
      const ms=Math.max(0,end-now);
      D.textContent=String(Math.floor(ms/864e5));H.textContent=String(Math.floor(ms%864e5/36e5));M.textContent=String(Math.floor(ms%36e5/6e4));show(true);
    };
    tick();document.addEventListener('DOMContentLoaded',tick);setInterval(tick,3e4);
    p.querySelector('.promo__close').addEventListener('click',()=>{show(false);try{sessionStorage.setItem(key,'1')}catch{}});
  }).catch(()=>{});
})();
