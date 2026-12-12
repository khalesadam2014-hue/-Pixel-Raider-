'use strict';

// ===================== SETUP =====================
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
}
window.addEventListener('resize', resize);
resize();

// ===================== PIXEL ART SPRITES =====================
const PALETTE = {
  '0': null,
  '1': '#5df2ff', // cyan clair
  '2': '#2a7fff', // bleu
  '3': '#ffffff', // blanc
  '4': '#ff5d5d', // rouge
  '5': '#ff9d2a', // orange
  '6': '#ffe95d', // jaune
  '7': '#9b5dff', // violet
  '8': '#3cff8f', // vert
  '9': '#141433'  // sombre
};

function makeSprite(rows) {
  const h = rows.length;
  const w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const col = PALETTE[rows[y][x]];
      if (col) {
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

const SPRITES = {
  player: makeSprite([
    '0003000',
    '0031300',
    '0031300',
    '1312131',
    '1323231',
    '3122213',
    '3100013',
    '3000003'
  ]),
  enemyA: makeSprite([
    '4004004',
    '0444440',
    '4494944',
    '0444440',
    '0404040',
    '4000004'
  ]),
  enemyB: makeSprite([
    '7000007',
    '0777770',
    '7799977',
    '0777770',
    '0700070',
    '7000007'
  ]),
  enemyC: makeSprite([
    '5555555',
    '5999995',
    '5966695',
    '5999995',
    '0555500',
    '0500050'
  ]),
  boss: makeSprite([
    '4444444444444',
    '4111111111114',
    '4199999999914',
    '4196666666914',
    '4196999966914',
    '4199999999914',
    '4111111111114',
    '4400000000044',
    '4000404004004'
  ]),
  bullet: makeSprite(['6', '3']),
  enemyBullet: makeSprite(['4', '5']),
  heart: makeSprite([
    '4444400',
    '4333440',
    '4333340',
    '0433400',
    '0034000',
    '0040000'
  ]),
  powerN: makeSprite([
    '8888880',
    '8333380',
    '8338380',
    '8333380',
    '8888880'
  ]),
  powerS: makeSprite([
    '1111110',
    '1333310',
    '1313310',
    '1333310',
    '1111110'
  ]),
  powerM: makeSprite([
    '7777770',
    '7333370',
    '7373770',
    '7333370',
    '7777770'
  ]),
  sound: makeSprite([
    '0000011',
    '0011011',
    '0111010',
    '0111010',
    '0011011',
    '0000011'
  ])
};

// ===================== AUDIO (WebAudio, pas de fichiers) =====================
let audioCtx = null;
let muted = false;

function ensureAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

function beep(freq, dur, type, vol, slide) {
  if (!audioCtx || muted) return;
  const t = audioCtx.currentTime;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type || 'square';
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol || 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audioCtx.destination);
  o.start(t);
  o.stop(t + dur);
}

const SFX = {
  shoot:   () => beep(880, 0.07, 'square', 0.04, -500),
  hit:     () => beep(220, 0.1, 'sawtooth', 0.07, -120),
  explode: () => beep(110, 0.3, 'sawtooth', 0.1, -80),
  power:   () => { beep(660, 0.08, 'square', 0.07); setTimeout(() => beep(990, 0.12, 'square', 0.07), 80); },
  playerHit: () => { beep(150, 0.35, 'sawtooth', 0.12, -110); },
  wave:    () => { beep(440, 0.1, 'square', 0.06); setTimeout(() => beep(660, 0.1, 'square', 0.06), 100); setTimeout(() => beep(880, 0.15, 'square', 0.06), 200); }
};

// ===================== INPUT =====================
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') muted = !muted;
  if (e.code === 'KeyP' && state === 'playing') paused = !paused;
  if (e.code === 'Enter' || e.code === 'Space') {
    if (state === 'menu') startGame();
    else if (state === 'gameover' && gameoverTimer <= 0) startGame();
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

let pointerActive = false;
let pointerX = 0, pointerY = 0;

function toGameCoords(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) / r.width * W,
    y: (e.clientY - r.top) / r.height * H
  };
}

canvas.addEventListener('pointerdown', e => {
  ensureAudio();
  const p = toGameCoords(e);
  if (Math.hypot(p.x - (W - 16), p.y - (H - 16)) < 16) {
    muted = !muted;
    return;
  }
  if (paused) {
    paused = false;
    return;
  }
  pointerActive = true;
  pointerX = p.x;
  pointerY = p.y;
  if (state === 'menu') startGame();
  else if (state === 'gameover' && gameoverTimer <= 0) startGame();
});

