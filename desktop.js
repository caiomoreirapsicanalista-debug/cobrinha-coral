(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const desktop = byId('desktop');
  const gameWindow = byId('game-window');
  const taskGame = byId('task-game');
  const startButton = byId('start');
  const startMenu = byId('start-menu');
  const dialog = byId('desk-dialog');
  const dialogContent = byId('dialog-content');
  const clock = byId('desktop-clock');
  const titlebar = gameWindow.querySelector('.titlebar');
  const maximizeButton = titlebar.querySelector('[data-desk-action="maximize"]');
  let dialogOpener = null;
  let offset = { x: 0, y: 0 };
  let drag = null;

  const focus = (element) => element?.focus({ preventScroll: true });
  const pauseGame = () => window.CoralGame?.pause();

  function closeStart() {
    startMenu.hidden = true;
    startButton.setAttribute('aria-expanded', 'false');
  }

  function toggleStart() {
    if (!startMenu.hidden) {
      closeStart();
      focus(startButton);
      return;
    }
    pauseGame();
    startMenu.hidden = false;
    startButton.setAttribute('aria-expanded', 'true');
    focus(startMenu.querySelector('button'));
  }

  function restoreGame() {
    closeStart();
    gameWindow.hidden = false;
    taskGame.hidden = false;
    taskGame.disabled = false;
    taskGame.setAttribute('aria-pressed', 'true');
    focus(byId('board'));
  }

  function hideGame(closed) {
    pauseGame();
    gameWindow.hidden = true;
    taskGame.hidden = closed;
    taskGame.disabled = closed;
    taskGame.setAttribute('aria-pressed', 'false');
    focus(closed ? startButton : taskGame);
  }

  function toggleMaximize(button) {
    const maximized = desktop.classList.toggle('maximized');
    button.setAttribute('aria-pressed', String(maximized));
    const label = maximized ? 'Restaurar tamanho' : 'Maximizar';
    button.setAttribute('aria-label', label);
    button.title = label;
    focus(byId('board'));
  }

  function addParagraph(text) {
    const p = document.createElement('p');
    p.textContent = text;
    dialogContent.append(p);
  }

  function positionWindow(x, y) {
    offset = { x, y };
    gameWindow.style.setProperty('--window-x', x + 'px');
    gameWindow.style.setProperty('--window-y', y + 'px');
  }

  titlebar.addEventListener('dblclick', (event) => {
    if (!event.target.closest('button')) toggleMaximize(maximizeButton);
  });
  titlebar.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.pointerType === 'touch' || event.target.closest('button') || desktop.classList.contains('maximized')) return;
    const box = gameWindow.getBoundingClientRect();
    const area = gameWindow.parentElement.getBoundingClientRect();
    if (area.width <= box.width + 14 || area.height <= box.height + 14) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: offset, box, area };
    titlebar.setPointerCapture(event.pointerId);
  });
  titlebar.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const { start, box, area } = drag;
    const dx = Math.max(area.left + 5 - box.left, Math.min(area.right - 5 - box.right, event.clientX - drag.x));
    const dy = Math.max(area.top + 5 - box.top, Math.min(area.bottom - 5 - box.bottom, event.clientY - drag.y));
    positionWindow(start.x + dx, start.y + dy);
  });
  titlebar.addEventListener('lostpointercapture', () => { drag = null; });
  window.addEventListener('resize', () => { drag = null; positionWindow(0, 0); });

  function showDialog(kind, trigger) {
    pauseGame();
    dialogOpener = startMenu.contains(trigger) ? startButton : trigger;
    closeStart();
    const titles = { help: 'Como jogar', scores: 'Recordes', computer: 'Meu computador' };
    byId('dialog-title').textContent = titles[kind];
    dialogContent.replaceChildren();

    if (kind === 'help') {
      addParagraph('Use as setas para virar. No celular, deslize o dedo sobre o tabuleiro.');
      addParagraph('Cada leão vale um ponto e faz a cobra crescer. Você pode atravessar as bordas pelas passagens livres. Desvie das paredes e do corpo da cobra.');
      addParagraph('Enter inicia a partida. Espaço pausa ou continua.');
    } else if (kind === 'scores') {
      const records = window.CoralGame.records();
      const list = document.createElement('dl');
      for (const [key, name] of [['open', 'Campo aberto'], ['maze', 'Labirinto']]) {
        const term = document.createElement('dt');
        const value = document.createElement('dd');
        term.textContent = name;
        value.textContent = String(records[key]).padStart(3, '0');
        list.append(term, value);
      }
      dialogContent.append(list);
    } else {
      addParagraph('Pasta Jogos');
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'file-entry raised';
      open.dataset.deskAction = 'game';
      const icon = document.createElement('img');
      icon.src = 'assets/coral-app.png';
      icon.alt = '';
      open.append(icon, 'Cobrinha Coral.exe');
      dialogContent.append(open);
    }
    if (!dialog.open) dialog.showModal();
  }

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    const target = dialogOpener;
    dialogOpener = null;
    if (target?.isConnected && !target.closest('[hidden]')) focus(target);
  });

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('button, [data-desk-action]');
    if (trigger === startButton) {
      toggleStart();
      return;
    }
    if (!startMenu.contains(event.target)) closeStart();
    if (!trigger || trigger.disabled) return;

    if (trigger === taskGame) {
      if (gameWindow.hidden) restoreGame();
      else hideGame(false);
      return;
    }
    switch (trigger.dataset.deskAction) {
      case 'game':
        if (dialog.open) {
          dialogOpener = byId('board');
          dialog.close();
        }
        restoreGame();
        break;
      case 'minimize': hideGame(false); break;
      case 'close': hideGame(true); break;
      case 'maximize': toggleMaximize(trigger); break;
      case 'help':
      case 'scores':
      case 'computer': showDialog(trigger.dataset.deskAction, trigger); break;
      case 'dismiss': dialog.close(); break;
    }
  });

  document.addEventListener('keydown', (event) => {
    if (startMenu.hidden || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeStart();
      focus(startButton);
      return;
    }
    if (!startMenu.contains(event.target)) return;
    const items = [...startMenu.querySelectorAll('button:not(:disabled)')];
    const current = items.indexOf(document.activeElement);
    let next;
    switch (event.key) {
      case 'ArrowDown': next = (current + 1) % items.length; break;
      case 'ArrowUp': next = (current + items.length - 1) % items.length; break;
      case 'Home': next = 0; break;
      case 'End': next = items.length - 1; break;
      default: return;
    }
    event.preventDefault();
    focus(items[next]);
  });

  document.addEventListener('focusin', (event) => {
    if (!startMenu.hidden && event.target !== startButton && !startMenu.contains(event.target)) closeStart();
  });

  function updateClock() {
    const now = new Date();
    clock.textContent = [now.getHours(), now.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
    setTimeout(updateClock, 60000 - now.getSeconds() * 1000 - now.getMilliseconds());
  }
  taskGame.setAttribute('aria-pressed', String(!gameWindow.hidden));
  updateClock();
})();
