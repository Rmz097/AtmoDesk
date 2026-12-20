// ======================================
// EFECTOS DE PRECIPITACIÓN EN CANVAS
// ======================================
// Un solo canvas y un solo ciclo de animación con tres modos:
//   "rain" → lluvia con profundidad, viento y salpicaduras
//   "hail" → lluvia + perdigones de hielo que caen rápido (tormenta con granizo)
//   "snow" → copos que flotan y se mecen (nieve)
//   "fog"  → bancos de niebla suaves que se desplazan despacio
// Las tormentas (lluvia o granizo con código 95/96/99) añaden relámpagos.
// La lluvia admite intensidad: "light" (llovizna), "normal" y "heavy".
// Estado encapsulado en el módulo.

let canvas = null;
let ctx = null;
let particles = [];
let splashes = [];
let running = false;
let mode = null;
let intensity = "normal";
let storm = false;        // true = con relámpagos
let strike = null;        // relámpago en curso
let nextStrikeAt = 0;
let fogSprite = null;
let wind = 0;       // desplazamiento horizontal por cada px que baja la gota
let windTarget = 0;

const COUNTS = {
  rain: { light: 70, normal: 130, heavy: 210 },
  hail: { normal: 90 },
  snow: { normal: 110 },
  fog:  { normal: 9 }
};

// Viento base según intensidad (la lluvia fuerte va más inclinada)
const WIND_BASE = { light: 0.06, normal: 0.12, heavy: 0.22 };

const MAX_SPLASHES = 60;

export function initRainEffect() {
  canvas = document.getElementById("rain-canvas");
  if (!canvas) return;

  ctx = canvas.getContext("2d");

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  window.addEventListener("resize", resize);
  resize();
}

function countFor() {
  const table = COUNTS[mode] || COUNTS.rain;
  return table[intensity] || table.normal || 120;
}

function createParticles() {
  particles = [];
  splashes = [];
  strike = null;
  nextStrikeAt = performance.now() + 2500 + Math.random() * 4000;
  const count = countFor();

  for (let i = 0; i < count; i++) {
    const p = { x: Math.random() * canvas.width, y: Math.random() * canvas.height };

    if (mode === "fog") {
      // Banco de niebla: grande, muy tenue, avanza despacio
      p.w = canvas.width * (0.7 + Math.random() * 0.8);
      p.h = p.w * (0.35 + Math.random() * 0.2);
      p.x = Math.random() * (canvas.width + p.w) - p.w;
      p.y = canvas.height * (0.2 + Math.random() * 0.75) - p.h / 2;
      p.speed = 0.12 + Math.random() * 0.3;
      p.phase = Math.random() * Math.PI * 2;
      p.alpha = 0.20 + Math.random() * 0.16;
    } else if (mode === "snow") {
      p.r = 1.5 + Math.random() * 3;            // radio del copo
      p.speed = 0.6 + p.r * 0.35;               // los más grandes caen más rápido
      p.phase = Math.random() * Math.PI * 2;    // fase del vaivén
      p.sway = 0.4 + Math.random() * 0.8;       // amplitud del vaivén
      p.alpha = 0.55 + Math.random() * 0.4;
    } else if (mode === "hail" && i % 3 === 0) {
      p.hail = true;                            // 1 de cada 3: perdigón de hielo
      p.r = 1.8 + Math.random() * 2;
      p.speed = 9 + Math.random() * 5;
      p.drift = 1.2 + Math.random();
    } else {
      // Profundidad: z=0 lejana (fina, lenta, tenue), z=1 cercana (larga, rápida, marcada)
      const z = Math.random();
      const boost = mode === "hail" ? 3 : 0;
      p.z = z;
      p.len = 7 + z * 20;
      p.speed = 5 + z * 8 + boost;
      p.width = 0.6 + z * 0.9;
      p.alpha = 0.22 + z * 0.4;
    }
    particles.push(p);
  }
}