canvas.addEventListener('pointermove', e => {
  const p = toGameCoords(e);
  pointerX = p.x;
  pointerY = p.y;
});

window.addEventListener('pointerup', () => { pointerActive = false; });
window.addEventListener('pointercancel', () => { pointerActive = false; });

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') paused = true;
});

// ===================== PLAYGAMA BRIDGE SDK =====================
const hasBridge = () => typeof bridge !== 'undefined' && bridge && bridge.platform;

function saveBest(value) {
  try { localStorage.setItem('pixelraider_best', String(value)); } catch (e) {}
  if (hasBridge() && bridge.storage) {
    try { bridge.storage.set(['best'], [String(value)]).catch(() => {}); } catch (e) {}
  }
}

function loadBest() {
  try {
    const local = parseInt(localStorage.getItem('pixelraider_best') || '0', 10);
    if (local > best) best = local;
  } catch (e) {}
  if (hasBridge() && bridge.storage) {
    try {
      bridge.storage.get(['best']).then(data => {
        const v = parseInt((data && data[0]) || '0', 10);
        if (v > best) best = v;
      }).catch(() => {});
    } catch (e) {}
  }
}

function initBridge() {
  if (!hasBridge()) return;
  try {
    bridge.initialize()
      .then(() => {
        try {
          if (bridge.advertisement && bridge.advertisement.interstitialState === 'opened') {
            muted = true;
          }
          if (bridge.advertisement && bridge.advertisement.on && bridge.EVENT_NAME) {
            bridge.advertisement.on(bridge.EVENT_NAME.INTERSTITIAL_STATE_CHANGED, st => {
              if (st === 'opened') muted = true;
            });
          }
          if (bridge.platform.on && bridge.EVENT_NAME) {
            if (bridge.EVENT_NAME.AUDIO_STATE_CHANGED) {
              bridge.platform.on(bridge.EVENT_NAME.AUDIO_STATE_CHANGED, s => { muted = s !== 'on'; });
            }
            if (bridge.EVENT_NAME.PAUSE_STATE_CHANGED) {
              bridge.platform.on(bridge.EVENT_NAME.PAUSE_STATE_CHANGED, s => { paused = s === 'on'; });
            }
          }
        } catch (e) {}
        try { bridge.platform.sendMessage('game_ready'); } catch (e) {}
      })
      .catch(() => {});
  } catch (e) {}
}

function showInterstitial() {
  if (hasBridge() && bridge.advertisement && bridge.advertisement.isInterstitialSupported) {
    try { bridge.advertisement.showInterstitial('game_over'); } catch (e) {}
  }
}

// ===================== ETAT DU JEU =====================
let state = 'menu'; // menu | playing | gameover
let paused = false;
let score = 0;
let best = 0;
loadBest();
let gameoverTimer = 0;
let time = 0;
let shake = 0;
let flash = 0;

const stars = [];
for (let i = 0; i < 90; i++) {
  stars.push({
    x: Math.random() * W,
    y: Math.random() * H,
    s: Math.random() < 0.7 ? 1 : 2,
    v: 20 + Math.random() * 90
  });
}

let player = null;
let bullets = [], enemyBullets = [], enemies = [], powerups = [], particles = [];
let wave = 0, waveTimer = 0, spawnTimer = 0, boss = null, bossHpMax = 1;

function startGame() {
  ensureAudio();
  state = 'playing';
  score = 0;
  time = 0;
  wave = 0;
  waveTimer = 0;
  spawnTimer = 1;
  boss = null;
  bossHpMax = 1;
  player = {
    x: W / 2, y: H - 90,
    w: 7, h: 8,
    speed: 260,
    fireCooldown: 0,
    fireRate: 0.22,
    lives: 3,
    invuln: 2,
    multi: 1,
    multiTimer: 0,
    shield: 0,
    shieldTimer: 0
  };
  bullets = [];
  enemyBullets = [];
  enemies = [];
  powerups = [];
  particles = [];
  SFX.wave();
}

// ===================== EFFETS =====================
function addParticles(x, y, color, n, spd) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (spd || 120) * (0.3 + Math.random());
    particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.3 + Math.random() * 0.4,
      color
    });
  }
}

function addScore(n) { score += n; if (score > best) { best = score; saveBest(best); } }

