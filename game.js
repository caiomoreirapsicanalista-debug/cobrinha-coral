(() => {
  'use strict';
  const engine = window.CoralEngine;
  const maze = [
    '##########....##########', '#......................#',
    '#...............#......#', '#...####........#......#',
    '#......#...##...####...#', '.......#................',
    '........................', '........................',
    '#..................#...#', '#...#####..#.......#...#',
    '#...#..........#####...#', '#...#..................#',
    '#......................#', '##########....##########'
  ];
  engine.setMaze(maze);

  const $ = (id) => document.getElementById(id);
  const board = $('board');
  const ctx = board.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const C = 20, W = 24, H = 14;
  const names = {open:'Campo aberto', maze:'Labirinto'};
  const directions = {ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'};
  const colors = {dark:'#222820', red:'#b32732', ivory:'#f6eee0', wall:'#526044'};
  const bands = [colors.dark, colors.red, colors.red, colors.ivory, colors.dark, colors.ivory, colors.red];
  let mode = 'open', phase = 'menu', game = null, timer = null, audio = null;
  function read(key, fallback) { try { return localStorage.getItem('coral.v1.'+key) ?? fallback; } catch { return fallback; } }
  function save(key,value) { try { localStorage.setItem('coral.v1.'+key,String(value)); } catch {} }
  const best = {open:Number(read('open',0))||0, maze:Number(read('maze',0))||0};
  let sound = read('sound','off') === 'on';
  const pad = (n) => String(n).padStart(3,'0');

  function beep(hz, duration) {
    if (!sound) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(()=>{});
      const tone = audio.createOscillator(), amp = audio.createGain();
      const now = audio.currentTime;
      tone.type = 'square'; tone.frequency.value = hz;
      amp.gain.setValueAtTime(.035,now); amp.gain.exponentialRampToValueAtTime(.001,now+duration);
      tone.connect(amp); amp.connect(audio.destination); tone.start(now); tone.stop(now+duration);
    } catch {}
  }

  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
  function grid() {
    rect(0,0,board.width,board.height,'#c6d2a2');
    ctx.fillStyle='#acba90';
    for(let y=10;y<board.height;y+=C) for(let x=10;x<board.width;x+=C) ctx.fillRect(x,y,1,1);
    for(const i of game.walls) {
      const x=(i%W)*C, y=Math.floor(i/W)*C;
      rect(x,y,C,C,colors.wall); rect(x+2,y+2,C-4,2,'#748267');rect(x+2,y+4,2,2,'#748267');
    }
  }

  function delta(a,b){
    let x=b.x-a.x, y=b.y-a.y;
    if(Math.abs(x)>1) x=-Math.sign(x);
    if(Math.abs(y)>1) y=-Math.sign(y);
    return [x,y];
  }
  function connector(x,y,d,width,length,color) {
    const half=width/2;
    if(d[0]) rect(x+(d[0]<0?-length:0),y-half,length,width,color);
    if(d[1]) rect(x-half,y+(d[1]<0?-length:0),width,length,color);
  }
  function sprite(cx,cy,dir,rows,palette,scale=2){
    const w=rows[0].length,h=rows.length;
    ctx.save();ctx.translate(cx,cy);
    ctx.rotate(({right:0,down:1,left:2,up:3}[dir]??0)*Math.PI/2);
    rows.forEach((row,j)=>{for(let k=0;k<row.length;k++){const color=palette[row[k]];if(color)rect((k-w/2)*scale,(j-h/2)*scale,scale,scale,color);}});
    ctx.restore();
  }
  const head=[
    '..kkkkkk.....', '.kkrrrrrkk...', 'kkrrrrrrrrkk.',
    'krrrkwwkrrrkk', 'krrrkkkkrrrrk', 'krrrrrrrrrrrk',
    '.krrrrrrrkkkk', '..kkkkkkkk...'
  ];
  function snake() {
    const body=game.body;
    body.forEach((p,i)=>{
      const x=p.x*C+C/2,y=p.y*C+C/2;
      if(i===body.length-1){
        const front=delta(p,body[i-1]);
        for(let k=-8;k<10;k++){
          const half=Math.max(1,Math.min(8,Math.floor((k+11)/2)));
          if(front[0])rect(x+k*front[0],y-half,1,half*2,colors.dark);
          else rect(x-half,y+k*front[1],half*2,1,colors.dark);
        }
        return;
      }
      rect(x-8,y-6,16,12,colors.dark);rect(x-6,y-8,12,16,colors.dark);
      if(i>0) connector(x,y,delta(p,body[i-1]),16,10,colors.dark);
      if(i<body.length-1) connector(x,y,delta(p,body[i+1]),16,10,colors.dark);
    });
    for(let i=body.length-1;i>=1;i--){
      const p=body[i],x=p.x*C+10,y=p.y*C+10,color=bands[(i-1)%bands.length];
      const front=delta(p,body[i-1]);
      if(i===body.length-1){
        for(let k=-5;k<=8;k++){const half=Math.max(1,Math.floor((k+7)/2));if(front[0])rect(x+k*front[0],y-half,1,2*half,color);else rect(x-half,y+k*front[1],2*half,1,color);}
        continue;
      }
      connector(x,y,front,12,10,color);connector(x,y,delta(p,body[i+1]),12,10,color);
      rect(x-5,y-5,10,10,color);
    }
    const p=body[0],x=p.x*C+10,y=p.y*C+10;
    ctx.save();ctx.translate(x,y);ctx.rotate(({right:0,down:1,left:2,up:3}[game.direction])*Math.PI/2);
    rect(10,1,6,2,colors.red);rect(15,-1,3,2,colors.red);rect(15,3,3,2,colors.red);ctx.restore();
    sprite(x,y,game.direction,head,{k:colors.dark,r:colors.red,w:colors.ivory});
  }
  const lionFace = [
    '......kkkkkk......',
    '..kk.krrrrrrk.kk..',
    '.kggkkroooorkkggk.',
    '.kgorkooggookrogk.',
    '..kkrroggggorrkk..',
    '.kroggggggggggork.',
    'krrgkkggggggkkgrrk',
    '.krogkggggggkgork.',
    'krrggggllllggggrrk',
    'kroglllkkkklllgork',
    '.krrglllkklllgrrk.',
    'krrrogkllllkgorrrk',
    '.krroogkkkkgoorrk.',
    '..krroggggggorrk..',
    '..kkrroroororrkk..',
    '....kkrrrrrrkk....',
    '......kkrrkk......',
    '........kk........',
  ];
  const lionColors = { k: '#39251f', r: '#a33027', o: '#c25829', g: '#efa53f', l: '#ffe1a0' };
  function food(){
    if(!game.food)return;
    sprite(game.food.x*C+C/2,game.food.y*C+C/2,'right',lionFace,lionColors,1);
  }
  function mini(id,rows) {
    const c=$(id),g=c.getContext('2d');g.clearRect(0,0,48,30);g.fillStyle='#e4e6d9';g.fillRect(0,0,48,30);
    g.fillStyle='#5b6251';
    if(rows) rows.forEach((row,y)=>[...row].forEach((ch,x)=>{if(ch==='#')g.fillRect(x*2,1+y*2,2,2);}));
    else{for(let x=2;x<48;x+=6){g.fillRect(x,1,2,2);g.fillRect(x,27,2,2);}for(let y=4;y<28;y+=6){g.fillRect(0,y,2,2);g.fillRect(46,y,2,2);}}
    g.fillStyle='#a7232b';g.fillRect(16,15,13,2);g.fillRect(26,10,3,6);
  }
  function menuGame(){
    game=engine.createGame(mode);
    if(mode==='open') {
      const body=[];const line=(x,y)=>body.push({x,y});
      for(let x=4;x<=9;x++)line(x,9);
      for(let y=8;y>=5;y--)line(9,y);
      for(let x=10;x<=15;x++)line(x,5);
      for(let y=6;y<=7;y++)line(15,y);
      for(let x=16;x<=18;x++)line(x,7);
      game.body=body.reverse();game.food={x:20,y:5};
    } else game.food={x:16,y:7};
  }
  function paint(){grid();food();snake();}
  function ui(){
    const action={menu:['Jogar','Enter'],playing:['Pausar','Espaço'],paused:['Continuar','Espaço'],over:['Jogar de novo','Enter']};
    const status=$('game-status');
    if(status){
      const label={menu:'Pronto para jogar',playing:'Em jogo',paused:'Pausado',over:game.status==='won'?'Tabuleiro completo':'Fim de jogo'}[phase];
      if(status.textContent!==label)status.textContent=label;
    }
    $('action-label').textContent=action[phase][0];$('action-key').textContent=action[phase][1];
    $('modes').disabled=phase!=='menu';$('menu').hidden=phase==='menu';
    $('device-label').textContent=names[mode];$('score').textContent=pad(game.score);$('best').textContent=pad(best[mode]);
    $('overlay').hidden=phase!=='paused'&&phase!=='over';
    $('overlay-title').textContent=phase==='paused'?'Pausa':game.status==='won'?'Tabuleiro completo!':'Fim de jogo';
    $('overlay-text').textContent=phase==='paused'?'Espaço para continuar':game.score+' '+(game.score===1?'ponto':'pontos');
    $('sound').setAttribute('aria-pressed',String(sound));$('sound').setAttribute('aria-label',sound?'Desligar som':'Ativar som');
    $('sound-label').textContent=sound?'Som ligado':'Som desligado';paint();
  }
  function stop(){clearTimeout(timer);timer=null;}
  function schedule(){stop();timer=setTimeout(advance,210);}
  function advance(){
    if(phase!=='playing')return;
    const before=game.score;
    engine.tick(game);
    if(game.score>before){
      beep(640,.085);
      if(game.score>best[mode]){best[mode]=game.score;save(mode,best[mode]);}
    }
    if(game.status!=='playing'){phase='over';beep(game.status==='won'?830:145,.17);$('message').textContent=(game.status==='won'?'Tabuleiro completo. ':'Fim de jogo. ')+game.score+' pontos.';}
    ui();if(phase==='playing')schedule();
  }
  function setMode(value){
    if(phase!=='menu')return;
    mode=value;document.querySelector('input[value="'+mode+'"]').checked=true;menuGame();ui();
  }
  function start(){
    stop();game=engine.createGame(mode);phase='playing';$('message').textContent='Partida iniciada. '+names[mode]+'.';
    ui();board.focus({preventScroll:true});beep(420,.05);schedule();
    document.dispatchEvent(new CustomEvent('slb:partida'));
  }
  function pause(){
    if(phase!=='playing')return;
    stop();phase='paused';$('message').textContent='Partida pausada.';ui();
  }
  function action(){
    if(phase==='menu'||phase==='over'){start();return;}
    if(phase==='playing'){pause();return;}
    phase='playing';ui();board.focus({preventScroll:true});schedule();
  }
  function menu(){
    stop();phase='menu';setMode(mode);$('message').textContent='Escolha o tabuleiro.';
    document.querySelector('input:checked').focus({preventScroll:true});
  }
  $('modes').addEventListener('change',e=>setMode(e.target.value));
  $('action').addEventListener('click',action);$('menu').addEventListener('click',menu);
  $('sound').addEventListener('click',()=>{
    sound=!sound;save('sound',sound?'on':'off');ui();
    if(sound)beep(540,.06);
    if(phase!=='menu'&&!$('game-window')?.hidden)board.focus({preventScroll:true});
  });
  window.CoralGame = { pause, records: () => ({ ...best }) };
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
    const gameWindow=$('game-window');
    if(gameWindow){
      const startMenu=$('start-menu');
      if(gameWindow.hidden||$('desk-dialog')?.open||(startMenu&&!startMenu.hidden))return;
      if(e.target.closest?.('[data-desk-action], #task-game, #start'))return;
      if(e.target!==document.body&&e.target!==document.documentElement&&!gameWindow.contains(e.target))return;
    }
    const button=e.target.closest?.('button');
    if((e.key==='Enter'||e.code==='Space')&&button)return;
    if(e.key in directions){
      e.preventDefault();if(e.repeat)return;
      if(phase==='menu'){
        setMode(mode==='open'?'maze':'open');
        if(e.target.matches('input[name=mode]'))document.querySelector('input:checked').focus({preventScroll:true});
      }
      else if(phase==='playing')engine.turn(game,directions[e.key]);
    }else if(e.key==='Enter'||e.code==='Space'){
      e.preventDefault();if(!e.repeat)action();
    }else if(e.key==='Escape'){
      e.preventDefault();if(phase==='playing')pause();else if(phase==='paused'||phase==='over')menu();
    }
  });
  let touch=null;
  board.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'&&phase==='playing'){touch=[e.clientX,e.clientY];board.setPointerCapture(e.pointerId);}});
  board.addEventListener('pointerup',e=>{if(!touch)return;const dx=e.clientX-touch[0],dy=e.clientY-touch[1];touch=null;if(Math.max(Math.abs(dx),Math.abs(dy))<12)return;engine.turn(game,Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'));});
  board.addEventListener('pointercancel',()=>{touch=null;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('blur',pause);
  mini('open-icon',null);mini('maze-icon',maze);setMode('open');
})();
