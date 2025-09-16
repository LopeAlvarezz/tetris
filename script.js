// --- Configuración del juego ---
const COLS = 10;
const ROWS = 20;

const SPEEDS_MS = [800, 700, 600, 500, 420, 360, 300, 260, 220, 190, 160, 140, 120, 105, 90];
const LINES_PER_LEVEL = 10;

const TETROMINOES = {
  I: { colorClass: "c-I", shapes: [
    [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    [[0,0,1,0],[0,0,1,0],[0,0,1,0],[0,0,1,0]],
  ]},
  O: { colorClass: "c-O", shapes: [
    [[1,1],[1,1]]
  ]},
  T: { colorClass: "c-T", shapes: [
    [[0,1,0],[1,1,1],[0,0,0]],
    [[0,1,0],[0,1,1],[0,1,0]],
    [[0,0,0],[1,1,1],[0,1,0]],
    [[0,1,0],[1,1,0],[0,1,0]],
  ]},
  S: { colorClass: "c-S", shapes: [
    [[0,1,1],[1,1,0],[0,0,0]],
    [[0,1,0],[0,1,1],[0,0,1]],
  ]},
  Z: { colorClass: "c-Z", shapes: [
    [[1,1,0],[0,1,1],[0,0,0]],
    [[0,0,1],[0,1,1],[0,1,0]],
  ]},
  J: { colorClass: "c-J", shapes: [
    [[1,0,0],[1,1,1],[0,0,0]],
    [[0,1,1],[0,1,0],[0,1,0]],
    [[0,0,0],[1,1,1],[0,0,1]],
    [[0,1,0],[0,1,0],[1,1,0]],
  ]},
  L: { colorClass: "c-L", shapes: [
    [[0,0,1],[1,1,1],[0,0,0]],
    [[0,1,0],[0,1,0],[0,1,1]],
    [[0,0,0],[1,1,1],[1,0,0]],
    [[1,1,0],[0,1,0],[0,1,0]],
  ]},
};
const PIECE_KEYS = Object.keys(TETROMINOES);

// --- Estado global ---
let board;                 // matriz ROWS x COLS con "" o clase de color
let current;               // pieza actual
let nextKey;               // próxima pieza (clave)
let pos;                   // {x, y}
let rotationIndex;         // índice de rotación
let dropTimer = null;      // setInterval id
let paused = false;
let gameOver = false;

let score = 0;
let lines = 0;
let level = 1;

// --- DOM ---
const screens = {
  start: document.getElementById('screen-start'),
  game: document.getElementById('screen-game'),
  over: document.getElementById('screen-gameover'),
};
const boardEl = document.getElementById('board');
const overlayEl = document.getElementById('overlay');
const nextEl = document.getElementById('next');
const stageWrap = document.getElementById('stage-wrap');
const gestureLayer = document.getElementById('gesture-layer');

const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');

const finalScoreEl = document.getElementById('final-score');
const finalLinesEl = document.getElementById('final-lines');
const finalLevelEl = document.getElementById('final-level');

const btnPause = document.getElementById('btn-pause');
const btnRestart = document.getElementById('btn-restart');

document.getElementById('btn-start').addEventListener('click', startGame);
btnPause.addEventListener('click', togglePause);
btnRestart.addEventListener('click', restartGame);
document.getElementById('btn-try-again').addEventListener('click', startGame);
document.getElementById('btn-home').addEventListener('click', () => showScreen('start'));

document.addEventListener('keydown', handleKeyDown);

// Controles táctiles
const tLeft = document.getElementById('touch-left');
const tRight = document.getElementById('touch-right');
const tRotate = document.getElementById('touch-rotate');
const tDown = document.getElementById('touch-down');
const tDrop = document.getElementById('touch-drop');
const tPause = document.getElementById('touch-pause');

setupTouchButtons();
setupGestures();

// --- Inicialización del tablero visual ---
function createBoardDOM(){
  boardEl.innerHTML = '';
  for(let i=0; i<ROWS*COLS; i++){
    const cell = document.createElement('div');
    cell.className = 'cell';
    boardEl.appendChild(cell);
  }
}
function idx(x,y){ return y*COLS + x; }

// --- Pantallas ---
function showScreen(name){
  for(const key of Object.keys(screens)){
    screens[key].classList.remove('active');
  }
  screens[name].classList.add('active');
}

// --- Juego ---
function startGame(){
  // Reset
  score = 0; lines = 0; level = 1;
  gameOver = false;
  paused = false;                 // <-- clave: no empezar en pausa
  overlayEl.classList.add('hidden'); // <-- ocultar overlay por si venía de pausa
  updatePauseButton();

  updateHUD();
  initBoard();
  createBoardDOM();

  nextKey = randomPieceKey();
  spawnPiece();

  showScreen('game');
  startLoop();
}

function restartGame(){
  clearInterval(dropTimer);
  // Asegurar salir de pausa y limpiar overlay
  paused = false;
  overlayEl.classList.add('hidden');
  updatePauseButton();
  startGame();
}

function gameOverScreen(){
  gameOver = true;
  clearInterval(dropTimer);
  finalScoreEl.textContent = score;
  finalLinesEl.textContent = lines;
  finalLevelEl.textContent = level;
  showScreen('over');
}

function initBoard(){
  board = Array.from({length: ROWS}, () => Array.from({length: COLS}, () => ""));
}

function randomPieceKey(){
  const i = Math.floor(Math.random()*PIECE_KEYS.length);
  return PIECE_KEYS[i];
}

function spawnPiece(){
  const key = nextKey ?? randomPieceKey();
  current = TETROMINOES[key];
  nextKey = randomPieceKey();
  rotationIndex = 0;

  const shape = getShape();
  const w = shape[0].length;
  pos = { x: Math.floor((COLS - w)/2), y: 0 };

  if (collides(pos.x, pos.y, shape)){
    gameOverScreen();
    return;
  }
  draw();
  drawNext();
}

function getShape(){
  return current.shapes[rotationIndex % current.shapes.length];
}

function collides(px, py, shape){
  for(let y=0; y<shape.length; y++){
    for(let x=0; x<shape[y].length; x++){
      if(!shape[y][x]) continue;
      const nx = px + x, ny = py + y;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx] !== "") return true;
    }
  }
  return false;
}

