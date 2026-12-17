/**
 * effects.js — Todo lo "visual y con física" de la interfaz de Kanto.
 *
 * Contiene:
 *  1. Escena de fondo (cielo, nubes, colinas, pinos, hierba) con parallax.
 *  2. Partículas en <canvas>: hojas que el mouse empuja como viento,
 *     luciérnagas y ráfagas de chispas al hacer clic.
 *  3. Pokéball "juguete": se arrastra, se lanza, rebota (gravedad + rebote).
 *  4. Inclinación 3D de tarjetas con un resorte (spring) real.
 *  5. Transiciones: lanzamiento de Pokéball (login) e iris (logout).
 *
 * Un único bucle requestAnimationFrame mueve todo, para ahorrar recursos.
 */

const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------------ */
/*  Utilidades                                                         */
/* ------------------------------------------------------------------ */
const aleatorio = (min, max) => min + Math.random() * (max - min);
const limitar = (n, min, max) => Math.min(max, Math.max(min, n));

/** SVG de una Pokéball (se reutiliza en el juguete y en la transición). */
export function pokeballSVG(clase = "") {
  return `<svg class="${clase}" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="46" fill="#fff"/>
    <path d="M4 50A46 46 0 0 1 96 50Z" fill="#DC0A2D"/>
    <path d="M14 38A40 40 0 0 1 50 10" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>
    <circle cx="50" cy="50" r="46" fill="none" stroke="#1D1D1D" stroke-width="6"/>
    <path d="M4 50H96" stroke="#1D1D1D" stroke-width="7"/>
    <circle cx="50" cy="50" r="15" fill="#fff" stroke="#1D1D1D" stroke-width="6"/>
    <circle cx="50" cy="50" r="6" fill="#e4e4e4" stroke="#1D1D1D" stroke-width="2"/>
  </svg>`;
}

/* ------------------------------------------------------------------ */
/*  1. ESCENA DE FONDO                                                 */
/* ------------------------------------------------------------------ */
let escenaEl = null;

/** Dibuja un pino como polígono SVG (3 pisos de triángulos + tronco). */
function pino(x, base, alto, ancho, color) {
  const p = (f) => alto * f;
  const a = ancho / 2;
  return `<g fill="${color}">
    <rect x="${x - ancho * 0.06}" y="${base - p(0.16)}" width="${ancho * 0.12}" height="${p(0.16)}"/>
    <path d="M${x} ${base - alto} L${x + a * 0.55} ${base - p(0.62)} H${x + a * 0.3} L${x + a * 0.8} ${base - p(0.34)} H${x + a * 0.5} L${x + a} ${base - p(0.14)} H${x - a} L${x - a * 0.5} ${base - p(0.34)} H${x - a * 0.8} L${x - a * 0.3} ${base - p(0.62)} H${x - a * 0.55} Z"/>
  </g>`;
}

