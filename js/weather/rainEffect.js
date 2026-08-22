// ======================================
// ANIMACIÓN DE LLUVIA EN CANVAS
// ======================================
// Estado encapsulado en el módulo (antes eran variables globales:
// rainCanvas, rainCtx, rainDrops, rainAnimationRunning).

let rainCanvas = null;
let rainCtx = null;
let rainDrops = [];
let rainAnimationRunning = false;

export function initRainEffect() {
  rainCanvas = document.getElementById("rain-canvas");
  if (!rainCanvas) return;

  rainCtx = rainCanvas.getContext("2d");

  function resize() {
    rainCanvas.width = window.innerWidth;
    rainCanvas.height = window.innerHeight;
  }

  window.addEventListener("resize", resize);
  resize();

  createRainDrops();
}

function createRainDrops() {
  rainDrops = [];

  for (let i = 0; i < 120; i++) {
    rainDrops.push({
      x: Math.random() * rainCanvas.width,
      y: Math.random() * rainCanvas.height,
      len: 10 + Math.random() * 20,
      speed: 4 + Math.random() * 6
    });
  }
}

export function startRain() {
  if (rainAnimationRunning) return;
  if (!rainCanvas) return; // canvas no existe en esta página

  rainAnimationRunning = true;
  createRainDrops();

  function draw() {
    if (!rainAnimationRunning) return;

    rainCtx.clearRect(0, 0, rainCanvas.width, rainCanvas.height);

    rainCtx.strokeStyle = "rgba(200,220,255,0.5)";
    rainCtx.lineWidth = 1;

    for (let d of rainDrops) {
      rainCtx.beginPath();
      rainCtx.moveTo(d.x, d.y);
      rainCtx.lineTo(d.x, d.y + d.len);
      rainCtx.stroke();

      d.y += d.speed;

      if (d.y > rainCanvas.height) {
        d.y = -20;
        d.x = Math.random() * rainCanvas.width;
      }
    }

    requestAnimationFrame(draw);
  }

  draw();
}

export function stopRain() {
  rainAnimationRunning = false;

  if (rainCtx && rainCanvas) {
    rainCtx.clearRect(0, 0, rainCanvas.width, rainCanvas.height);
  }
}