// ===================== ENNEMIS =====================
function spawnEnemy() {
  const difficulty = 1 + wave * 0.12;
  const r = Math.random();
  let type, hp, points, sprite;
  if (r < 0.5) {
    type = 'A'; hp = 2; points = 10; sprite = 'enemyA';
  } else if (r < 0.82) {
    type = 'B'; hp = 3; points = 20; sprite = 'enemyB';
  } else {
    type = 'C'; hp = 5; points = 40; sprite = 'enemyC';
  }
  hp = Math.ceil(hp * (1 + (difficulty - 1) * 0.5));
  const x = 30 + Math.random() * (W - 60);
  enemies.push({
    x, y: -20,
    w: 7, h: 6,
    hp,
    maxHp: hp,
    points,
    sprite,
    type,
    t: Math.random() * 10,
    baseX: x,
    amp: 30 + Math.random() * 60,
    freq: 1 + Math.random() * 1.5,
    vy: 45 + Math.random() * 40 + wave * 6,
    fireTimer: 1 + Math.random() * 2.5
  });
}

function spawnBoss() {
  boss = {
    x: W / 2, y: -40,
    w: 13, h: 9,
    hp: 60 + wave * 25,
    t: 0,
    fireTimer: 1.2,
    dir: 1
  };
  bossHpMax = boss.hp;
}

function enemyShoot(e) {
  const p = player;
  const dx = p.x - e.x, dy = p.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const spd = 130 + wave * 8;
  enemyBullets.push({
    x: e.x, y: e.y + 4,
    vx: dx / d * spd,
    vy: dy / d * spd
  });
}

function bossShoot() {
  const n = 5 + Math.min(4, Math.floor(wave / 2));
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + (i - (n - 1) / 2) * 0.3;
    enemyBullets.push({
      x: boss.x, y: boss.y + 5,
      vx: Math.cos(a) * 150,
      vy: Math.sin(a) * 150
    });
  }
}

// ===================== COLLISIONS =====================
function hit(a, b, pad) {
  pad = pad || 0;
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + pad;
}

