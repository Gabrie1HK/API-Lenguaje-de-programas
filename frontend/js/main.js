/**
 * main.js — Orquesta la interfaz: vistas, formularios, tarjetas, tutorial.
 *
 * Archivos del frontend:
 *   js/auth.js      -> habla con el backend (registro / login / sesión)
 *   js/api.js       -> habla con PokéAPI (lista y búsqueda)
 *   js/effects.js   -> fondo, partículas, física y transiciones
 *   js/tutorial.js  -> tutorial guiado con el Profesor
 *   js/main.js      -> este archivo: conecta todo lo anterior con el HTML
 */
import {
  registrarUsuario,
  iniciarSesion,
  obtenerSesion,
  cerrarSesion,
} from "./auth.js";
import { obtenerListaInicial, buscarPokemonEnTiempoReal } from "./api.js";
import {
  iniciarEfectos,
  activarInclinacion,
  lanzarPokeball,
  transicionIris,
  rafaga,
} from "./effects.js";
import { crearTutorial } from "./tutorial.js";

/* ------------------------------------------------------------------ */
/*  Referencias al DOM                                                 */
/* ------------------------------------------------------------------ */
const $ = (id) => document.getElementById(id);
const vistaAuth = $("vista-auth");
const vistaPrincipal = $("vista-principal");
const dex = $("dex");
const mensajeEstado = $("mensaje-estado");
const saludoUsuario = $("saludo-usuario");
const emailUsuario = $("email-usuario");
const avatarUsuario = $("avatar-usuario");
const formLogin = $("form-login");
const formRegister = $("form-register");
const tabLogin = $("tab-login");
const tabRegister = $("tab-register");
const tabs = document.querySelector(".tabs");
const buscador = $("buscador-pokemon");
const btnRecargar = $("btn-recargar");
const btnSalvaje = $("btn-salvaje");
const btnAyuda = $("btn-ayuda");
const contenedorApi = $("contenedor-api");
const contador = $("contador-resultados");
const modal = $("modal-pokemon");

const DEBOUNCE_MS = 300;
const LIMITE_INICIAL = 20;
const TOTAL_KANTO = 151;

let debounceId = null;
let secuenciaBusqueda = 0;

/* ------------------------------------------------------------------ */
/*  Datos de apoyo: tipos (colores oficiales del kit) y estadísticas   */
/* ------------------------------------------------------------------ */
const TIPOS = {
  normal: ["Normal", "#AAA67F"], fire: ["Fuego", "#F57D31"], water: ["Agua", "#6493EB"],
  electric: ["Eléctrico", "#F9CF30"], grass: ["Planta", "#74CB48"], ice: ["Hielo", "#9AD6DF"],
  fighting: ["Lucha", "#C12239"], poison: ["Veneno", "#A43E9E"], ground: ["Tierra", "#DEC16B"],
  flying: ["Volador", "#A891EC"], psychic: ["Psíquico", "#FB5584"], bug: ["Bicho", "#A7B723"],
  rock: ["Roca", "#B69E31"], ghost: ["Fantasma", "#70559B"], dragon: ["Dragón", "#7037FF"],
  dark: ["Siniestro", "#75574C"], steel: ["Acero", "#B7B9D0"], fairy: ["Hada", "#E69EAC"],
};
const STATS_ES = {
  hp: "PS", attack: "Ataque", defense: "Defensa",
  "special-attack": "At. esp.", "special-defense": "Def. esp.", speed: "Velocidad",
};

function infoTipo(tipo) {
  return TIPOS[tipo] || [tipo || "???", "#AAA67F"];
}

/** Texto blanco u oscuro según el brillo del color de fondo. */
function colorTexto(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 170 ? "#1D1D1D" : "#fff";
}

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/* ------------------------------------------------------------------ */
/*  Almacenamiento (solo para recordar qué tutoriales ya se vieron)    */
/* ------------------------------------------------------------------ */
function leerFlag(clave) {
  try { return localStorage.getItem(clave) === "1"; } catch { return false; }
}
function guardarFlag(clave) {
  try { localStorage.setItem(clave, "1"); } catch { /* sin acceso: se ignora */ }
}