/** Crea una URL de imagen SVG con una hilera de pinos que se repite. */
function bosqueURI(color, escala, semilla) {
  const w = 260 * escala;
  const h = 150 * escala;
  let pinos = "";
  const xs = [20, 70, 118, 170, 222];
  xs.forEach((x, i) => {
    const alto = (70 + ((i * 37 + semilla * 23) % 60)) * escala;
    pinos += pino(x * escala, h, alto, 56 * escala, color);
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${pinos}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Mechón de hierba (3 hojas) como imagen SVG. */
const HIERBA_URI = (() => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="50" viewBox="0 0 60 50">
    <path d="M6 50 Q8 22 2 6 Q16 20 20 50Z" fill="#3E9B3F"/>
    <path d="M18 50 Q22 14 30 0 Q38 16 42 50Z" fill="#5CBF47"/>
    <path d="M40 50 Q44 22 58 8 Q54 28 56 50Z" fill="#3E9B3F"/>
    <path d="M26 50 Q28 26 30 14 Q33 28 34 50Z" fill="#86DC63"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
})();

function generarHierba(contenedor) {
  contenedor.replaceChildren();
  const ancho = window.innerWidth;
  const cantidad = Math.ceil(ancho / 34);
  const frag = document.createDocumentFragment();
  for (let i = 0; i < cantidad; i++) {
    const m = document.createElement("span");
    m.className = "hierba";
    const tam = aleatorio(34, 78);
    m.style.cssText =
      `left:${(i / cantidad) * 100 + aleatorio(-1, 1)}%;width:${tam}px;height:${tam * 0.85}px;` +
      `background-image:${HIERBA_URI};--dur:${aleatorio(2.2, 4.2).toFixed(2)}s;` +
      `--ret:${(-Math.random() * 4).toFixed(2)}s;z-index:${Math.round(tam)}`;
    frag.appendChild(m);
  }
  contenedor.appendChild(frag);
}

function construirEscena(el) {
  escenaEl = el;
  el.innerHTML = `
    <div class="capa" style="--prof:-10"><div class="sol"></div></div>
    <div class="capa" style="--prof:-18">
      <div class="nube n1"></div><div class="nube n2"></div><div class="nube n3"></div>
      <div class="nube n4"></div><div class="nube n5"></div>
    </div>
    <div class="capa" style="--prof:-26">
      <svg class="colinas lejos" viewBox="0 0 1440 300" preserveAspectRatio="none">
        <path d="M0 300V150Q180 40 380 120T760 90T1140 130T1440 70V300Z" fill="#8CCB8A"/>
      </svg>
    </div>
    <div class="capa" style="--prof:-38">
      <div class="bosque b1"></div>
    </div>
    <div class="capa" style="--prof:-52">
      <svg class="colinas cerca" viewBox="0 0 1440 300" preserveAspectRatio="none">
        <path d="M0 300V120Q220 30 460 110T900 80T1440 120V300Z" fill="#5FB35B"/>
      </svg>
      <div class="bosque b2"></div>
    </div>
    <div class="suelo"></div>
    <div class="capa capa-hierba" style="--prof:-70"><div class="hierbas" id="hierbas"></div></div>
  `;
  el.querySelector(".b1").style.backgroundImage = bosqueURI("#4E9E5C", 0.9, 1);
  el.querySelector(".b2").style.backgroundImage = bosqueURI("#2E7D4F", 1.25, 3);
  generarHierba(el.querySelector("#hierbas"));
  let t = null;
  window.addEventListener("resize", () => {
    clearTimeout(t);
    t = setTimeout(() => generarHierba(el.querySelector("#hierbas")), 250);
  });
}

/* ------------------------------------------------------------------ */
/*  2. PARTÍCULAS (hojas, luciérnagas, chispas)                        */
/* ------------------------------------------------------------------ */
let canvas, ctx, dpr = 1, ancho = 0, alto = 0;
const puntero = { x: -999, y: -999, vx: 0, vy: 0, ultX: 0, ultY: 0, ultT: 0 };
const mouse = { tx: 0, ty: 0, x: 0, y: 0 }; // parallax suavizado

const COLORES_HOJA = ["#5CBF47", "#74CB48", "#3E9B3F", "#A7C93A", "#E9C23A"];

class Hoja {
  constructor(inicial) {
    this.reiniciar(inicial);
  }
  reiniciar(inicial) {
    this.x = aleatorio(-40, ancho + 40);
    this.y = inicial ? aleatorio(-20, alto) : aleatorio(-80, -20);
    this.tam = aleatorio(7, 14);
    this.vx = 0;
    this.vy = aleatorio(10, 30);
    this.caida = aleatorio(28, 62); // velocidad de caída "natural"
    this.fase = aleatorio(0, Math.PI * 2);
    this.frec = aleatorio(0.8, 1.8);
    this.rot = aleatorio(0, Math.PI * 2);
    this.color = COLORES_HOJA[(Math.random() * COLORES_HOJA.length) | 0];
  }
  actualizar(dt, t) {
    // Viento del mouse: empuja a las hojas cercanas en la dirección del cursor
    const dx = this.x - puntero.x;
    const dy = this.y - puntero.y;
    const d = Math.hypot(dx, dy);
    if (d < 170) {
      const f = (1 - d / 170) ** 2;
      this.vx += puntero.vx * f * 1.5 * dt;
      this.vy += puntero.vy * f * 1.5 * dt;
    }
    // Balanceo natural + caída hacia su velocidad objetivo (con "arrastre" del aire)
    const objVx = Math.sin(t * this.frec + this.fase) * 26;
    this.vx += (objVx - this.vx) * 1.4 * dt;
    this.vy += (this.caida - this.vy) * 1.1 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot += (this.vx * 0.012 + Math.cos(t * this.frec + this.fase) * 0.9) * dt;
    if (this.y > alto + 30 || this.x < -80 || this.x > ancho + 80) this.reiniciar(false);
  }
  dibujar(c) {
    c.save();
    c.translate(this.x, this.y);
    c.rotate(this.rot);
    c.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(this.rot * 1.3))); // "volteo" 3D
    c.fillStyle = this.color;
    c.beginPath();
    c.moveTo(0, -this.tam);
    c.quadraticCurveTo(this.tam * 0.9, -this.tam * 0.2, 0, this.tam);
    c.quadraticCurveTo(-this.tam * 0.9, -this.tam * 0.2, 0, -this.tam);
    c.fill();
    c.strokeStyle = "rgba(0,60,0,.35)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, -this.tam * 0.8);
    c.lineTo(0, this.tam * 0.9);
    c.stroke();
    c.restore();
  }
}

