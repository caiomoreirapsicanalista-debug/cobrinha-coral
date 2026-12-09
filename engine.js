(function (root, makeEngine) {
  if (typeof module === 'object' && module.exports) {
    module.exports = makeEngine();
  } else {
    root.CoralEngine = makeEngine();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const width = 24;
  const height = 14;
  const startingLength = 7;
  const moves = {
    up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]
  };
  const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };

  function index(point) {
    return point.y * width + point.x;
  }

  function step(point, direction) {
    const [dx, dy] = moves[direction];
    return { x: (point.x + dx + width) % width, y: (point.y + dy + height) % height };
  }

  // Try the middle of the board first. Reserve the next two squares for departure.
  function startingBody(walls) {
    const candidates = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) candidates.push({ x, y });
    }
    const distance = (p) => Math.abs(p.x - 9) + Math.abs(p.y - 7);
    candidates.sort((a, b) => distance(a) - distance(b));

    // Prefer a straight snake. On a tighter map, allow its tail to follow a bend.
    for (const tailSteps of [['left'], ['left', 'up', 'down', 'right']]) {
      for (const head of candidates) {
        const front = step(head, 'right');
        const second = step(front, 'right');
        if ([head, front, second].some((p) => walls.has(index(p)))) continue;
        const occupied = new Set([index(head), index(front), index(second)]);
        const body = [head];

        function extendTail() {
          if (body.length === startingLength) return true;
          const end = body[body.length - 1];
          for (const direction of tailSteps) {
            const next = step(end, direction);
            const position = index(next);
            if (walls.has(position) || occupied.has(position)) continue;
            body.push(next);
            occupied.add(position);
            if (extendTail()) return true;
            occupied.delete(position);
            body.pop();
          }
          return false;
        }

        if (extendTail()) return body;
      }
    }
    throw new RangeError('O mapa precisa de espaço para a cobra e sua saída à direita.');
  }

  const openWalls = new Set();
  const openBody = startingBody(openWalls);
  let mazeWalls = new Set();
  let mazeBody = openBody;

  function setMaze(rows) {
    if (!Array.isArray(rows) || rows.length !== height || rows.some((row) => typeof row !== 'string' || row.length !== width)) {
      throw new RangeError('O labirinto deve ter 14 linhas de 24 caracteres.');
    }
    const walls = new Set();
    rows.forEach((row, y) => {
      for (let x = 0; x < width; x++) {
        if (row[x] === '#') walls.add(y * width + x);
      }
    });
    const body = startingBody(walls);
    mazeWalls = walls;
    mazeBody = body;
  }

  function placeFood(state, random) {
    const occupied = new Set(state.body.map(index));
    const free = [];
    for (let cell = 0; cell < width * height; cell++) {
      if (!occupied.has(cell) && !state.walls.has(cell)) free.push(cell);
    }
    if (!free.length) return null;
    const cell = free[Math.floor(random() * free.length)];
    return { x: cell % width, y: Math.floor(cell / width) };
  }

  function createGame(mode, random = Math.random) {
    const maze = mode === 'maze';
    const state = {
      body: (maze ? mazeBody : openBody).map((p) => ({ x: p.x, y: p.y })),
      direction: 'right', food: null, status: 'playing', score: 0,
      walls: new Set(maze ? mazeWalls : openWalls), turned: false
    };
    state.food = placeFood(state, random);
    return state;
  }

  function turn(state, direction) {
    if (state.status !== 'playing' || state.turned || !Object.hasOwn(moves, direction)) return state;
    if (direction !== state.direction && direction !== opposite[state.direction]) {
      state.direction = direction;
      state.turned = true;
    }
    return state;
  }

  function tick(state, random = Math.random) {
    if (state.status !== 'playing') return state;
    const head = step(state.body[0], state.direction);
    const next = index(head);
    const eating = state.food !== null && index(state.food) === next;
    const solidLength = eating ? state.body.length : state.body.length - 1;
    state.turned = false;
    if (state.walls.has(next) || state.body.some((p, i) => i < solidLength && index(p) === next)) {
      state.status = 'lost';
      return state;
    }
    state.body.unshift(head);
    if (eating) {
      state.score++;
      state.food = placeFood(state, random);
      if (!state.food) state.status = 'won';
    } else {
      state.body.pop();
    }
    return state;
  }

  return { createGame, turn, tick, setMaze };
}));
