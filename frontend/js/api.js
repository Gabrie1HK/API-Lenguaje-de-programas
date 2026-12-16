const POKEAPI_BASE = "https://pokeapi.co/api/v2";
const MENSAJE_SIN_CONEXION =
  "No se pudo conectar con PokéAPI. Revisa tu conexión a internet.";
// Tope alto para traer el índice completo de nombres en una sola petición
const LIMITE_INDICE = 100000;
let indiceNombresCache = null;

/**
 * Normaliza la respuesta cruda de PokéAPI a los campos que necesita la vista.
 */
function formatearPokemon(data) {
  return {
    id: data.id,
    nombre: data.name,
    imagen:
      data.sprites?.other?.["official-artwork"]?.front_default ||
      data.sprites?.front_default ||
      "",
    tipos: Array.isArray(data.types)
      ? data.types.map((t) => t.type.name)
      : [],
    // Las 6 estadísticas base (la ficha de detalle las muestra todas)
    stats: Array.isArray(data.stats)
      ? data.stats.map((s) => ({
          nombre: s.stat.name,
          valor: s.base_stat,
        }))
      : [],
    // PokéAPI entrega la altura en decímetros y el peso en hectogramos
    altura: typeof data.height === "number" ? data.height / 10 : null, // metros
    peso: typeof data.weight === "number" ? data.weight / 10 : null, // kg
  };
}

/**
 * Descarga una URL y devuelve su JSON verificando primero el estado HTTP.
 */
async function obtenerJson(url, mensajeError) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error(MENSAJE_SIN_CONEXION);
  }

  if (!response.ok) {
    throw new Error(
      mensajeError || `Error al consultar PokéAPI (HTTP ${response.status}).`,
    );
  }

  try {
    return await response.json();
  } catch {
    throw new Error("PokéAPI devolvió una respuesta no válida.");
  }
}

/**
 * Obtiene el detalle de un Pokémon por nombre o ID.
 */
export async function obtenerPokemonDetalle(nombreOId) {
  const query = String(nombreOId).toLowerCase().trim();

  let response;
  try {
    response = await fetch(
      `${POKEAPI_BASE}/pokemon/${encodeURIComponent(query)}`,
    );
  } catch {
    throw new Error(MENSAJE_SIN_CONEXION);
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`No se encontró ningún Pokémon con "${nombreOId}".`);
    }
    throw new Error(`Error al consultar PokéAPI (HTTP ${response.status}).`);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("PokéAPI devolvió una respuesta no válida.");
  }

  return formatearPokemon(data);
}

/**
 * Carga la lista inicial de Pokémon en paralelo usando Promise.all.
 */
export async function obtenerListaInicial(limite = 20) {
  const data = await obtenerJson(
    `${POKEAPI_BASE}/pokemon?limit=${limite}&offset=0`,
    "No se pudo cargar el listado inicial de Pokémon.",
  );

  const resultados = Array.isArray(data.results) ? data.results : [];
  const detalles = await Promise.all(
    resultados.map((item) =>
      obtenerJson(item.url, `No se pudo cargar el detalle de ${item.name}.`),
    ),
  );

  return detalles.map(formatearPokemon);
}

/**
 * Consulta en tiempo real: busca coincidencia exacta/ID o filtra nombres parciales en la API.
 */
export async function buscarPokemonEnTiempoReal(termino) {
  const limpio = termino.toLowerCase().trim();
  if (!limpio) {
    return obtenerListaInicial(20);
  }

  // Si es un número (ID), consulta directamente el endpoint específico
  if (/^\d+$/.test(limpio)) {
    const uno = await obtenerPokemonDetalle(limpio);
    return [uno];
  }

  // Cargar índice ligero de nombres una sola vez para permitir búsqueda parcial en tiempo real
  if (!indiceNombresCache) {
    const data = await obtenerJson(
      `${POKEAPI_BASE}/pokemon?limit=${LIMITE_INDICE}`,
      "Error al consultar el índice de Pokémon.",
    );
    indiceNombresCache = Array.isArray(data.results) ? data.results : [];
  }

  const coincidencias = indiceNombresCache
    .filter((p) => p.name.includes(limpio))
    .slice(0, 12);

  if (coincidencias.length === 0) {
    throw new Error(`No se encontraron resultados para "${termino}".`);
  }

  const detalles = await Promise.all(
    coincidencias.map((p) =>
      obtenerJson(p.url, `No se pudo cargar el detalle de ${p.name}.`),
    ),
  );

  return detalles.map(formatearPokemon);
}
