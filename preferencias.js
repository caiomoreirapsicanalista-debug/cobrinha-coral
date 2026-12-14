// Interface comum às edições do Studio Lobo Branco. A medição e a escolha
// persistida pertencem exclusivamente ao controlador SLBPrivacidade.
(() => {
  'use strict';
  const api = window.SLBPrivacidade;
  if (!api || document.getElementById('slb-aviso')) return;

  const body = document.body;
  const game = document.querySelector('#desktop');
  const opening = document.querySelector('#abertura .openingText');
  const article = document.getElementById('conteudo');
  if (game) body.classList.add('slb-jogo');
  if (opening) body.classList.add('slb-especial');

  function element(tag, id, text) {
    const el = document.createElement(tag);
    if (id) el.id = 'slb-' + id;
    if (text) el.textContent = text;
    return el;
  }
  function button(id, label, action) {
    const el = element('button', id, label);
    el.type = 'button';
    el.addEventListener('click', action);
    return el;
  }
  function settings(id) {
    const el = button(id, 'Privacidade', openPolicy);
    el.setAttribute('aria-haspopup', 'dialog');
    return el;
  }
  function decisions(inPanel) {
    const group = element('div');
    group.className = 'slb-escolhas';
    group.append(
      button(inPanel ? 'confirmar' : 'aceitar', 'Aceitar', () => choose('aceito')),
      button(inPanel ? 'retirar' : 'recusar', 'Recusar', () => choose('recusado'))
    );
    return group;
  }

  // O aviso participa do fluxo de leitura. Não cobre o jogo nem captura o foco.
  const notice = element('div', 'aviso');
  notice.setAttribute('role', 'region');
  notice.setAttribute('aria-label', 'Cookies de medição');
  const question = element('p', null, 'Podemos usar cookies do Google Analytics para medir visitas e partidas?');
  const details = settings('privacidade');
  const revisit = settings('rever');
  const row = element('div');
  row.append(question, details, decisions(false));
  notice.append(row);

  if (game) {
    game.before(notice);
    const tray = game.querySelector('.taskbar .tray');
    // No celular, o cadeado ocupa a largura dos demais ícones da barra.
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M7 10V7a5 5 0 0 1 10 0v3M4.5 10h15v11h-15zM12 14v3');
    icon.append(path);
    revisit.replaceChildren(icon, element('span', null, 'Privacidade'));
    revisit.setAttribute('aria-label', 'Privacidade');
    revisit.title = 'Privacidade';
    tray.before(revisit);
  } else if (opening) {
    // O índice do especial acompanha somente as seções dos capítulos.
    opening.append(notice);
    document.querySelector('#abertura .by').append(revisit);
  } else {
    // O portal substitui o conteúdo de main e footer a cada navegação.
    article.before(notice);
    document.getElementById('footer').after(revisit);
  }

  const panel = element('dialog', 'painel');
  const heading = element('h2', 'titulo', 'Privacidade');
  const status = element('p', 'estado');
  const close = button('fechar', 'Fechar', () => panel.close());
  const top = element('div');
  top.className = 'slb-topo';
  top.append(heading, close);
  const policy = element('a', null, 'Política de Privacidade do Google');
  policy.href = 'https://policies.google.com/privacy?hl=pt-BR';
  policy.target = '_blank';
  policy.rel = 'noopener noreferrer';
  policy.setAttribute('aria-label', policy.textContent + ' (abre em nova aba)');
  const actions = decisions(true);
  const [accept, decline] = actions.children;
  panel.setAttribute('aria-labelledby', heading.id);
  panel.setAttribute('aria-describedby', status.id);
  panel.append(top, status,
    element('h3', null, 'O que medimos'),
    element('p', null, 'Com sua autorização, o Studio Lobo Branco usa o Google Analytics 4 para saber quais páginas você visita, quais links abre e quantas partidas inicia. Os anúncios estão desativados.'),
    element('p', null, 'O Google recebe esses eventos, a origem da visita, informações do dispositivo e identificadores do navegador. Os cookies de medição duram até 90 dias. Usamos os relatórios para melhorar a leitura e o jogo.'),
    element('h3', null, 'Sua escolha'),
    element('p', null, 'Você pode recusar e continuar lendo e jogando normalmente. Se o navegador permitir, sua escolha fica salva por 180 dias e vale apenas para este domínio.'),
    element('p', null, 'Para mudar de ideia ou retirar o consentimento, ' +
      (game ? 'use o cadeado na barra de tarefas.' : opening ? 'abra Privacidade ao lado do nome do autor na abertura.' : 'abra Privacidade no rodapé.')),
    policy, actions
  );
  // Evita que atalhos da galeria ou do jogo atuem sob o diálogo nativo.
  panel.addEventListener('keydown', event => event.stopPropagation());
  panel.addEventListener('close', () => {
    if (!panel.open) panel.remove();
  });

  function openPolicy() {
    if (game) window.CoralGame?.pause?.();
    body.append(panel);
    panel.showModal();
  }
  function choose(value) {
    api.escolher(value);
  }
  function update() {
    const state = api.estado();
    const decided = state === 'aceito' || state === 'recusado';
    const hadNoticeFocus = notice.contains(document.activeElement) ||
      (panel.open && !notice.hidden);
    if (panel.open) panel.close();
    notice.hidden = decided;
    revisit.hidden = !decided;
    body.classList.toggle('slb-pendente', !decided);
    accept.hidden = state === 'aceito';
    decline.hidden = state === 'recusado';
    decline.textContent = state === 'aceito' ? 'Retirar consentimento' : 'Recusar';
    status.textContent = state === 'aceito' ? 'Você aceitou os cookies de medição.' :
      state === 'recusado' ? 'Você recusou os cookies de medição.' : 'A medição está desligada até você aceitar.';
    if (hadNoticeFocus && decided) {
      const next = game?.querySelector('#action') || opening?.querySelector('.enter') || article;
      next?.focus({ preventScroll: true });
    }
  }

  document.addEventListener('slb:consentimento', update);
  window.addEventListener('pageshow', event => { if (event.persisted) update(); });
  update();
})();