function addSplash(x, y, z) {
  if (splashes.length >= MAX_SPLASHES) return;
  splashes.push({ x, y, z, age: 0, life: 14 + Math.random() * 6 });
}

function drawSplashes() {
  ctx.lineWidth = 1;
  for (let i = splashes.length - 1; i >= 0; i--) {
    const s = splashes[i];
    s.age++;
    if (s.age > s.life) { splashes.splice(i, 1); continue; }

    const t = s.age / s.life;
    const rx = (2 + t * (5 + s.z * 5));    // onda elíptica que se abre
    const ry = rx * 0.35;
    ctx.strokeStyle = `rgba(200,220,255,${(1 - t) * (0.25 + s.z * 0.25)})`;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawSnow() {
  ctx.fillStyle = "#ffffff";
  for (const p of particles) {
    p.phase += 0.015;
    p.x += Math.sin(p.phase) * p.sway;
    p.y += p.speed;

    ctx.globalAlpha = p.alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();

    if (p.y > canvas.height + 5) { p.y = -5; p.x = Math.random() * canvas.width; }
    if (p.x > canvas.width + 5) p.x = -5;
    else if (p.x < -5) p.x = canvas.width + 5;
  }
  ctx.globalAlpha = 1;
}

function drawRain() {
  // El viento cambia despacio: ráfagas suaves, nunca saltos
  if (Math.random() < 0.004) {
    const base = WIND_BASE[intensity] || WIND_BASE.normal;
    windTarget = base * (0.4 + Math.random() * 1.4);
  }
  wind += (windTarget - wind) * 0.01;

  ctx.lineCap = "round";
  const groundBand = canvas.height * 0.12; // zona inferior donde caen las salpicaduras

  for (const p of particles) {
    if (p.hail) {
      // Perdigón de hielo: círculo blanco azulado con ligera inclinación
      ctx.fillStyle = "rgba(235,245,255,0.9)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      p.x += p.drift;
      p.y += p.speed;

      if (p.y > canvas.height) { p.y = -20; p.x = Math.random() * canvas.width; }
      if (p.x > canvas.width) p.x = 0;
      continue;
    }

    const dx = wind * p.len;
    ctx.strokeStyle = `rgba(200,220,255,${p.alpha})`;
    ctx.lineWidth = p.width;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + dx, p.y + p.len);
    ctx.stroke();

    p.y += p.speed;
    p.x += wind * p.speed;

    if (p.y > canvas.height) {
      // Solo las gotas cercanas salpican, y no todas
      if (p.z > 0.5 && Math.random() < 0.35) {
        addSplash(p.x, canvas.height - Math.random() * groundBand, p.z);
      }
      p.y = -20;
      p.x = Math.random() * (canvas.width + 80) - 40;
    }
    if (p.x > canvas.width + 40) p.x = -40;
    else if (p.x < -40) p.x = canvas.width + 40;
  }

  drawSplashes();
}


// ---------- NIEBLA ----------
function getFogSprite() {
  if (fogSprite) return fogSprite;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(255,255,255,0.9)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  fogSprite = c;
  return c;
}

function drawFog() {
  const sprite = getFogSprite();
  for (const p of particles) {
    p.x += p.speed;
    p.phase += 0.004;
    if (p.x > canvas.width) p.x = -p.w;

    ctx.globalAlpha = p.alpha * (0.8 + 0.2 * Math.sin(p.phase)); // respira apenas
    ctx.drawImage(sprite, p.x, p.y + Math.sin(p.phase) * 8, p.w, p.h);
  }
  ctx.globalAlpha = 1;
}

// ---------- RELÁMPAGOS ----------
function makeBolt() {
  // Trazo irregular de arriba hacia abajo, con 1-3 ramas
  const pts = [];
  let x = canvas.width * (0.15 + Math.random() * 0.7);
  let y = 0;
  const endY = canvas.height * (0.4 + Math.random() * 0.3);
  while (y < endY) {
    pts.push([x, y]);
    y += 14 + Math.random() * 26;
    x += (Math.random() - 0.5) * 46;
  }
  const branches = [];
  const n = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const [bx, by] = pts[2 + Math.floor(Math.random() * (pts.length - 3))] || pts[1];
    const dir = Math.random() < 0.5 ? -1 : 1;
    const b = [[bx, by]];
    let cx = bx, cy = by;
    const len = 3 + Math.floor(Math.random() * 4);
    for (let k = 0; k < len; k++) {
      cx += dir * (8 + Math.random() * 22);
      cy += 10 + Math.random() * 20;
      b.push([cx, cy]);
    }
    branches.push(b);
  }
  return { main: pts, branches };
}