/* ------------------------------------------------------------------ */
/*  Estado visual de la Pokédex (luces y lente)                        */
/* ------------------------------------------------------------------ */
let tDex = null;
/** estado: "reposo" | "carga" | "error" | "exito". */
function estadoDex(estado, volverMs = 0) {
  dex.dataset.estado = estado;
  clearTimeout(tDex);
  if (volverMs) tDex = setTimeout(() => (dex.dataset.estado = "reposo"), volverMs);
  if (estado === "error") {
    dex.classList.remove("sacude");
    void dex.offsetWidth; // reinicia la animación
    dex.classList.add("sacude");
  }
}

/* ------------------------------------------------------------------ */
/*  Mensajes y pestañas                                                */
/* ------------------------------------------------------------------ */
function mostrarMensaje(texto, tipo = "info") {
  if (!texto) {
    mensajeEstado.textContent = "";
    mensajeEstado.hidden = true;
    return;
  }
  mensajeEstado.textContent = texto;
  mensajeEstado.className = `alerta ${tipo}`;
  mensajeEstado.hidden = false;
}

function cambiarPestana(vista) {
  const esLogin = vista === "login";
  formLogin.hidden = !esLogin;
  formRegister.hidden = esLogin;
  tabLogin.classList.toggle("active", esLogin);
  tabRegister.classList.toggle("active", !esLogin);
  tabLogin.setAttribute("aria-selected", String(esLogin));
  tabRegister.setAttribute("aria-selected", String(!esLogin));
  tabs.dataset.activa = vista; // el indicador deslizante se mueve con CSS
  dex.dataset.activa = vista;
  mostrarMensaje("");
}

/* ------------------------------------------------------------------ */
/*  Extras del formulario: ver contraseña, fuerza y coincidencia       */
/* ------------------------------------------------------------------ */
document.querySelectorAll(".pw-toggle").forEach((boton) => {
  boton.addEventListener("click", () => {
    const input = boton.parentElement.querySelector("input");
    const mostrar = input.type === "password";
    input.type = mostrar ? "text" : "password";
    boton.textContent = mostrar ? "Ocultar" : "Ver";
    boton.setAttribute("aria-pressed", String(mostrar));
    boton.setAttribute("aria-label", mostrar ? "Ocultar contraseña" : "Mostrar contraseña");
  });
});

/** Puntúa la contraseña de 0 a 4 (solo orientativo; el servidor valida). */
function nivelPassword(pw) {
  if (!pw) return 0;
  let puntos = 0;
  if (pw.length >= 6) puntos++;
  if (pw.length >= 10) puntos++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) puntos++;
  if (/\d/.test(pw)) puntos++;
  if (/[^A-Za-z0-9]/.test(pw)) puntos++;
  return Math.max(1, Math.min(4, Math.round((puntos * 4) / 5)));
}
const ETIQUETAS_FUERZA = ["", "Débil", "Regular", "Buena", "¡Fuerte!"];

const regPassword = $("reg-password");
const regConfirm = $("reg-confirm");
const regFuerza = $("reg-fuerza");
const regFuerzaTexto = $("reg-fuerza-texto");
const regCoincide = $("reg-coincide");

function actualizarFuerza() {
  const nivel = nivelPassword(regPassword.value);
  regFuerza.dataset.nivel = nivel;
  regFuerzaTexto.textContent = ETIQUETAS_FUERZA[nivel];
}
function actualizarCoincidencia() {
  if (!regConfirm.value) {
    regCoincide.textContent = "";
    regCoincide.className = "coincide";
    return;
  }
  const ok = regConfirm.value === regPassword.value;
  regCoincide.textContent = ok ? "✔ Las contraseñas coinciden" : "✖ Las contraseñas no coinciden";
  regCoincide.className = `coincide ${ok ? "ok" : "mal"}`;
}
regPassword.addEventListener("input", () => { actualizarFuerza(); actualizarCoincidencia(); });
regConfirm.addEventListener("input", actualizarCoincidencia);