// ===================== UPDATE =====================
function update(dt) {
  for (const s of stars) {
    s.y += s.v * dt * (state === 'playing' ? 1 : 0.4);
    if (s.y > H) { s.y = -2; s.x = Math.random() * W; }
  }

  if (shake > 0) shake -= dt * 30;
  if (flash > 0) flash -= dt * 3;

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  if (state !== 'playing') {
    if (state === 'gameover') gameoverTimer -= dt;
    return;
  }

  if (paused) return;

  time += dt;
  waveTimer += dt;

  if (!boss && waveTimer > 12) {
    wave++;
    waveTimer = 0;
    if (wave % 3 === 0) {
      spawnBoss();
      SFX.wave();
    } else {
      spawnTimer = 0.2;
      SFX.wave();
    }
  }

  // ----- joueur -----
  const p = player;
  let mx = 0, my = 0;
  if (keys['ArrowLeft'] || keys['KeyA']) mx -= 1;
  if (keys['ArrowRight'] || keys['KeyD']) mx += 1;
  if (keys['ArrowUp'] || keys['KeyW']) my -= 1;
  if (keys['ArrowDown'] || keys['KeyS']) my += 1;

  if (pointerActive) {
    const dx = pointerX - p.x;
    const dy = (pointerY - 40) - p.y;
    if (Math.abs(dx) > 3) p.x += Math.sign(dx) * Math.min(Math.abs(dx), p.speed * dt);
    if (Math.abs(dy) > 3) p.y += Math.sign(dy) * Math.min(Math.abs(dy), p.speed * dt);
  }

  p.x += mx * p.speed * dt;
  p.y += my * p.speed * dt;
  p.x = Math.max(8, Math.min(W - 8, p.x));
  p.y = Math.max(40, Math.min(H - 12, p.y));

  if (p.invuln > 0) p.invuln -= dt;
  if (p.multiTimer > 0) { p.multiTimer -= dt; if (p.multiTimer <= 0) p.multi = 1; }
  if (p.shieldTimer > 0) { p.shieldTimer -= dt; if (p.shieldTimer <= 0) p.shield = 0; }

  p.fireCooldown -= dt;
  if (p.fireCooldown <= 0) {
    p.fireCooldown = p.fireRate;
    const offs = p.multi === 1 ? [0] : p.multi === 2 ? [-4, 4] : [-6, 0, 6];
    for (const o of offs) {
      bullets.push({ x: p.x + o, y: p.y - 6, w: 1, h: 2, vy: -420 });
    }
    SFX.shoot();
  }

  // ----- boss -----
  if (boss) {
    boss.t += dt;
    if (boss.y < 60) boss.y += 40 * dt;
    else {
      boss.x += boss.dir * (55 + wave * 4) * dt;
      if (boss.x > W - 20) { boss.x = W - 20; boss.dir = -1; }
      if (boss.x < 20) { boss.x = 20; boss.dir = 1; }
      boss.fireTimer -= dt;
      if (boss.fireTimer <= 0) {
        boss.fireTimer = Math.max(0.5, 1.4 - wave * 0.06);
        bossShoot();
      }
    }
    if (hit(boss, p, 1) && p.invuln <= 0) damagePlayer();
  }

  // ----- spawn ennemis -----
  if (!boss) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = Math.max(0.35, 1.4 - wave * 0.1);
      spawnEnemy();
    }
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.t += dt;
    e.y += e.vy * dt;
    if (e.type !== 'C') e.x = e.baseX + Math.sin(e.t * e.freq) * e.amp;
    e.x = Math.max(10, Math.min(W - 10, e.x));

    e.fireTimer -= dt;
    if (e.fireTimer <= 0 && e.y > 30 && e.y < H - 120) {
      e.fireTimer = 1.8 + Math.random() * 2.5;
      enemyShoot(e);
    }

    if (e.y > H + 20) { enemies.splice(i, 1); continue; }
    if (hit(e, p, 1)) {
      enemies.splice(i, 1);
      addParticles(e.x, e.y, '#ff5d5d', 12);
      damagePlayer();
      continue;
    }

    for (let j = bullets.length - 1; j >= 0; j--) {
      const b = bullets[j];
      if (hit(e, b, 2)) {
        bullets.splice(j, 1);
        e.hp--;
        SFX.hit();
        addParticles(b.x, b.y, '#ffe95d', 3, 60);
        if (e.hp <= 0) {
          addParticles(e.x, e.y, e.type === 'A' ? '#ff5d5d' : e.type === 'B' ? '#9b5dff' : '#ff9d2a', 16);
          addScore(e.points);
          SFX.explode();
          shake = Math.max(shake, 3);
          if (Math.random() < 0.12) dropPower(e.x, e.y);
          enemies.splice(i, 1);
        }
        break;
      }
    }
  }

  // boss touché
  if (boss) {
    for (let j = bullets.length - 1; j >= 0; j--) {
      const b = bullets[j];
      if (hit(boss, b, 2)) {
        bullets.splice(j, 1);
        boss.hp--;
        SFX.hit();
        addParticles(b.x, b.y, '#ffe95d', 3, 60);
        if (boss.hp <= 0) {
          addParticles(boss.x, boss.y, '#ff5d5d', 40, 200);
          addParticles(boss.x, boss.y, '#ffe95d', 30, 150);
          addScore(500 + wave * 100);
          SFX.explode();
          shake = 8;
          flash = 1;
          dropPower(boss.x - 15, boss.y);
          dropPower(boss.x + 15, boss.y);
          boss = null;
          wave++;
          waveTimer = -4;
          SFX.wave();
        }
        break;
      }
    }
  }

  // ----- balles joueur -----
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.y += b.vy * dt;
    if (b.y < -10) bullets.splice(i, 1);
  }

  // ----- balles ennemies -----
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y > H + 10 || b.x < -10 || b.x > W + 10) { enemyBullets.splice(i, 1); continue; }
    if (p.invuln <= 0 && hit({ x: b.x, y: b.y, w: 2, h: 2 }, p, 0)) {
      enemyBullets.splice(i, 1);
      damagePlayer();
    }
  }

  // ----- power-ups -----
  for (let i = powerups.length - 1; i >= 0; i--) {
    const u = powerups[i];
    u.y += 70 * dt;
    u.t += dt;
    if (u.y > H + 10) { powerups.splice(i, 1); continue; }
    if (hit(u, p, 3)) {
      powerups.splice(i, 1);
      SFX.power();
      addParticles(u.x, u.y, '#3cff8f', 10, 80);
      if (u.kind === 'N') { p.multi = Math.min(3, p.multi + 1); p.multiTimer = 12; addScore(25); }
      else if (u.kind === 'S') { p.shield = 1; p.shieldTimer = 10; addScore(25); }
      else { p.lives = Math.min(5, p.lives + 1); addScore(25); }
    }
  }
}

