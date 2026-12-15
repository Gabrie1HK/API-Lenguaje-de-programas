const API_AUTH_URL = "http://127.0.0.1:8000/api/v1/auth";
const SESSION_KEY = "usuario_sesion";

/**
 * Extrae un mensaje legible de los errores de FastAPI (400, 401 o 422 de Pydantic).
 */
function extraerMensajeError(data, fallback) {
  if (!data || !data.detail) return fallback;
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail
      .map((err) => err.msg.replace("Value error, ", ""))
      .join(" | ");
  }
  return fallback;
}

/**
 * Registra un nuevo usuario en POST /api/v1/auth/register
 */
export async function registrarUsuario(datosRegistro) {
  const response = await fetch(`${API_AUTH_URL}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datosRegistro),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(extraerMensajeError(data, "Error al registrar usuario"));
  }

  return data; // Retorna UserOut: { id, nombre, apellido, email }
}

/**
 * Inicia sesión en POST /api/v1/auth/login y guarda la sesión localmente
 */
export async function iniciarSesion(credenciales) {
  const response = await fetch(`${API_AUTH_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credenciales),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(extraerMensajeError(data, "Error al iniciar sesión"));
  }

  localStorage.setItem(SESSION_KEY, JSON.stringify(data.usuario));
  return data; // Retorna { mensaje, usuario }
}

export function obtenerSesion() {
  const raw = localStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function cerrarSesion() {
  localStorage.removeItem(SESSION_KEY);
}