// La lente brilla más mientras el usuario escribe
dex.addEventListener("focusin", (e) => { if (e.target.matches("input")) dex.dataset.foco = "1"; });
dex.addEventListener("focusout", () => { delete dex.dataset.foco; });
// Si el navegador rechaza un campo (vacío, correo inválido...) la Pokédex se sacude
[formLogin, formRegister].forEach((f) =>
  f.addEventListener("invalid", () => estadoDex("error", 900), true),
);

/* ------------------------------------------------------------------ */
/*  Tarjeta de usuario y avatar                                        */
/* ------------------------------------------------------------------ */
// Retratos del sprite sheet que se usan como avatar (el 9 es el Profesor)
const AVATARES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15];

function avatarDe(usuario) {
  const base = String(usuario.email || usuario.nombre || "x");
  let hash = Number(usuario.id) || 0;
  for (let i = 0; i < base.length; i++) hash = (hash * 31 + base.charCodeAt(i)) >>> 0;
  const n = AVATARES[hash % AVATARES.length];
  avatarUsuario.style.setProperty("--ac", n % 4);
  avatarUsuario.style.setProperty("--af", Math.floor(n / 4));
}

/* ------------------------------------------------------------------ */
/*  Resultados de la API: carga, errores y tarjetas                    */
/* ------------------------------------------------------------------ */
function mostrarEstadoContenedor(texto, tipo = "info") {
  contenedorApi.replaceChildren();
  contador.textContent = "";
  const aviso = document.createElement("p");
  aviso.className = `alerta ${tipo} aviso-grid`;
  aviso.textContent = texto;
  contenedorApi.appendChild(aviso);
}

function mostrarCarga(texto) {
  contenedorApi.replaceChildren();
  contador.textContent = "";
  const caja = document.createElement("div");
  caja.className = "cargando";
  const bola = document.createElement("span");
  bola.className = "bola-carga";
  const p = document.createElement("p");
  p.textContent = texto;
  caja.append(bola, p);
  contenedorApi.appendChild(caja);
}

/** Construye la tarjeta de un Pokémon (sin innerHTML: los datos van como texto). */
function crearTarjeta(pokemon, indice) {
  const [, colorPrincipal] = infoTipo(pokemon.tipos[0]);
  const tarjeta = document.createElement("article");
  tarjeta.className = "poke-card";
  tarjeta.tabIndex = 0;
  tarjeta.setAttribute("role", "button");
  tarjeta.setAttribute("aria-label", `Ver detalles de ${pokemon.nombre}`);
  tarjeta.style.setProperty("--tipo", colorPrincipal);
  tarjeta.style.setProperty("--i", indice);

  const arte = document.createElement("div");
  arte.className = "poke-arte";

  const id = document.createElement("span");
  id.className = "poke-id";
  id.textContent = `#${String(pokemon.id).padStart(3, "0")}`;

  const halo = document.createElement("span");
  halo.className = "poke-halo";

  arte.append(halo, id);

  if (pokemon.imagen) {
    const imagen = document.createElement("img");
    // Mientras carga se ve como una silueta ("¿Quién es ese Pokémon?")
    imagen.addEventListener("load", () => imagen.classList.add("revelada"));
    imagen.addEventListener("error", () => imagen.classList.add("revelada"));
    imagen.alt = `Imagen de ${pokemon.nombre}`;
    imagen.loading = "lazy";
    imagen.width = 120;
    imagen.height = 120;
    imagen.draggable = false;
    imagen.src = pokemon.imagen;
    arte.appendChild(imagen);
  }

  const base = document.createElement("div");
  base.className = "poke-base";
  const nombre = document.createElement("h3");
  nombre.className = "poke-name";
  nombre.textContent = pokemon.nombre;
  base.append(nombre, crearInsignias(pokemon.tipos));

  const brillo = document.createElement("span");
  brillo.className = "brillo";
  brillo.setAttribute("aria-hidden", "true");

  tarjeta.append(arte, base, brillo);

  tarjeta.addEventListener("click", () => abrirModal(pokemon, tarjeta));
  tarjeta.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      abrirModal(pokemon, tarjeta);
    }
  });
  activarInclinacion(tarjeta); // inclinación 3D con resorte
  return tarjeta;
}

