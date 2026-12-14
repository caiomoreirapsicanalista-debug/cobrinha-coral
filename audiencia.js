// Studio Lobo Branco • Um mesmo fluxo nas duas edições, sem coleta antes do aceite.
(() => {
  'use strict';
  if (window.SLBPrivacidade) return;
  const tag = document.currentScript;
  const id = 'G-F75RD3NCYX';
  const disabled = 'ga-disable-' + id;
  const independent = tag.dataset.edicao === 'independente';
  const scope = independent ? 'independente' : 'portal';
  const key = 'slb:estatisticas:v1:' + scope;
  const pendingKey = key + ':proximo-clique';
  const day = 86400000;
  const game = !!document.querySelector('#game-window');
  const documentary = !!document.querySelector('main section[data-chap]');
  const localTest = location.protocol === 'http:' && window.isSecureContext;
  const allowed = independent
    ? location.hostname === 'caiomoreirapsicanalista-debug.github.io' && location.pathname.startsWith('/cobrinha-coral/')
    : ['studiolobobranco.com.br', 'www.studiolobobranco.com.br'].includes(location.hostname);
  // Cópias locais exercitam os eventos sem carregar a biblioteca externa.
  const production = allowed && location.protocol === 'https:';
  window[disabled] = true;
  let state = null, expires = 0, active = false, loaded = false, timer;
  let current = '', previous = '', scrolled = false;
  const chapters = new Set();
  const edition = document.getElementById('edicao');
  const articles = new Map();
  if (edition) {
    try {
      for (const item of JSON.parse(edition.textContent).articles)
        articles.set(String(item.id), '/' + item.page);
    } catch { /* Uma página sem dados editoriais continua acessível. */ }
  }

  // Só rotas do portal. Descartar consultas, termos de busca e fragmentos livres.
  function pathFor(url) {
    const path = url.pathname.replace(/\/index\.html$/, '/');
    if (edition && url.hash) {
      const [route, arg] = url.hash.substring(1).split('/');
      if (route === 'materia' && articles.has(arg)) return articles.get(arg);
      if (route === 'inicio') return '/';
      if (['radar', 'noticias', 'autor', 'salvos', 'editoria'].includes(route))
        return '/' + route + '/';
    }
    return /^\/[a-z0-9/_.-]*$/i.test(path) ? path : '/';
  }
  function origin(raw) {
    try {
      const u = new URL(raw);
      return /^https?:$/.test(u.protocol) ? u.origin + '/' : '';
    } catch { return ''; }
  }
  function context() {
    return {
      page_location: location.origin + current,
      page_title: document.title,
      page_referrer: previous || origin(document.referrer),
      edicao_site: scope
    };
  }
  function send() { window.dataLayer.push(arguments); }
  function event(name, params = {}) {
    if (!active || state !== 'aceito' || Date.now() >= expires) return;
    send('event', name, { ...context(), ...params, send_to: id });
  }
  function onChapter() {
    if (!active || !documentary) return;
    const chapter = document.documentElement.dataset.part;
    if (!/^[1-9]\d?$/.test(chapter) || chapters.has(chapter)) return;
    chapters.add(chapter);
    event('capitulo_visto', { capitulo: 'cap_' + chapter });
  }
  function onScroll() {
    if (!active || game || scrolled || pathFor(location) !== current) return;
    const height = document.documentElement.scrollHeight;
    if (height > innerHeight && Math.max(0, scrollY) + innerHeight >= 0.90 * height) {
      scrolled = true;
      event('scroll', { percent_scrolled: 90 });
    }
  }
  function visit() {
    if (!active) return;
    const path = pathFor(location);
    if (path === current) return;
    if (current) previous = location.origin + current;
    current = path;
    scrolled = false;
    send('set', context());
    event('page_view');
    onChapter();
  }
  // A tag agrupa eventos e uma saída rápida pode descartar o último clique.
  // Só para navegação interna na mesma aba, concluir na página de destino.
  function finishNavigation() {
    if (independent) return;
    let click;
    try {
      const raw = sessionStorage.getItem(pendingKey);
      if (!raw) return;
      sessionStorage.removeItem(pendingKey);
      click = JSON.parse(raw);
    } catch { return; }
    if (click?.validade !== expires || click.destino !== current ||
        !(Date.now() >= click.quando && Date.now() - click.quando < 30000) ||
        !/^\/[a-z0-9/_.-]*$/i.test(click.origem_pagina) || !/^[a-z_]{1,24}$/.test(click.posicao)) return;
    event('clique_interno', {
      origem_pagina: click.origem_pagina, destino: current, posicao: click.posicao
    });
  }
  function onClick(e) {
    if (!active || e.button !== 0 || Date.now() >= expires || e.defaultPrevented) return;
    const a = e.target.closest?.('a[href]');
    if (!a || a.closest('#slb-painel') || !/^https?:$/.test(a.protocol)) return;
    const pos = a.closest('.matches') ? 'busca' : a.closest('.hero') ? 'manchete'
      : a.closest('.studio-game') ? 'chamada_jogo' : a.closest('#top,.mobnav') ? 'menu'
      : a.closest('#footer') ? 'rodape' : a.closest('.storycard') ? (document.querySelector('.story') ? 'relacionadas' : 'lista')
      : a.closest('.doc-card') ? 'documentarios' : a.closest('.back-portal') ? 'voltar' : 'conteudo';
    const base = { origem_pagina: current, posicao: pos };
    if (a.origin !== location.origin) {
      event('click', { ...base, link_domain: a.hostname, outbound: true });
      return;
    }
    if (documentary && a.hash && a.pathname === location.pathname) return;
    const destino = pathFor(a);
    if (!independent && a.pathname !== location.pathname &&
        (!a.target || a.target === '_self') && !a.hasAttribute('download') &&
        !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey &&
        (destino.endsWith('/') || destino.endsWith('.html'))) {
      try {
        sessionStorage.setItem(pendingKey, JSON.stringify({
          ...base, destino, quando: Date.now(), validade: expires
        }));
        return;
      } catch { /* Sem armazenamento disponível, usar o envio normal. */ }
    }
    event('clique_interno', { ...base, destino });
  }
  function start() {
    if (active || (!production && !localTest)) return;
    active = true;
    window[disabled] = false;
    window.dataLayer = window.dataLayer || [];
    const settings = {
      send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_prefix: 'slb', cookie_domain: 'none', cookie_path: independent ? '/cobrinha-coral/' : '/',
      cookie_expires: 90 * 86400, cookie_update: false, cookie_flags: 'SameSite=Lax;Secure',
      page_location: location.origin + pathFor(location), page_referrer: origin(document.referrer)
    };
    if (!loaded) {
      loaded = true;
      // A tag do fluxo pode iniciar na mensagem 'js'. Evitar um primeiro envio
      // automático com a URL bruta antes de o comando 'config' ser processado.
      send('consent', 'default', {
        ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
        analytics_storage: 'granted'
      });
      send('set', settings);
      send('js', new Date());
    }
    send('config', id, settings);
    visit();
    finishNavigation();
    if (!production || document.getElementById('slb-ga4')) return;
    const script = document.createElement('script');
    script.id = 'slb-ga4';
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }
  function stop() {
    window[disabled] = true;
    active = false;
    current = previous = '';
    try { sessionStorage.removeItem(pendingKey); } catch { /* Armazenamento indisponível. */ }
    // Não emitir pings de recusa. Apagar apenas os cookies desta integração.
    try {
      for (const pair of document.cookie.split(';')) {
        const name = pair.trim().split('=')[0];
        if (!/^slb_ga(?:_[A-Za-z0-9]+)?$/.test(name)) continue;
        const path = independent ? '/cobrinha-coral/' : '/';
        document.cookie = name + '=; Max-Age=0; Path=' + path + '; SameSite=Lax; Secure';
      }
    } catch { /* Navegador com cookies desabilitados. */ }
  }
  function apply(choice, until) {
    clearTimeout(timer);
    expires = until;
    state = choice;
    if (state === 'aceito') start();
    else stop();
    if (expires) timer = setTimeout(verify, Math.min(expires - Date.now() + 1, day));
    document.dispatchEvent(new CustomEvent('slb:consentimento'));
  }
  function verify() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* Sem persistência. */ }
    if (saved && ['aceito','recusado'].includes(saved.choice) && Number.isFinite(saved.until) && saved.until > Date.now())
      apply(saved.choice, saved.until);
    else apply(null, 0);
  }
  window.SLBPrivacidade = Object.freeze({
    estado: () => state,
    escolher(choice) {
      if (choice !== 'aceito' && choice !== 'recusado') return;
      const until = Date.now() + 180 * day;
      try { localStorage.setItem(key, JSON.stringify({ choice, until })); } catch { /* Só nesta página. */ }
      apply(choice, until);
    }
  });
  window.addEventListener('storage', e => { if (!e.key || e.key === key) verify(); });
  window.addEventListener('pageshow', e => { if (e.persisted) verify(); });
  window.addEventListener('hashchange', visit);
  window.addEventListener('popstate', () => setTimeout(visit, 0));
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('click', onClick, true);
  document.addEventListener('slb:partida', () => { if (game) event('game_start'); });
  if (documentary) new MutationObserver(onChapter).observe(document.documentElement,
    {attributes: true, attributeFilter: ['data-part']});
  verify();
})();