class Luciernaga {
  constructor() {
    this.x = aleatorio(0, ancho);
    this.y = aleatorio(alto * 0.45, alto * 0.95);
    this.ang = aleatorio(0, Math.PI * 2);
    this.fase = aleatorio(0, 6.28);
  }
  actualizar(dt, t) {
    this.ang += aleatorio(-1.5, 1.5) * dt * 2;
    this.x += Math.cos(this.ang) * 18 * dt;
    this.y += Math.sin(this.ang) * 18 * dt;
    if (this.x < 0) this.x = ancho;
    if (this.x > ancho) this.x = 0;
    this.y = limitar(this.y, alto * 0.4, alto);
    this.brillo = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.2 + this.fase));
  }
  dibujar(c) {
    const g = c.createRadialGradient(this.x, this.y, 0, this.x, this.y, 14);
    g.addColorStop(0, `rgba(255,250,170,${this.brillo})`);
    g.addColorStop(0.4, `rgba(255,230,90,${this.brillo * 0.35})`);
    g.addColorStop(1, "rgba(255,230,90,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(this.x, this.y, 14, 0, Math.PI * 2);
    c.fill();
  }
}

/** Chispa/hoja que sale al hacer clic: tiene gravedad real y se desvanece. */
class Chispa {
  constructor(x, y) {
    const ang = aleatorio(-Math.PI, 0) + aleatorio(-0.4, 0.4);
    const vel = aleatorio(140, 420);
    this.x = x;
    this.y = y;
    this.vx = Math.cos(ang) * vel;
    this.vy = Math.sin(ang) * vel;
    this.vida = 1;
    this.dur = aleatorio(0.7, 1.3);
    this.tam = aleatorio(3, 7);
    this.estrella = Math.random() < 0.6;
    this.color = this.estrella ? (Math.random() < 0.5 ? "#FFF3A0" : "#fff") : COLORES_HOJA[(Math.random() * 5) | 0];
    this.rot = aleatorio(0, 6.28);
    this.vrot = aleatorio(-8, 8);
  }
  actualizar(dt) {
    this.vy += 620 * dt; // gravedad
    this.vx *= 1 - 1.4 * dt; // rozamiento con el aire
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot += this.vrot * dt;
    this.vida -= dt / this.dur;
  }
  dibujar(c) {
    c.save();
    c.globalAlpha = Math.max(0, this.vida);
    c.translate(this.x, this.y);
    c.rotate(this.rot);
    c.fillStyle = this.color;
    if (this.estrella) {
      const r = this.tam;
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 ? r * 0.35 : r;
        const a = (i * Math.PI) / 4;
        c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      c.closePath();
      c.fill();
    } else {
      c.fillRect(-this.tam, -this.tam / 2, this.tam * 2, this.tam);
    }
    c.restore();
  }
}