function crearInsignias(tipos) {
  const caja = document.createElement("div");
  caja.className = "poke-types";
  tipos.forEach((tipo) => {
    const [etiqueta, color] = infoTipo(tipo);
    const insignia = document.createElement("span");
    insignia.className = "type-badge";
    insignia.textContent = etiqueta;
    insignia.style.background = color;
    insignia.style.color = colorTexto(color);
    caja.appendChild(insignia);
  });
  return caja;
}

function renderizarPokemon(lista, { salvaje = false } = {}) {
  contenedorApi.replaceChildren();
  if (lista.length === 0) {
    mostrarEstadoContenedor("No hay Pokémon para mostrar.", "info");
    return;
  }
  contador.textContent = lista.length === 1 ? "1 resultado" : `${lista.length} Pokémon`;
  if (salvaje) {
    const aviso = document.createElement("p");
    aviso.className = "encuentro";
    aviso.textContent = `¡Un ${cap(lista[0].nombre)} salvaje apareció!`;
    contenedorApi.appendChild(aviso);
  }
  lista.forEach((p, i) => contenedorApi.appendChild(crearTarjeta(p, i)));
  if (salvaje) {
    requestAnimationFrame(() => {
      const r = contenedorApi.querySelector(".poke-card")?.getBoundingClientRect();
      if (r) rafaga(r.left + r.width / 2, r.top + r.height / 2, 26);
    });
  }
}

/* ------------------------------------------------------------------ */
/*  Ficha de detalle (modal)                                           */
/* ------------------------------------------------------------------ */
let focoAntesModal = null;

function abrirModal(pokemon, origen) {
  const [, color] = infoTipo(pokemon.tipos[0]);
  modal.style.setProperty("--tipo", color);
  $("modal-num").textContent = `Nº ${String(pokemon.id).padStart(3, "0")}`;
  $("modal-nombre").textContent = pokemon.nombre;
  $("modal-altura").textContent = pokemon.altura != null ? `${pokemon.altura.toFixed(1)} m` : "—";
  $("modal-peso").textContent = pokemon.peso != null ? `${pokemon.peso.toFixed(1)} kg` : "—";

  const tipos = $("modal-tipos");
  tipos.replaceChildren(...crearInsignias(pokemon.tipos).children);

  const arte = $("modal-arte");
  arte.replaceChildren();
  if (pokemon.imagen) {
    const img = document.createElement("img");
    img.src = pokemon.imagen;
    img.alt = `Arte oficial de ${pokemon.nombre}`;
    img.draggable = false;
    arte.appendChild(img);
  }

  const stats = $("modal-stats");
  stats.replaceChildren();
  const rellenos = [];
  pokemon.stats.forEach((s) => {
    const fila = document.createElement("div");
    fila.className = "stat-fila";
    const etq = document.createElement("span");
    etq.className = "stat-etq";
    etq.textContent = STATS_ES[s.nombre] || s.nombre;
    const val = document.createElement("span");
    val.className = "stat-val";
    val.textContent = s.valor;
    const barra = document.createElement("div");
    barra.className = "stat-bar";
    const relleno = document.createElement("div");
    relleno.className = "stat-fill";
    relleno.dataset.nivel = s.valor >= 100 ? "alto" : s.valor >= 60 ? "medio" : "bajo";
    barra.appendChild(relleno);
    fila.append(etq, val, barra);
    stats.appendChild(fila);
    rellenos.push([relleno, s.valor]);
  });

  focoAntesModal = origen || document.activeElement;
  modal.hidden = false;
  document.body.classList.add("modal-abierto");
  modal.classList.remove("cerrando");
  // Dos frames después se asigna el ancho para que la barra "se llene" animada
  requestAnimationFrame(() =>
    requestAnimationFrame(() =>
      rellenos.forEach(([el, v], k) => {
        el.style.transitionDelay = `${0.25 + k * 0.07}s`;
        el.style.width = `${Math.min(100, Math.round((v / 180) * 100))}%`;
      }),
    ),
  );
  modal.querySelector(".modal-cerrar").focus({ preventScroll: true });
}

