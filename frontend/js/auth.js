const API_AUTH_URL = "/api/v1/auth";
const SESSION_KEY = "usuario_sesion";
const MENSAJE_SIN_CONEXION =
  "No se pudo conectar con el servidor. Verifica que el backend de FastAPI esté en ejecución.";

function extraerMensajeError(data, fallback) {
  if (!data || !data.detail) return fallback;
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail
      .map((err) => String(err?.msg ?? "").replace("Value error, ", ""))
      .filter(Boolean)
      .join(" | ");
  }
  return fallback;
}

async function leerJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function peticion(url, opciones) {
  let response;
  try {
    response = await fetch(url, opciones);
  } catch {
    throw new Error(MENSAJE_SIN_CONEXION);
  }

  const data = await leerJson(response);

  if (!response.ok) {
    throw new Error(
      extraerMensajeError(data, `Error del servidor (HTTP ${response.status}).`),
    );
  }

  if (data === null) {
    throw new Error("El servidor devolvió una respuesta no válida.");
  }

  return data;
}

function postJson(ruta, datos) {
  return peticion(`${API_AUTH_URL}${ruta}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos),
  });
}

export function registrarUsuario(datosRegistro) {
  return postJson("/register", datosRegistro);
}

export async function iniciarSesion(credenciales) {
  const data = await postJson("/login", credenciales);

  if (!data.usuario) {
    throw new Error("El servidor no devolvió los datos del usuario.");
  }

  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(data.usuario));
  } catch {
    console.warn("No se pudo guardar la sesión en localStorage.");
  }

  return data;
}

export function obtenerSesion() {
  let raw;
  try {
    raw = localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }

  if (!raw) return null;

  try {
    const usuario = JSON.parse(raw);
    if (
      !usuario ||
      typeof usuario !== "object" ||
      typeof usuario.nombre !== "string" ||
      typeof usuario.email !== "string"
    ) {
      throw new Error("Sesión con formato inválido");
    }
    return usuario;
  } catch {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
    }
    return null;
  }
}

export function cerrarSesion() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    console.warn("No se pudo eliminar la sesión de localStorage.");
  }
}
