/**
 * tutorial.js — Mini tutorial guiado con un personaje de Pokémon.
 *
 * Cómo funciona:
 *  - Cada "paso" apunta a un elemento de la página (por selector CSS).
 *  - Se oscurece la pantalla dejando un "foco" (spotlight) sobre el elemento.
 *  - Una burbuja de diálogo con la imagen del Profesor aparece al lado y una
 *    flecha apunta hacia el elemento explicado.
 *  - Un clic (en la burbuja o en la pantalla) pasa al siguiente paso.
 *    Si el texto aún se está "escribiendo", el primer clic lo completa.
 *  - El botón "Saltar tutorial" (o la tecla Esc) lo cierra en cualquier momento.
 *
 * Uso:
 *    const tutorial = crearTutorial();
 *    tutorial.iniciar(pasos, { alTerminar: (motivo) => ... });
 *
 * Un paso es un objeto:
 *    { selector: "#btn-logout",       // elemento a señalar (opcional)
 *      texto: "Texto o función(ctx)", // lo que dice el Profesor
 *      antes: () => {...} }           // se ejecuta antes de mostrar el paso
 */

const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const limitar = (n, min, max) => Math.min(max, Math.max(min, n));

export function crearTutorial() {
  /* ---------- Construcción del DOM (una sola vez) ---------- */
  const raiz = document.createElement("div");
  raiz.id = "tour";
  raiz.hidden = true;
  raiz.innerHTML = `
    <div class="tour-escudo"></div>
    <div class="tour-foco"></div>
    <div class="tour-caminante" aria-hidden="true"><span class="tour-admira">!</span></div>
    <div class="tour-burbuja" role="dialog" aria-label="Tutorial">
      <span class="tour-flecha"></span>
      <div class="tour-guia" aria-hidden="true"><div class="tour-retrato"></div></div>
      <div class="tour-cuerpo">
        <div class="tour-nombre">Prof. Oak</div>
        <p class="tour-texto" aria-hidden="true"><span class="escrito"></span><span class="resto"></span></p>
        <p class="sr-only tour-lector" aria-live="polite"></p>
        <div class="tour-pie">
          <div class="tour-puntos" aria-hidden="true"></div>
          <button type="button" class="tour-saltar">Saltar tutorial</button>
          <button type="button" class="tour-sig">Siguiente <b>▶</b></button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(raiz);

  const escudo = raiz.querySelector(".tour-escudo");
  const foco = raiz.querySelector(".tour-foco");
  const caminante = raiz.querySelector(".tour-caminante");
  const burbuja = raiz.querySelector(".tour-burbuja");
  const flecha = raiz.querySelector(".tour-flecha");
  const retrato = raiz.querySelector(".tour-guia");
  const escrito = raiz.querySelector(".escrito");
  const resto = raiz.querySelector(".resto");
  const lector = raiz.querySelector(".tour-lector");
  const puntosEl = raiz.querySelector(".tour-puntos");
  const btnSaltar = raiz.querySelector(".tour-saltar");
  const btnSig = raiz.querySelector(".tour-sig");

  /* ---------- Estado ---------- */
  let pasos = [];
  let indice = 0;
  let activo = false;
  let escribiendo = false;
  let ocupado = false; // true mientras se prepara un paso (ignora clics)
  let temporizador = null;
  let textoActual = "";
  let alTerminar = null;
  let contexto = {};
  let focoPrevio = null;
  let objetivoEl = null;
  let primeraVez = true;

  /* ---------- Máquina de escribir ---------- */
  function escribir(texto) {
    clearInterval(temporizador);
    textoActual = texto;
    lector.textContent = texto;
    if (reducido) {
      escrito.textContent = texto;
      resto.textContent = "";
      terminarEscritura();
      return;
    }
    // "escrito" es visible y "resto" es invisible pero ocupa espacio: así la
    // burbuja no cambia de tamaño mientras se escribe.
    escrito.textContent = "";
    resto.textContent = texto;
    escribiendo = true;
    retrato.classList.add("habla");
    btnSig.classList.remove("listo");
    let n = 0;
    temporizador = setInterval(() => {
      n = Math.min(texto.length, n + 1);
      escrito.textContent = texto.slice(0, n);
      resto.textContent = texto.slice(n);
      if (n >= texto.length) terminarEscritura();
    }, 20);
  }

  function terminarEscritura() {
    clearInterval(temporizador);
    escrito.textContent = textoActual;
    resto.textContent = "";
    escribiendo = false;
    retrato.classList.remove("habla");
    btnSig.classList.add("listo");
  }

  /* ---------- Posicionamiento de burbuja + flecha ---------- */
  function medirObjetivo() {
    if (!objetivoEl || !objetivoEl.isConnected) return null;
    const r = objetivoEl.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return null;
    return r;
  }

  function colocar(animar = true) {
    const r = medirObjetivo();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margen = 12;
    const hueco = 24; // separación entre el objetivo y la burbuja (aquí vive la flecha)

    burbuja.classList.toggle("sin-anim", !animar);
    foco.classList.toggle("sin-anim", !animar);
    foco.classList.toggle("vacio", !r);

    // --- Foco (spotlight) ---
    if (r) {
      const pad = r.width > 500 || r.height > 300 ? 10 : 8;
      const radio = parseFloat(getComputedStyle(objetivoEl).borderTopLeftRadius) || 0;
      foco.style.cssText =
        `top:${r.top - pad}px;left:${r.left - pad}px;width:${r.width + pad * 2}px;` +
        `height:${r.height + pad * 2}px;border-radius:${radio + pad}px;opacity:1`;
    } else {
      // Sin objetivo: foco diminuto en el centro => solo oscurece la pantalla
      foco.style.cssText = `top:${vh / 2}px;left:${vw / 2}px;width:0;height:0;border-radius:50%;opacity:1`;
    }

    const bw = burbuja.offsetWidth;
    const bh = burbuja.offsetHeight;

    if (!r) {
      burbuja.style.left = `${(vw - bw) / 2}px`;
      burbuja.style.top = `${(vh - bh) / 2}px`;
      burbuja.dataset.lado = "ninguno";
      return;
    }

    const espacio = {
      abajo: vh - r.bottom - margen,
      arriba: r.top - margen,
      derecha: vw - r.right - margen,
      izquierda: r.left - margen,
    };
    const cabe = {
      abajo: espacio.abajo >= bh + hueco,
      arriba: espacio.arriba >= bh + hueco,
      derecha: espacio.derecha >= bw + hueco,
      izquierda: espacio.izquierda >= bw + hueco,
    };
    // Orden de preferencia; si ninguno cabe, se usa el lado con más espacio
    let lado = ["abajo", "arriba", "derecha", "izquierda"].find((l) => cabe[l]);
    if (!lado) {
      lado = Object.keys(espacio).sort((a, b) => espacio[b] - espacio[a])[0];
    }

    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let x, y;
    if (lado === "abajo") { x = cx - bw / 2; y = r.bottom + hueco; }
    if (lado === "arriba") { x = cx - bw / 2; y = r.top - hueco - bh; }
    if (lado === "derecha") { x = r.right + hueco; y = cy - bh / 2; }
    if (lado === "izquierda") { x = r.left - hueco - bw; y = cy - bh / 2; }
    x = limitar(x, margen, Math.max(margen, vw - bw - margen));
    y = limitar(y, margen, Math.max(margen, vh - bh - margen));

    burbuja.style.left = `${x}px`;
    burbuja.style.top = `${y}px`;
    burbuja.dataset.lado = lado;

    // La flecha se desliza por el borde de la burbuja hasta quedar frente al objetivo
    if (lado === "abajo" || lado === "arriba") {
      flecha.style.left = `${limitar(cx - x, 34, bw - 34)}px`;
      flecha.style.top = "";
    } else {
      flecha.style.top = `${limitar(cy - y, 34, bh - 34)}px`;
      flecha.style.left = "";
    }
  }

  /* ---------- Mostrar un paso ---------- */
  async function mostrarPaso(i) {
    ocupado = true;
    indice = i;
    const paso = pasos[i];
    const ultimo = i === pasos.length - 1;

    burbuja.classList.remove("visible");
    btnSig.classList.remove("listo"); // se vuelve a marcar cuando termine de escribir
    if (paso.antes) await paso.antes(contexto);

    objetivoEl = paso.selector ? document.querySelector(paso.selector) : null;
    if (objetivoEl && !medirObjetivo()) objetivoEl = null; // oculto => paso "centrado"

    // Si el objetivo no está completamente a la vista, se desplaza hasta él
    if (objetivoEl) {
      const r = objetivoEl.getBoundingClientRect();
      if (r.top < 70 || r.bottom > window.innerHeight - 40) {
        objetivoEl.scrollIntoView({ block: "center", behavior: reducido ? "auto" : "smooth" });
        await esperar(reducido ? 0 : 450);
      }
    }

    // Se escribe el texto invisible para medir la burbuja con su tamaño final
    const texto = typeof paso.texto === "function" ? paso.texto(contexto) : paso.texto;
    escrito.textContent = "";
    resto.textContent = texto;
    btnSig.innerHTML = ultimo ? "¡Entendido! <b>✔</b>" : "Siguiente <b>▶</b>";
    btnSaltar.hidden = ultimo;
    puntosEl.replaceChildren(
      ...pasos.map((_, k) => {
        const p = document.createElement("i");
        if (k === i) p.className = "on";
        else if (k < i) p.className = "hecho";
        return p;
      }),
    );

    colocar(primeraVez);
    // Reinicia la animación de "pop" de la burbuja
    void burbuja.offsetWidth;
    burbuja.classList.add("visible");
    primeraVez = false;
    escribir(texto);
    ocupado = false;
  }

  /* ---------- Entrada del personaje (primer paso) ---------- */
  async function entradaPersonaje() {
    if (reducido) return;
    burbuja.classList.remove("visible");
    foco.style.cssText = "top:50%;left:50%;width:0;height:0;opacity:1";
    const vw = window.innerWidth;
    const destino = Math.max(40, vw / 2 - 27);
    caminante.hidden = false;
    caminante.classList.add("camina");
    const anim = caminante.animate(
      [{ left: "-70px" }, { left: `${destino}px` }],
      { duration: 1500, easing: "linear", fill: "forwards" },
    );
    await anim.finished.catch(() => {});
    caminante.classList.remove("camina");
    caminante.classList.add("admira"); // aparece el "!" sobre su cabeza
    await esperar(650);
    caminante.hidden = true;
    caminante.classList.remove("admira");
    caminante.getAnimations().forEach((a) => a.cancel());
  }

  /* ---------- Controles ---------- */
  function siguiente() {
    if (!activo || ocupado) return;
    if (escribiendo) {
      terminarEscritura(); // el primer clic completa el texto
      return;
    }
    if (indice >= pasos.length - 1) cerrar("fin");
    else mostrarPaso(indice + 1);
  }

  function anterior() {
    if (!activo || ocupado || indice === 0) return;
    mostrarPaso(indice - 1);
  }

  function cerrar(motivo) {
    if (!activo) return;
    activo = false;
    clearInterval(temporizador);
    burbuja.classList.remove("visible");
    foco.style.opacity = "0";
    raiz.classList.add("saliendo");
    setTimeout(() => {
      raiz.hidden = true;
      raiz.classList.remove("saliendo");
      caminante.hidden = true;
    }, reducido ? 0 : 280);
    document.removeEventListener("keydown", teclas, true);
    window.removeEventListener("resize", reajustar);
    window.removeEventListener("scroll", reajustar, true);
    if (focoPrevio && focoPrevio.focus) focoPrevio.focus({ preventScroll: true });
    if (alTerminar) alTerminar(motivo);
  }

  function teclas(e) {
    if (!activo) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      cerrar("saltado");
    } else if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
      // Si el foco está en "Saltar", Enter/Espacio deben activarlo a él
      if (e.target === btnSaltar) return;
      e.preventDefault();
      e.stopPropagation();
      siguiente();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      anterior();
    } else if (e.key === "Tab") {
      // Mantiene el foco dentro de la burbuja
      const lista = [btnSaltar, btnSig].filter((b) => !b.hidden);
      const pos = lista.indexOf(document.activeElement);
      e.preventDefault();
      lista[(pos + (e.shiftKey ? lista.length - 1 : 1)) % lista.length].focus();
    }
  }

  let rafPendiente = false;
  function reajustar() {
    if (!activo || ocupado || rafPendiente) return;
    rafPendiente = true;
    requestAnimationFrame(() => {
      rafPendiente = false;
      colocar(false);
    });
  }

  escudo.addEventListener("click", siguiente);
  burbuja.addEventListener("click", (e) => {
    if (e.target.closest(".tour-saltar")) return;
    siguiente();
  });
  btnSaltar.addEventListener("click", (e) => {
    e.stopPropagation();
    cerrar("saltado");
  });

  /* ---------- API pública ---------- */
  async function iniciar(listaPasos, opciones = {}) {
    if (activo || !listaPasos.length) return;
    pasos = listaPasos;
    alTerminar = opciones.alTerminar || null;
    contexto = opciones.contexto || {};
    activo = true;
    primeraVez = true;
    focoPrevio = document.activeElement;
    raiz.hidden = false;
    caminante.hidden = true;
    raiz.classList.remove("saliendo");
    document.addEventListener("keydown", teclas, true);
    window.addEventListener("resize", reajustar);
    window.addEventListener("scroll", reajustar, true);
    ocupado = true;
    await entradaPersonaje();
    if (!activo) return;
    await mostrarPaso(0);
    btnSig.focus({ preventScroll: true });
  }

  return { iniciar, cerrar: () => cerrar("cerrado"), get activo() { return activo; } };
}