function cerrarModal() {
  if (modal.hidden) return;
  modal.classList.add("cerrando");
  setTimeout(() => {
    modal.hidden = true;
    modal.classList.remove("cerrando");
    document.body.classList.remove("modal-abierto");
    if (focoAntesModal && focoAntesModal.isConnected) focoAntesModal.focus({ preventScroll: true });
  }, 220);
}
modal.addEventListener("click", (e) => { if (e.target.closest("[data-cerrar]")) cerrarModal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarModal(); });

/* ------------------------------------------------------------------ */
/*  Carga y búsqueda en PokéAPI                                        */
/* ------------------------------------------------------------------ */
// La "secuencia" descarta respuestas viejas si el usuario ya pidió otra cosa.
async function cargarPokemonInicial() {
  const secuencia = ++secuenciaBusqueda;
  btnRecargar.disabled = true;
  mostrarCarga("Cargando Pokémon...");
  try {
    const lista = await obtenerListaInicial(LIMITE_INICIAL);
    if (secuencia !== secuenciaBusqueda) return;
    renderizarPokemon(lista);
  } catch (error) {
    if (secuencia !== secuenciaBusqueda) return;
    mostrarEstadoContenedor(error.message, "error");
  } finally {
    if (secuencia === secuenciaBusqueda) btnRecargar.disabled = false;
  }
}

async function ejecutarBusqueda(termino, opciones = {}) {
  const secuencia = ++secuenciaBusqueda;
  btnRecargar.disabled = false; // una búsqueda reemplaza cualquier carga en curso
  mostrarCarga(opciones.textoCarga || `Buscando "${termino}"...`);
  try {
    const lista = await buscarPokemonEnTiempoReal(termino);
    if (secuencia !== secuenciaBusqueda) return;
    renderizarPokemon(lista, opciones);
  } catch (error) {
    if (secuencia !== secuenciaBusqueda) return;
    mostrarEstadoContenedor(error.message, "error");
  }
}

/** Botón "¡Pokémon salvaje!": uno al azar de los 151 de Kanto. */
function pokemonSalvaje() {
  clearTimeout(debounceId);
  buscador.value = "";
  const id = 1 + Math.floor(Math.random() * TOTAL_KANTO);
  ejecutarBusqueda(String(id), {
    salvaje: true,
    textoCarga: "La hierba alta se mueve...",
  });
}

/* ------------------------------------------------------------------ */
/*  Cambio de vista según haya sesión                                  */
/* ------------------------------------------------------------------ */
/** Devuelve la promesa de la carga inicial (o null si no hay sesión). */
function actualizarVista() {
  const usuario = obtenerSesion();
  document.body.dataset.vista = usuario ? "principal" : "auth";
  if (usuario) {
    vistaAuth.hidden = true;
    vistaPrincipal.hidden = false;
    saludoUsuario.textContent = `${usuario.nombre} ${usuario.apellido}`;
    emailUsuario.textContent = usuario.email;
    avatarDe(usuario);
    window.scrollTo(0, 0);
    return cargarPokemonInicial();
  }
  vistaAuth.hidden = false;
  vistaPrincipal.hidden = true;
  clearTimeout(debounceId);
  secuenciaBusqueda++; // descarta respuestas en camino
  btnRecargar.disabled = false;
  saludoUsuario.textContent = "";
  emailUsuario.textContent = "";
  buscador.value = "";
  contador.textContent = "";
  contenedorApi.replaceChildren();
  estadoDex("reposo");
  return null;
}

function alternarCargaBoton(boton, cargando, textoCarga) {
  if (!boton.dataset.textoOriginal) boton.dataset.textoOriginal = boton.textContent;
  boton.disabled = cargando;
  boton.textContent = cargando ? textoCarga : boton.dataset.textoOriginal;
}

/* ------------------------------------------------------------------ */
/*  Tutoriales                                                         */
/* ------------------------------------------------------------------ */
const tutorial = crearTutorial();
const FLAG_AUTH = "kanto_tour_auth";
const flagPrincipal = (u) => `kanto_tour_principal_${u.email}`;