let hojas = [];
let luciernagas = [];
let chispas = [];

function ajustarCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  ancho = window.innerWidth;
  alto = window.innerHeight;
  canvas.width = Math.round(ancho * dpr);
  canvas.height = Math.round(alto * dpr);
  canvas.style.width = ancho + "px";
  canvas.style.height = alto + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const nHojas = limitar(Math.round((ancho * alto) / 52000), 12, 34);
  while (hojas.length < nHojas) hojas.push(new Hoja(true));
  hojas.length = nHojas;
  const nLuc = ancho < 600 ? 5 : 11;
  while (luciernagas.length < nLuc) luciernagas.push(new Luciernaga());
  luciernagas.length = nLuc;
}

/** Lanza una ráfaga de chispas en (x, y). */
export function rafaga(x, y, n = 16) {
  if (reducido) return;
  for (let i = 0; i < n; i++) chispas.push(new Chispa(x, y));
  if (chispas.length > 160) chispas.splice(0, chispas.length - 160);
}

function seguirPuntero() {
  window.addEventListener(
    "pointermove",
    (e) => {
      const ahora = performance.now();
      const dtp = Math.max(1, ahora - puntero.ultT) / 1000;
      // Velocidad del cursor en px/s, suavizada para que el viento no "parpadee"
      const vx = (e.clientX - puntero.ultX) / dtp;
      const vy = (e.clientY - puntero.ultY) / dtp;
      puntero.vx = puntero.vx * 0.6 + limitar(vx, -2500, 2500) * 0.4;
      puntero.vy = puntero.vy * 0.6 + limitar(vy, -2500, 2500) * 0.4;
      puntero.x = e.clientX;
      puntero.y = e.clientY;
      puntero.ultX = e.clientX;
      puntero.ultY = e.clientY;
      puntero.ultT = ahora;
      mouse.tx = (e.clientX / ancho - 0.5) * 2;
      mouse.ty = (e.clientY / alto - 0.5) * 2;
    },
    { passive: true },
  );

  // Clic en una zona "libre" => ráfaga de chispas
  window.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button, a, input, label, .dex, .api-panel, .topbar, .modal, #tour, .pokeball-toy")) return;
    rafaga(e.clientX, e.clientY);
  });
}

/* ------------------------------------------------------------------ */
/*  3. POKÉBALL CON FÍSICA                                             */
/* ------------------------------------------------------------------ */
const bola = {
  el: null, giro: null,
  R: 28, x: 0, y: 0, vx: 0, vy: 0, ang: 0, av: 0,
  squash: 0, arrastrando: false, offX: 0, offY: 0, muestras: [], inicio: 0, movido: 0,
};
const GRAVEDAD = 2100;
const REBOTE = 0.62;