function mergePiece(){
  const shape = getShape();
  for(let y=0; y<shape.length; y++){
    for(let x=0; x<shape[y].length; x++){
      if(!shape[y][x]) continue;
      const nx = pos.x + x, ny = pos.y + y;
      if (ny >= 0) board[ny][nx] = current.colorClass;
    }
  }
}

function clearLines(){
  let cleared = 0;
  for(let y = ROWS-1; y >= 0; y--){
    if (board[y].every(cell => cell !== "")){
      board.splice(y, 1);
      board.unshift(Array.from({length: COLS}, () => ""));
      cleared++;
      y++;
    }
  }
  if (cleared > 0){
    const points = [0,100,300,500,800][cleared] || 1000;
    score += points * Math.max(1, level);
    lines += cleared;
    const newLevel = Math.floor(lines / LINES_PER_LEVEL) + 1;
    if (newLevel !== level){
      level = newLevel;
      restartLoopWithNewSpeed();
    }
    updateHUD();
  }
}

function updateHUD(){
  scoreEl.textContent = score;
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function draw(){
  const cells = boardEl.children;
  for(let y=0; y<ROWS; y++){
    for(let x=0; x<COLS; x++){
      const el = cells[idx(x,y)];
      el.className = 'cell';
      if (board[y][x] !== ""){
        el.classList.add('filled', board[y][x]);
      }
    }
  }
  const shape = getShape();
  for(let y=0; y<shape.length; y++){
    for(let x=0; x<shape[y].length; x++){
      if(!shape[y][x]) continue;
      const nx = pos.x + x, ny = pos.y + y;
      if (ny < 0) continue;
      const el = cells[idx(nx,ny)];
      el.classList.add('filled', current.colorClass);
    }
  }
}

function drawNext(){
  nextEl.innerHTML = '';
  for(let i=0; i<16; i++){
    const c = document.createElement('div');
    c.className = 'cell';
    nextEl.appendChild(c);
  }
  const cells = nextEl.children;
  const tetro = TETROMINOES[nextKey];
  const shape = tetro.shapes[0];
  const offsetX = Math.floor((4 - shape[0].length)/2);
  const offsetY = Math.floor((4 - shape.length)/2);
  for(let y=0; y<shape.length; y++){
    for(let x=0; x<shape[y].length; x++){
      if(!shape[y][x]) continue;
      const i = (y+offsetY)*4 + (x+offsetX);
      cells[i]?.classList.add('filled', tetro.colorClass);
    }
  }
}

function startLoop(){
  clearInterval(dropTimer);
  dropTimer = setInterval(tick, speedForLevel());
}
function restartLoopWithNewSpeed(){
  if (!paused && !gameOver) startLoop();
}
function speedForLevel(){
  const i = Math.min(level-1, SPEEDS_MS.length-1);
  return SPEEDS_MS[i];
}
function tick(){
  if (paused || gameOver) return;
  stepDown();
}

function stepDown(){
  const shape = getShape();
  if (!collides(pos.x, pos.y + 1, shape)){
    pos.y++;
    draw();
  }else{
    mergePiece();
    clearLines();
    spawnPiece();
  }
}

function move(dx){
  const shape = getShape();
  if (!collides(pos.x + dx, pos.y, shape)){
    pos.x += dx;
    draw();
  }
}

function softDrop(){
  const shape = getShape();
  if (!collides(pos.x, pos.y + 1, shape)){
    pos.y += 1;
    score += 1;
    updateHUD();
    draw();
  }else{
    mergePiece();
    clearLines();
    spawnPiece();
  }
}

function hardDrop(){
  let dist = 0;
  const shape = getShape();
  while(!collides(pos.x, pos.y + 1, shape)){
    pos.y++; dist++;
  }
  score += dist * 2;
  updateHUD();
  draw();
  mergePiece();
  clearLines();
  spawnPiece();
}

function rotate(){
  const nextIndex = (rotationIndex + 1) % current.shapes.length;
  const trial = current.shapes[nextIndex];
  const kicks = [{x:0,y:0},{x:-1,y:0},{x:1,y:0},{x:-2,y:0},{x:2,y:0},{x:0,y:-1}];
  for (const k of kicks){
    if (!collides(pos.x + k.x, pos.y + k.y, trial)){
      rotationIndex = nextIndex;
      pos = { x: pos.x + k.x, y: pos.y + k.y };
      draw();
      return;
    }
  }
}

function togglePause(){
  if (gameOver) return;
  paused = !paused;
  overlayEl.classList.toggle('hidden', !paused);
  updatePauseButton();
}
function updatePauseButton(){
  btnPause.textContent = paused ? 'Reanudar' : 'Pausa';
}

// --- Teclado ---
function handleKeyDown(e){
  if (!screens.game.classList.contains('active')) return;

  const key = e.key;
  if (key === 'p' || key === 'P'){ togglePause(); return; }
  if (paused) return;

  if (key === 'ArrowLeft'){ e.preventDefault(); move(-1); }
  else if (key === 'ArrowRight'){ e.preventDefault(); move(1); }
  else if (key === 'ArrowDown'){ e.preventDefault(); softDrop(); }
  else if (key === 'ArrowUp'){ e.preventDefault(); rotate(); }
  else if (key === ' '){ e.preventDefault(); hardDrop(); }
}

/* ===========================
   Controles táctiles (botones)
   =========================== */
function setupTouchButtons(){
  // Evitar que los toques hagan scroll
  const prevent = ev => ev.preventDefault();

  // Repetición mientras se mantiene pulsado
  const hold = (onTick, firstDelay=0, repeat=80) => {
    let t1, t2;
    return {
      start(ev){
        prevent(ev);
        if (paused || gameOver) return;
        onTick();
        t1 = setTimeout(() => { t2 = setInterval(onTick, repeat); }, firstDelay);
      },
      end(){
        clearTimeout(t1); clearInterval(t2);
      }
    };
  };

  const hLeft  = hold(() => move(-1), 180);
  const hRight = hold(() => move(1), 180);
  const hDown  = hold(() => softDrop(), 120, 50);

  tLeft.addEventListener('touchstart', hLeft.start, {passive:false});
  tLeft.addEventListener('touchend', hLeft.end);
  tLeft.addEventListener('touchcancel', hLeft.end);

  tRight.addEventListener('touchstart', hRight.start, {passive:false});
  tRight.addEventListener('touchend', hRight.end);
  tRight.addEventListener('touchcancel', hRight.end);

  tDown.addEventListener('touchstart', hDown.start, {passive:false});
  tDown.addEventListener('touchend', hDown.end);
  tDown.addEventListener('touchcancel', hDown.end);

  tRotate.addEventListener('touchstart', ev => { ev.preventDefault(); if(!paused) rotate(); }, {passive:false});
  tDrop.addEventListener('touchstart',  ev => { ev.preventDefault(); if(!paused) hardDrop(); }, {passive:false});
  tPause.addEventListener('touchstart', ev => { ev.preventDefault(); togglePause(); }, {passive:false});
}

/* ===========================
   Gestos (tap, doble-tap, swipes)
   =========================== */
function setupGestures(){
  let lastTap = 0;
  let startX=0, startY=0, moved=false;
  const SWIPE_X = 18;   // px para aceptar movimiento lateral
  const SWIPE_Y = 22;   // px para caída suave
  const TAP_TIME = 220; // ms para considerar doble-tap

  gestureLayer.addEventListener('touchstart', (e)=>{
    if (!screens.game.classList.contains('active')) return;
    if (paused) return;
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    startX = t.clientX; startY = t.clientY; moved = false;
  }, {passive:true});

  gestureLayer.addEventListener('touchmove', (e)=>{
    if (paused) return;
    const t = e.touches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;

    // Lateral
    if (Math.abs(dx) > SWIPE_X && Math.abs(dx) > Math.abs(dy)){
      if (dx < 0) move(-1);
      else move(1);
      startX = t.clientX; // permitir múltiples pasos
      moved = true;
      e.preventDefault();
    }
    // Hacia abajo (bajada suave)
    if (dy > SWIPE_Y && Math.abs(dy) > Math.abs(dx)){
      softDrop();
      startY = t.clientY;
      moved = true;
      e.preventDefault();
    }
  }, {passive:false});

  gestureLayer.addEventListener('touchend', (e)=>{
    if (!screens.game.classList.contains('active')) return;
    if (paused) return;
    // Tap / Doble-tap para rotar / hard drop
    const now = Date.now();
    const elapsed = now - lastTap;

    if (!moved){
      if (elapsed < TAP_TIME){
        // doble-tap -> hard drop
        hardDrop();
        lastTap = 0;
      } else {
        // tap -> rotar
        rotate();
        lastTap = now;
      }
    }
  }, {passive:true});
}