function strokePath(path) {
  ctx.beginPath();
  ctx.moveTo(path[0][0], path[0][1]);
  for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0], path[i][1]);
  ctx.stroke();
}

function drawLightning() {
  const now = performance.now();

  if (!strike && now >= nextStrikeAt) {
    // La mitad son destellos dentro de las nubes (sin rayo visible)
    strike = { start: now, bolt: Math.random() < 0.5 ? makeBolt() : null };
  }
  if (!strike) return;

  const t = now - strike.start;
  // Parpadeo: sube, baja, vuelve a subir y se apaga
  let a;
  if (t < 60) a = t / 60;
  else if (t < 120) a = 1 - ((t - 60) / 60) * 0.7;
  else if (t < 170) a = 0.3 + ((t - 120) / 50) * 0.7;
  else a = 1 - (t - 170) / 380;

  if (t > 170 && a <= 0) {
    strike = null;
    nextStrikeAt = now + 5000 + Math.random() * 9000;
    return;
  }

  ctx.fillStyle = `rgba(215,225,255,${(a * 0.26).toFixed(3)})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (strike.bolt && t < 300) {
    const { main, branches } = strike.bolt;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.strokeStyle = `rgba(170,190,255,${(a * 0.3).toFixed(3)})`;  // resplandor
    ctx.lineWidth = 8;
    strokePath(main);
    for (const b of branches) strokePath(b);

    ctx.strokeStyle = `rgba(245,248,255,${a.toFixed(3)})`;           // núcleo
    ctx.lineWidth = 2.2;
    strokePath(main);
    ctx.lineWidth = 1.2;
    for (const b of branches) strokePath(b);
  }
}

function drawFrame() {
  if (!running) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Las animaciones solo se muestran en el tema "Transparente" (theme-red-date).
  // En los demás temas el ciclo sigue, pero sin dibujar: al volver a
  // "Transparente" el efecto reaparece al instante.
  if (!document.body.classList.contains("theme-red-date")) {
    requestAnimationFrame(drawFrame);
    return;
  }

  if (mode === "snow") drawSnow();
  else if (mode === "fog") drawFog();
  else {
    drawRain();
    if (storm) drawLightning();
  }

  requestAnimationFrame(drawFrame);
}

function start(newMode, newIntensity = "normal", newStorm = false) {
  if (!canvas) return; // canvas no existe en esta página
  if (running && mode === newMode && intensity === newIntensity && storm === newStorm) return;

  mode = newMode;
  intensity = newIntensity;
  storm = newStorm;
  windTarget = (WIND_BASE[intensity] || WIND_BASE.normal);
  if (!running) wind = windTarget;
  createParticles();

  if (!running) {
    running = true;
    drawFrame();
  }
}

export function startRain(level = "normal", withStorm = false) { start("rain", level, withStorm); }
export function startHail() { start("hail", "normal", true); }   // el granizo siempre es tormenta
export function startSnow() { start("snow"); }
export function startFog() { start("fog"); }

export function stopRain() {
  running = false;
  mode = null;
  storm = false;
  strike = null;
  particles = [];
  splashes = [];

  if (ctx && canvas) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}