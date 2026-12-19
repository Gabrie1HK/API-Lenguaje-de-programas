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
// Descarta respuestas viejas si ya hay otra búsqueda en curso.
let secuenciaBusqueda = 0;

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

function colorTexto(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 170 ? "#1D1D1D" : "#fff";
}

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function leerFlag(clave) {
  try { return localStorage.getItem(clave) === "1"; } catch { return false; }
}
function guardarFlag(clave) {
  try { localStorage.setItem(clave, "1"); } catch {}
}

let tDex = null;
function estadoDex(estado, volverMs = 0) {
  dex.dataset.estado = estado;
  clearTimeout(tDex);
  if (volverMs) tDex = setTimeout(() => (dex.dataset.estado = "reposo"), volverMs);
  if (estado === "error") {
    dex.classList.remove("sacude");
    void dex.offsetWidth;
    dex.classList.add("sacude");
  }
}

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
  tabs.dataset.activa = vista;
  dex.dataset.activa = vista;
  mostrarMensaje("");
}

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

// Mismas reglas de contraseña que valida el backend.
const REQUISITOS_PASSWORD = {
  longitud: { texto: "mínimo 8 caracteres", prueba: (pw) => pw.length >= 8 },
  mayuscula: { texto: "una letra mayúscula", prueba: (pw) => /\p{Lu}/u.test(pw) },
  minuscula: { texto: "una letra minúscula", prueba: (pw) => /\p{Ll}/u.test(pw) },
  digito: { texto: "un número", prueba: (pw) => /\p{Nd}/u.test(pw) },
  especial: {
    texto: "un carácter especial",
    prueba: (pw) => /[^\p{L}\p{N}\s]/u.test(pw),
  },
};
const TOTAL_REQUISITOS = Object.keys(REQUISITOS_PASSWORD).length;
const ETIQUETAS_FUERZA = ["", "Débil", "Regular", "Buena", "¡Fuerte!"];

const regPassword = $("reg-password");
const regConfirm = $("reg-confirm");
const regFuerza = $("reg-fuerza");
const regFuerzaTexto = $("reg-fuerza-texto");
const regCoincide = $("reg-coincide");
const itemsRequisitos = [...document.querySelectorAll("#reg-requisitos [data-requisito]")];

function requisitosFaltantes(pw) {
  return Object.entries(REQUISITOS_PASSWORD)
    .filter(([, requisito]) => !requisito.prueba(pw))
    .map(([id]) => id);
}

function actualizarRequisitos() {
  const pw = regPassword.value;
  itemsRequisitos.forEach((item) => {
    const cumple = REQUISITOS_PASSWORD[item.dataset.requisito].prueba(pw);
    item.classList.toggle("cumple", cumple);
  });
}

function nivelPassword(pw) {
  if (!pw) return 0;
  const faltantes = requisitosFaltantes(pw);
  if (faltantes.length > 0) {
    const cumplidos = TOTAL_REQUISITOS - faltantes.length;
    return Math.max(1, Math.min(2, Math.round((cumplidos * 2) / TOTAL_REQUISITOS)));
  }
  return pw.length >= 12 ? 4 : 3;
}

function actualizarFuerza() {
  actualizarRequisitos();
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

dex.addEventListener("focusin", (e) => { if (e.target.matches("input")) dex.dataset.foco = "1"; });
dex.addEventListener("focusout", () => { delete dex.dataset.foco; });
[formLogin, formRegister].forEach((f) =>
  f.addEventListener("invalid", () => estadoDex("error", 900), true),
);

const AVATARES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15];

function avatarDe(usuario) {
  const base = String(usuario.email || usuario.nombre || "x");
  let hash = Number(usuario.id) || 0;
  for (let i = 0; i < base.length; i++) hash = (hash * 31 + base.charCodeAt(i)) >>> 0;
  const n = AVATARES[hash % AVATARES.length];
  avatarUsuario.style.setProperty("--ac", n % 4);
  avatarUsuario.style.setProperty("--af", Math.floor(n / 4));
}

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

// Se usa textContent para evitar inyección de HTML.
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
  activarInclinacion(tarjeta);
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
  btnRecargar.disabled = false;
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

function pokemonSalvaje() {
  clearTimeout(debounceId);
  buscador.value = "";
  const id = 1 + Math.floor(Math.random() * TOTAL_KANTO);
  ejecutarBusqueda(String(id), {
    salvaje: true,
    textoCarga: "La hierba alta se mueve...",
  });
}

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
  secuenciaBusqueda++;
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
        "Para registrarte escribe tu nombre y apellido, tu correo, y una contraseña de al menos 8 caracteres con una mayúscula, una minúscula, un número y un carácter especial. La barra de FUERZA te dice qué tan segura es.",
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

tabLogin.addEventListener("click", () => cambiarPestana("login"));
tabRegister.addEventListener("click", () => cambiarPestana("register"));

formRegister.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!formRegister.checkValidity()) return;
  const faltantes = requisitosFaltantes(regPassword.value);
  if (faltantes.length > 0) {
    const detalle = faltantes
      .map((id) => REQUISITOS_PASSWORD[id].texto)
      .join(", ");
    mostrarMensaje(`La contraseña debe incluir: ${detalle}.`, "error");
    estadoDex("error", 1400);
    regPassword.focus();
    return;
  }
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

$("btn-logout").addEventListener("click", async () => {
  await transicionIris(() => {
    cerrarSesion();
    actualizarVista();
    cambiarPestana("login");
    mostrarMensaje("Sesión cerrada correctamente.", "info");
  });
});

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

iniciarEfectos({
  escena: $("escena"),
  lienzo: $("fx"),
  pokeball: $("pokeball-toy"),
});

cambiarPestana("login");
const cargaInicial = actualizarVista();

if (cargaInicial) {
  cargaInicial.then(() => setTimeout(() => lanzarTutorialPrincipal(false), 700));
} else if (!leerFlag(FLAG_AUTH)) {
  btnAyuda.classList.add("llamativo");
  setTimeout(() => lanzarTutorialAuth(false), 1400);
}