function iniciarBola(el) {
  bola.el = el;
  el.innerHTML = `<div class="pb-giro">${pokeballSVG()}</div>`;
  bola.giro = el.firstElementChild;
  bola.R = el.offsetWidth ? el.offsetWidth / 2 : 28;
  // Cae desde arriba al cargar la página (demostración de la física)
  bola.x = Math.max(10, window.innerWidth - 110);
  bola.y = -80;
  bola.vx = -120;
  bola.vy = 0;

  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const r = el.getBoundingClientRect();
    bola.arrastrando = true;
    bola.offX = e.clientX - r.left;
    bola.offY = e.clientY - r.top;
    bola.vx = bola.vy = bola.av = 0;
    bola.muestras = [{ t: performance.now(), x: e.clientX, y: e.clientY }];
    bola.inicio = performance.now();
    bola.movido = 0;
    el.classList.add("agarrada");
  });
  el.addEventListener("pointermove", (e) => {
    if (!bola.arrastrando) return;
    const nx = e.clientX - bola.offX;
    const ny = e.clientY - bola.offY;
    bola.movido += Math.hypot(nx - bola.x, ny - bola.y);
    bola.x = nx;
    bola.y = ny;
    const t = performance.now();
    bola.muestras.push({ t, x: e.clientX, y: e.clientY });
    while (bola.muestras.length > 2 && t - bola.muestras[0].t > 90) bola.muestras.shift();
  });
  const soltar = (e) => {
    if (!bola.arrastrando) return;
    bola.arrastrando = false;
    el.classList.remove("agarrada");
    const m = bola.muestras;
    const a = m[0];
    const b = m[m.length - 1];
    const dt = (b.t - a.t) / 1000;
    if (bola.movido < 6 && performance.now() - bola.inicio < 300) {
      // Un toque: la bola salta
      bola.vy = -950;
      bola.vx = aleatorio(-260, 260);
      rafaga(bola.x + bola.R, bola.y + bola.R, 8);
    } else if (dt > 0.005) {
      // Al soltar, la velocidad del gesto se convierte en velocidad de lanzamiento
      bola.vx = limitar((b.x - a.x) / dt, -3600, 3600);
      bola.vy = limitar((b.y - a.y) / dt, -3600, 3600);
    }
  };
  el.addEventListener("pointerup", soltar);
  el.addEventListener("pointercancel", soltar);
}