function dropPower(x, y) {
  const r = Math.random();
  const kind = r < 0.45 ? 'N' : r < 0.8 ? 'S' : 'L';
  powerups.push({ x, y, w: 7, h: 5, kind, t: 0 });
}

function damagePlayer() {
  const p = player;
  if (p.shield > 0) {
    p.shield = 0;
    p.shieldTimer = 0;
    p.invuln = 1;
    addParticles(p.x, p.y, '#5df2ff', 15, 150);
    SFX.hit();
    shake = 4;
    return;
  }
  p.lives--;
  p.multi = 1;
  p.invuln = 2;
  shake = 6;
  flash = 0.8;
  addParticles(p.x, p.y, '#5df2ff', 25, 180);
  SFX.playerHit();
  if (p.lives <= 0) {
    state = 'gameover';
    gameoverTimer = 0.8;
    addParticles(p.x, p.y, '#ffffff', 40, 220);
    SFX.explode();
    showInterstitial();
  }
}

// ===================== DRAW =====================
function drawSprite(name, x, y, scale, flip) {
  const s = SPRITES[name];
  scale = scale || 1;
  const w = s.width * scale, h = s.height * scale;
  ctx.save();
  ctx.translate(Math.round(x - w / 2), Math.round(y - h / 2));
  if (flip) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s, 0, 0, w, h);
  ctx.restore();
}

function drawText(txt, x, y, size, color, align) {
  ctx.font = 'bold ' + size + 'px "Courier New", monospace';
  ctx.fillStyle = color;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, x, y);
}

function draw() {
  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }

  ctx.fillStyle = '#0b0b1e';
  ctx.fillRect(-10, -10, W + 20, H + 20);

  ctx.fillStyle = 'rgba(60, 20, 90, 0.25)';
  ctx.beginPath();
  ctx.arc(W * 0.25 + Math.sin(time * 0.1) * 20, H * 0.3, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 40, 100, 0.25)';
  ctx.beginPath();
  ctx.arc(W * 0.75 + Math.cos(time * 0.08) * 20, H * 0.65, 110, 0, Math.PI * 2);
  ctx.fill();

  for (const s of stars) {
    ctx.fillStyle = s.s === 2 ? '#8fa3ff' : '#3d4a7a';
    ctx.fillRect(Math.round(s.x), Math.round(s.y), s.s, s.s);
  }

  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, p.life * 3);
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
  }
  ctx.globalAlpha = 1;

  if (state === 'menu') drawMenu();
  else drawGame();

  if (state === 'playing' && paused) drawPause();

  if (flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,' + (flash * 0.35) + ')';
    ctx.fillRect(-10, -10, W + 20, H + 20);
  }

  ctx.restore();
}

