const POKEAPI_BASE = "https://pokeapi.co/api/v2";
const MENSAJE_SIN_CONEXION =
  "No se pudo conectar con PokéAPI. Revisa tu conexión a internet.";
const LIMITE_INDICE = 100000;
let indiceNombresCache = null;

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
    stats: Array.isArray(data.stats)
      ? data.stats.map((s) => ({
          nombre: s.stat.name,
          valor: s.base_stat,
        }))
      : [],
    // PokéAPI da altura en dm y peso en hg.
    altura: typeof data.height === "number" ? data.height / 10 : null,
    peso: typeof data.weight === "number" ? data.weight / 10 : null,
  };
}

async function obtenerJson(url, mensajeError, mensaje404 = "") {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error(MENSAJE_SIN_CONEXION);
  }

  if (!response.ok) {
    if (response.status === 404 && mensaje404) {
      throw new Error(mensaje404);
    }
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

async function cargarDetalles(items) {
  const detalles = await Promise.all(
    items.map((item) =>
      obtenerJson(item.url, `No se pudo cargar el detalle de ${item.name}.`),
    ),
  );
  return detalles.map(formatearPokemon);
}

export async function obtenerPokemonDetalle(nombreOId) {
  const query = String(nombreOId).toLowerCase().trim();
  const data = await obtenerJson(
    `${POKEAPI_BASE}/pokemon/${encodeURIComponent(query)}`,
    "",
    `No se encontró ningún Pokémon con "${nombreOId}".`,
  );
  return formatearPokemon(data);
}

export async function obtenerListaInicial(limite = 20) {
  const data = await obtenerJson(
    `${POKEAPI_BASE}/pokemon?limit=${limite}&offset=0`,
    "No se pudo cargar el listado inicial de Pokémon.",
  );
  const resultados = Array.isArray(data.results) ? data.results : [];
  return cargarDetalles(resultados);
}

export async function buscarPokemonEnTiempoReal(termino) {
  const limpio = termino.toLowerCase().trim();
  if (!limpio) {
    return obtenerListaInicial(20);
  }

  if (/^\d+$/.test(limpio)) {
    const uno = await obtenerPokemonDetalle(limpio);
    return [uno];
  }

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

  return cargarDetalles(coincidencias);
}
