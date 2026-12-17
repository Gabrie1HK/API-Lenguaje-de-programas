// Ruta relativa: el frontend se sirve desde el mismo FastAPI (/app/), así que
// funciona con 127.0.0.1, localhost, otra IP/puerto o detrás de un proxy.
const API_AUTH_URL = "/api/v1/auth";
const SESSION_KEY = "usuario_sesion";
const MENSAJE_SIN_CONEXION =
  "No se pudo conectar con el servidor. Verifica que el backend de FastAPI esté en ejecución.";

/**
 * Extrae un mensaje legible de los errores de FastAPI (400, 401 o 422 de Pydantic).
 */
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

/**
 * Lee el cuerpo JSON de una respuesta sin romper la app si el servidor no
 * devuelve JSON (por ejemplo, un 500 en HTML o un proxy intermedio).
 */
async function leerJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Realiza la petición y traduce fallos de red, respuestas no JSON y errores
 * HTTP en mensajes amigables para la interfaz.
 */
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

/**
 * Registra un nuevo usuario en POST /api/v1/auth/register
 */
export async function registrarUsuario(datosRegistro) {
  const data = await peticion(`${API_AUTH_URL}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datosRegistro),
  });

  return data; // Retorna UserOut: { id, nombre, apellido, email }
}

/**
 * Inicia sesión en POST /api/v1/auth/login y guarda la sesión localmente
 */
export async function iniciarSesion(credenciales) {
  const data = await peticion(`${API_AUTH_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credenciales),
  });

  if (!data.usuario) {
    throw new Error("El servidor no devolvió los datos del usuario.");
  }

  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(data.usuario));
  } catch {
    // El login fue correcto aunque el navegador no permita persistir la sesión.
    console.warn("No se pudo guardar la sesión en localStorage.");
  }

  return data; // Retorna { mensaje, usuario }
}

/**
 * Devuelve el usuario guardado o null si no hay sesión o los datos están
 * corruptos (en ese caso limpia la entrada inválida).
 */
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
      // Sin acceso a localStorage: se ignora y se trata como sesión ausente.
    }
    return null;
  }
}

/** Borra la sesión guardada en el navegador. */
export function cerrarSesion() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    console.warn("No se pudo eliminar la sesión de localStorage.");
  }
}