function actualizarBola(dt) {
  const b = bola;
  if (!b.el) return;
  const D = b.R * 2;
  const suelo = window.innerHeight - D - 6;
  const derecha = window.innerWidth - D;

  if (!b.arrastrando) {
    b.vy += GRAVEDAD * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.y >= suelo) {
      b.y = suelo;
      if (b.vy > 220) b.squash = limitar(b.vy / 2600, 0.08, 0.32);
      b.vy = Math.abs(b.vy) > 170 ? -b.vy * REBOTE : 0;
      b.vx *= Math.pow(0.45, dt * 4); // rozamiento al rodar
      if (Math.abs(b.vx) < 4) b.vx = 0;
    }
    if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy) * REBOTE; }
    if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx) * REBOTE; }
    if (b.x > derecha) { b.x = derecha; b.vx = -Math.abs(b.vx) * REBOTE; }

    const enSuelo = b.y >= suelo - 0.5 && b.vy === 0;
    // En el suelo rueda sin deslizar: velocidad angular = v / radio
    const objetivo = enSuelo ? b.vx / b.R : b.av * 0.995;
    b.av += (objetivo - b.av) * Math.min(1, dt * 12);
    b.ang += b.av * dt;
  } else {
    b.x = limitar(b.x, 0, derecha);
    b.y = limitar(b.y, 0, suelo);
    b.av *= 0.9;
  }
  b.squash *= Math.pow(0.002, dt); // el aplastamiento se recupera rápido
  const sy = 1 - b.squash;
  const sx = 1 + b.squash * 0.9;
  b.el.style.transform = `translate3d(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
  b.giro.style.transform = `rotate(${b.ang.toFixed(3)}rad)`;
  b.el.style.transformOrigin = "50% 100%";
}

/* ------------------------------------------------------------------ */
/*  4. INCLINACIÓN 3D CON RESORTE (tarjetas)                           */
/* ------------------------------------------------------------------ */
// Cada tarjeta guarda su estado; solo las "activas" se integran en el bucle.
const resortes = new Set();
const K = 190; // rigidez del resorte
const C = 11; // amortiguación (menor que el crítico => rebota un poco)

function nuevoEje(valor = 0) {
  return { x: valor, v: 0, obj: valor };
}

/** Activa la inclinación 3D con física de resorte en una tarjeta. */
export function activarInclinacion(el) {
  if (reducido) return;
  const e = { el, rx: nuevoEje(), ry: nuevoEje(), sc: nuevoEje(1), gx: 50, gy: 50 };
  el.addEventListener("pointermove", (ev) => {
    if (ev.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    const px = (ev.clientX - r.left) / r.width; // 0..1
    const py = (ev.clientY - r.top) / r.height;
    e.ry.obj = (px - 0.5) * 22;
    e.rx.obj = -(py - 0.5) * 22;
    e.sc.obj = 1.07;
    e.gx = px * 100;
    e.gy = py * 100;
    resortes.add(e);
  });
  el.addEventListener("pointerleave", () => {
    e.rx.obj = 0;
    e.ry.obj = 0;
    e.sc.obj = 1;
    resortes.add(e); // al soltarla, vuelve con un pequeño "rebote"
  });
}

function integrarResortes(dt) {
  const paso = Math.min(dt, 1 / 30);
  resortes.forEach((e) => {
    let quieto = true;
    for (const eje of [e.rx, e.ry, e.sc]) {
      const a = K * (eje.obj - eje.x) - C * eje.v;
      eje.v += a * paso;
      eje.x += eje.v * paso;
      if (Math.abs(eje.v) > 0.02 || Math.abs(eje.obj - eje.x) > 0.01) quieto = false;
    }
    const s = e.el.style;
    s.setProperty("--rx", e.rx.x.toFixed(2) + "deg");
    s.setProperty("--ry", e.ry.x.toFixed(2) + "deg");
    s.setProperty("--sc", e.sc.x.toFixed(3));
    s.setProperty("--gx", e.gx.toFixed(1) + "%");
    s.setProperty("--gy", e.gy.toFixed(1) + "%");
    if (quieto && e.rx.obj === 0 && e.sc.obj === 1) {
      e.rx.x = e.ry.x = 0;
      e.sc.x = 1;
      s.setProperty("--rx", "0deg");
      s.setProperty("--ry", "0deg");
      s.setProperty("--sc", "1");
      resortes.delete(e);
    }
  });
}

/* ------------------------------------------------------------------ */
/*  5. TRANSICIONES                                                    */
/* ------------------------------------------------------------------ */

/**
 * Lanza una Pokéball en arco, se agita, se abre con un destello y revela
 * la nueva vista. `alMedio` se ejecuta en el pico del destello.
 */
export function lanzarPokeball(alMedio) {
  return new Promise((resolver) => {
    if (reducido) {
      alMedio();
      resolver();
      return;
    }
    const capa = document.createElement("div");
    capa.className = "lanzamiento";
    capa.innerHTML = `<div class="lanz-bola">${pokeballSVG()}</div><div class="lanz-flash"></div>`;
    document.body.appendChild(capa);
    const bolaEl = capa.querySelector(".lanz-bola");
    const flash = capa.querySelector(".lanz-flash");

    const W = window.innerWidth;
    const H = window.innerHeight;
    const x0 = -90, y0 = H * 0.9;
    const x1 = W / 2 - 40, y1 = H / 2 - 40;
    const frames = [];
    const N = 28;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t - Math.sin(Math.PI * t) * H * 0.38; // parábola
      frames.push({
        transform: `translate(${x}px,${y}px) rotate(${t * 1080}deg) scale(${0.5 + 0.7 * t})`,
        offset: t,
      });
    }
    const base = `translate(${x1}px,${y1}px) scale(1.2)`;

    bolaEl
      .animate(frames, { duration: 950, easing: "cubic-bezier(.35,.1,.55,1)", fill: "forwards" })
      .finished.then(() =>
        bolaEl.animate(
          [
            { transform: `${base} rotate(0deg)` },
            { transform: `${base} rotate(-24deg)` },
            { transform: `${base} rotate(20deg)` },
            { transform: `${base} rotate(-12deg)` },
            { transform: `${base} rotate(0deg) scale(1.28)` },
          ],
          { duration: 650, easing: "ease-in-out", fill: "forwards" },
        ).finished,
      )
      .then(() => {
        rafaga(W / 2, H / 2, 28);
        return flash.animate(
          [
            { opacity: 0, transform: "scale(.1)" },
            { opacity: 1, transform: "scale(3.2)" },
          ],
          { duration: 480, easing: "ease-in", fill: "forwards" },
        ).finished;
      })
      .then(() => {
        bolaEl.remove();
        alMedio();
        return capa.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 650,
          easing: "ease-out",
          fill: "forwards",
        }).finished;
      })
      .then(() => {
        capa.remove();
        resolver();
      });
  });
}

/** Transición "iris" (círculo que se cierra y se abre) para cerrar sesión. */
export function transicionIris(alMedio) {
  return new Promise((resolver) => {
    if (reducido) {
      alMedio();
      resolver();
      return;
    }
    const iris = document.createElement("div");
    iris.className = "iris";
    document.body.appendChild(iris);
    iris
      .animate(
        [{ width: "170vmax", height: "170vmax" }, { width: "0vmax", height: "0vmax" }],
        { duration: 520, easing: "cubic-bezier(.6,0,.9,.5)", fill: "forwards" },
      )
      .finished.then(() => {
        alMedio();
        return iris.animate(
          [{ width: "0vmax", height: "0vmax" }, { width: "170vmax", height: "170vmax" }],
          { duration: 620, easing: "cubic-bezier(.2,.6,.3,1)", fill: "forwards" },
        ).finished;
      })
      .then(() => {
        iris.remove();
        resolver();
      });
  });
}

/* ------------------------------------------------------------------ */
/*  BUCLE PRINCIPAL                                                    */
/* ------------------------------------------------------------------ */
let ultimo = 0;
function bucle(ahora) {
  const dt = Math.min(0.05, (ahora - ultimo) / 1000 || 0.016);
  ultimo = ahora;
  const t = ahora / 1000;

  // Parallax suavizado del fondo
  mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 4);
  mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 4);
  if (escenaEl) {
    escenaEl.style.setProperty("--mx", mouse.x.toFixed(3));
    escenaEl.style.setProperty("--my", mouse.y.toFixed(3));
  }
  // El viento del cursor se apaga solo si el mouse se queda quieto
  puntero.vx *= Math.pow(0.02, dt);
  puntero.vy *= Math.pow(0.02, dt);

  // Partículas
  if (!reducido) {
    ctx.clearRect(0, 0, ancho, alto);
    luciernagas.forEach((l) => { l.actualizar(dt, t); l.dibujar(ctx); });
    hojas.forEach((h) => { h.actualizar(dt, t); h.dibujar(ctx); });
    for (let i = chispas.length - 1; i >= 0; i--) {
      const c = chispas[i];
      c.actualizar(dt);
      if (c.vida <= 0) chispas.splice(i, 1);
      else c.dibujar(ctx);
    }
  }

  actualizarBola(dt);
  integrarResortes(dt);
  requestAnimationFrame(bucle);
}

/** Punto de entrada: arranca todos los efectos. */
export function iniciarEfectos({ escena, lienzo, pokeball }) {
  canvas = lienzo;
  ctx = canvas.getContext("2d");
  construirEscena(escena);
  ajustarCanvas();
  window.addEventListener("resize", ajustarCanvas);
  seguirPuntero();
  iniciarBola(pokeball);
  requestAnimationFrame(bucle);
}