function drawGame() {
  const p = player;

  for (const u of powerups) {
    const bob = Math.sin(u.t * 6) * 1.5;
    drawSprite(u.kind === 'N' ? 'powerN' : u.kind === 'S' ? 'powerS' : 'heart', u.x, u.y + bob, 1);
  }

  for (const e of enemies) {
    const blink = e.hp < e.maxHp && Math.floor(e.t * 10) % 2 === 0;
    drawSprite(e.sprite, e.x, e.y, 1, blink);
    if (e.hp < e.maxHp && e.maxHp > 2) {
      ctx.fillStyle = '#3d0d0d';
      ctx.fillRect(e.x - 6, e.y - 8, 12, 2);
      ctx.fillStyle = '#3cff8f';
      ctx.fillRect(e.x - 6, e.y - 8, 12 * (e.hp / e.maxHp), 2);
    }
  }

  if (boss) {
    drawSprite('boss', boss.x, boss.y, 1, Math.floor(boss.t * 6) % 2 === 0);
    ctx.fillStyle = '#3d0d0d';
    ctx.fillRect(W / 2 - 60, 12, 120, 6);
    ctx.fillStyle = '#ff5d5d';
    ctx.fillRect(W / 2 - 60, 12, 120 * (boss.hp / bossHpMax), 6);
    ctx.strokeStyle = '#141433';
    ctx.strokeRect(W / 2 - 60.5, 12.5, 121, 5);
  }

  for (const b of bullets) drawSprite('bullet', b.x, b.y, 1);
  for (const b of enemyBullets) drawSprite('enemyBullet', b.x, b.y, 1);

  if (state === 'playing' && (p.invuln <= 0 || Math.floor(p.invuln * 10) % 2 === 0)) {
    drawSprite('player', p.x, p.y, 1);
    ctx.fillStyle = 'rgba(93, 242, 255, 0.6)';
    ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) + 5, 2, 3 + Math.floor(Math.random() * 3));
    if (p.shield > 0) {
      ctx.strokeStyle = 'rgba(93, 242, 255, ' + (0.4 + Math.sin(time * 8) * 0.2) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawText(String(score).padStart(6, '0'), W / 2, 16, 16, '#ffffff');
  drawText('HI ' + String(best).padStart(6, '0'), W - 10, 16, 10, '#8fa3ff', 'right');
  drawText('VAGUE ' + wave, 10, 16, 10, '#8fa3ff', 'left');

  for (let i = 0; i < p.lives; i++) {
    drawSprite('heart', 16 + i * 10, H - 14, 1);
  }

  if (p.multi > 1) {
    drawText('TIR x' + p.multi, 10, H - 30, 10, '#3cff8f', 'left');
  }
  if (p.shield > 0) {
    drawText('BOUCLIER ' + Math.ceil(p.shieldTimer) + 's', 10, H - 44, 10, '#5df2ff', 'left');
  }

  if (boss && boss.y < 60) {
    drawText('!! BOSS !!', W / 2, H / 2, 22, '#ff5d5d');
  }

  drawSprite('sound', W - 16, H - 16, 1);
  if (muted) {
    ctx.strokeStyle = '#ff5d5d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W - 24, H - 8);
    ctx.lineTo(W - 8, H - 24);
    ctx.stroke();
  }
}

function drawPause() {
  ctx.fillStyle = 'rgba(11, 11, 30, 0.7)';
  ctx.fillRect(0, 0, W, H);
  drawText('PAUSE', W / 2, H * 0.4, 30, '#5df2ff');
  const blink = Math.sin(time * 4) > -0.3;
  if (blink) drawText('TOUCHE POUR REPRENDRE', W / 2, H * 0.5, 13, '#ffffff');
  drawText('P: PAUSE', W / 2, H * 0.5 + 22, 9, '#3d4a7a');
}

function drawMenu() {
  drawSprite('player', W / 2, H * 0.42 + Math.sin(time * 2) * 6, 4);

  drawText('PIXEL', W / 2, H * 0.18, 42, '#5df2ff');
  drawText('RAIDER', W / 2, H * 0.18 + 46, 42, '#ff5d5d');

  const blink = Math.sin(time * 4) > -0.3;
  if (blink) drawText('TOUCHE POUR JOUER', W / 2, H * 0.62, 14, '#ffffff');
  drawText('GLISSE POUR BOUGER', W / 2, H * 0.62 + 24, 10, '#8fa3ff');
  drawText('TIR AUTOMATIQUE', W / 2, H * 0.62 + 40, 10, '#8fa3ff');

  if (best > 0) {
    drawText('MEILLEUR SCORE ' + best, W / 2, H * 0.62 + 68, 12, '#ffe95d');
  }
  drawText('M: SON ON/OFF', W / 2, H - 14, 9, '#3d4a7a');
}

function drawGameOver() {
  ctx.fillStyle = 'rgba(11, 11, 30, 0.75)';
  ctx.fillRect(0, 0, W, H);
  drawText('GAME OVER', W / 2, H * 0.35, 32, '#ff5d5d');
  drawText('SCORE ' + score, W / 2, H * 0.35 + 44, 18, '#ffffff');
  if (score >= best && score > 0) {
    const blink = Math.sin(time * 6) > 0;
    if (blink) drawText('NOUVEAU RECORD !', W / 2, H * 0.35 + 72, 14, '#ffe95d');
  } else {
    drawText('RECORD ' + best, W / 2, H * 0.35 + 72, 12, '#8fa3ff');
  }
  if (gameoverTimer <= 0 && Math.sin(time * 4) > -0.3) {
    drawText('TOUCHE POUR REJOUER', W / 2, H * 0.62, 14, '#ffffff');
  }
}

// ===================== BOUCLE PRINCIPALE =====================
let lastTime = performance.now();

function loop(now) {
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  dt = Math.min(dt, 0.05);

  update(dt);
  draw();
  if (state === 'gameover') drawGameOver();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