function pasosAuth() {
  return [
    {
      texto:
        "¡Hola! Soy el Profesor Oak. Bienvenido a Kanto. Te enseñaré cómo entrar a tu Pokédex en menos de un minuto.",
    },
    {
      selector: "#tab-login",
      antes: () => cambiarPestana("login"),
      texto: "«Iniciar sesión»: úsalo si ya tienes cuenta. Solo necesitas tu correo y tu contraseña.",
    },
    {
      selector: "#tab-register",
      texto: "«Registrarse»: si es tu primera vez, pulsa aquí para crear tu cuenta de entrenador.",
    },
    {
      selector: "#form-register .form-row",
      antes: () => cambiarPestana("register"),
      texto:
        "Para registrarte escribe tu nombre y apellido, tu correo, y una contraseña de al menos 6 caracteres. La barra de FUERZA te dice qué tan segura es.",
    },
    {
      selector: "#reg-confirm",
      texto: "Repite la contraseña para confirmarla. Debe ser idéntica, ¡si no, no te dejaré pasar!",
    },
    {
      selector: "#form-register .btn-primary",
      texto: "«Registrarse» crea tu cuenta. Después volverás al inicio de sesión para entrar.",
    },
    {
      selector: "#form-login .btn-primary",
      antes: () => cambiarPestana("login"),
      texto: "«Entrar» comprueba tus datos y abre tu Pokédex. ¡Lanzaré una Pokéball para darte la bienvenida!",
    },
    {
      selector: "#pokeball-toy",
      texto: "¡Y esto es para divertirse! Arrastra la Pokéball, suéltala con impulso y verás cómo rebota. Un toque la hace saltar.",
    },
    {
      selector: "#btn-ayuda",
      texto: "Si me necesitas otra vez, pulsa este botón «?» y repetiré el tutorial. ¡Mucha suerte, entrenador!",
    },
  ];
}

function pasosPrincipal() {
  return [
    {
      texto: (c) =>
        `¡Excelente, ${c.nombre}! Ya estás dentro de tu Pokédex de Kanto. Déjame mostrarte qué hace cada botón.`,
    },
    {
      selector: "#tarjeta-usuario",
      texto: "Esta es tu tarjeta de entrenador: muestra el nombre y el correo de la cuenta con la que has iniciado sesión.",
    },
    {
      selector: "#btn-logout",
      texto: "«Cerrar sesión» te saca de tu cuenta y te devuelve a la pantalla de acceso.",
    },
    {
      selector: ".buscador",
      texto: "El buscador encuentra Pokémon mientras escribes: prueba con un nombre completo, solo un trozo («char») o un número de la Pokédex.",
    },
    {
      selector: "#btn-recargar",
      texto: "«Recargar» limpia la búsqueda y vuelve a mostrar la lista inicial.",
    },
    {
      selector: "#btn-salvaje",
      texto: "«¡Pokémon salvaje!» hace aparecer uno al azar entre los 151 de Kanto. ¿Cuál te tocará?",
    },
    {
      selector: ".poke-card",
      texto: "Cada tarjeta es un Pokémon. Pasa el cursor y verás cómo se inclina. Haz clic en ella para ver sus estadísticas, altura y peso.",
    },
    {
      selector: "#btn-ayuda",
      texto: "Recuerda: este botón «?» repite el tutorial cuando quieras. ¡Ve y atrápalos a todos!",
    },
  ];
}

function lanzarTutorialAuth(forzado = false) {
  if (!forzado && leerFlag(FLAG_AUTH)) return;
  // Omite pasos cuyo elemento está oculto en esta pantalla (la Pokéball en móvil)
  const pasos = pasosAuth().filter(
    (p) => p.selector !== "#pokeball-toy" || getComputedStyle($("pokeball-toy")).display !== "none",
  );
  tutorial.iniciar(pasos, {
    alTerminar: () => {
      guardarFlag(FLAG_AUTH);
      cambiarPestana("login");
      btnAyuda.classList.remove("llamativo");
    },
  });
}

function lanzarTutorialPrincipal(forzado = false) {
  const usuario = obtenerSesion();
  if (!usuario) return;
  if (!forzado && leerFlag(flagPrincipal(usuario))) return;
  tutorial.iniciar(pasosPrincipal(), {
    contexto: { nombre: usuario.nombre },
    alTerminar: () => {
      guardarFlag(flagPrincipal(usuario));
      btnAyuda.classList.remove("llamativo");
    },
  });
}

btnAyuda.addEventListener("click", () => {
  if (tutorial.activo) return;
  if (obtenerSesion()) lanzarTutorialPrincipal(true);
  else lanzarTutorialAuth(true);
});

/* ------------------------------------------------------------------ */
/*  Eventos de formularios                                             */
/* ------------------------------------------------------------------ */
tabLogin.addEventListener("click", () => cambiarPestana("login"));
tabRegister.addEventListener("click", () => cambiarPestana("register"));

// Registro: POST /api/v1/auth/register
formRegister.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!formRegister.checkValidity()) return;
  const boton = formRegister.querySelector('button[type="submit"]');
  alternarCargaBoton(boton, true, "Registrando...");
  mostrarMensaje("Registrando usuario...", "info");
  estadoDex("carga");
  try {
    const email = $("reg-email").value.trim();
    await registrarUsuario({
      nombre: $("reg-nombre").value,
      apellido: $("reg-apellido").value,
      email,
      password: regPassword.value,
      confirm_password: regConfirm.value,
    });
    formRegister.reset();
    actualizarFuerza();
    actualizarCoincidencia();
    cambiarPestana("login");
    $("login-email").value = email;
    mostrarMensaje("¡Registro exitoso! Ahora puedes iniciar sesión.", "success");
    estadoDex("exito", 1800);
    rafaga(window.innerWidth / 2, window.innerHeight * 0.35, 22);
  } catch (error) {
    mostrarMensaje(error.message, "error");
    estadoDex("error", 1400);
  } finally {
    alternarCargaBoton(boton, false, "");
  }
});

// Inicio de sesión: POST /api/v1/auth/login
formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!formLogin.checkValidity()) return;
  const boton = formLogin.querySelector('button[type="submit"]');
  alternarCargaBoton(boton, true, "Verificando...");
  mostrarMensaje("Verificando credenciales...", "info");
  estadoDex("carga");
  try {
    await iniciarSesion({
      email: $("login-email").value,
      password: $("login-password").value,
    });
    formLogin.reset();
    mostrarMensaje("");
    estadoDex("exito");
    // Se lanza la Pokéball y, en el pico del destello, se cambia de vista
    let carga = null;
    await lanzarPokeball(() => { carga = actualizarVista(); });
    if (carga) await carga;
    setTimeout(() => lanzarTutorialPrincipal(false), 500);
  } catch (error) {
    mostrarMensaje(error.message, "error");
    estadoDex("error", 1400);
  } finally {
    alternarCargaBoton(boton, false, "");
  }
});

// Cierre de sesión (solo en el navegador): transición de iris
$("btn-logout").addEventListener("click", async () => {
  await transicionIris(() => {
    cerrarSesion();
    actualizarVista();
    cambiarPestana("login");
    mostrarMensaje("Sesión cerrada correctamente.", "info");
  });
});

// Búsqueda en tiempo real: espera 300 ms tras la última tecla
buscador.addEventListener("input", () => {
  const termino = buscador.value;
  clearTimeout(debounceId);
  debounceId = setTimeout(() => {
    if (!termino.trim()) cargarPokemonInicial();
    else ejecutarBusqueda(termino);
  }, DEBOUNCE_MS);
});

btnRecargar.addEventListener("click", () => {
  clearTimeout(debounceId);
  buscador.value = "";
  cargarPokemonInicial();
});
btnSalvaje.addEventListener("click", pokemonSalvaje);

/* ------------------------------------------------------------------ */
/*  Arranque                                                           */
/* ------------------------------------------------------------------ */
iniciarEfectos({
  escena: $("escena"),
  lienzo: $("fx"),
  pokeball: $("pokeball-toy"),
});

cambiarPestana("login");
const cargaInicial = actualizarVista();

if (cargaInicial) {
  // Ya había una sesión guardada
  cargaInicial.then(() => setTimeout(() => lanzarTutorialPrincipal(false), 700));
} else if (!leerFlag(FLAG_AUTH)) {
  // Primera visita: el Profesor aparece solo y el botón "?" llama la atención
  btnAyuda.classList.add("llamativo");
  setTimeout(() => lanzarTutorialAuth(false), 1400);
}
