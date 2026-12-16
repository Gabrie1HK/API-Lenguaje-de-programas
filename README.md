<div align="center">

# Pokédex de Kanto

API de autenticación con FastAPI y una interfaz web inspirada en la Pokédex, que consume [PokéAPI](https://pokeapi.co).

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Pydantic](https://img.shields.io/badge/Pydantic-E92063?style=for-the-badge&logo=pydantic&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)

<img src="docs/images/pokedex.png" alt="Vista principal de la Pokédex" width="850">

</div>

## Contenido

- [Capturas](#capturas)
- [Características](#características)
- [Instalación y ejecución](#instalación-y-ejecución)
- [Estructura del proyecto](#estructura-del-proyecto)
- [API de autenticación](#api-de-autenticación)
- [Pruebas](#pruebas)
- [Créditos](#créditos)

## Capturas

| Registro | Tutorial con el Profesor Oak |
| :---: | :---: |
| <img src="docs/images/registro.png" alt="Formulario de registro" width="420"> | <img src="docs/images/tutorial.png" alt="Tutorial guiado" width="420"> |

<div align="center">
<img src="docs/images/pokemon-salvaje.png" alt="Buscando un Pokémon salvaje" width="650">
<br><em>Buscando un Pokémon salvaje</em>
</div>

## Características

**Cuenta de entrenador**
- Registro e inicio de sesión contra la API propia.
- Medidor de fuerza de la contraseña y aviso de coincidencia.
- Luces y lente de la Pokédex que reaccionan a la carga, el error y el éxito.

**Pokédex**
- Carga inicial de 20 Pokémon.
- Búsqueda en tiempo real por nombre completo, parte del nombre o número.
- Ficha con tipos, altura, peso y las 6 estadísticas base.
- Botón **¡Pokémon salvaje!** con uno al azar de los 151 de Kanto.

**Experiencia visual**
- Tutorial guiado, que se puede repetir con el botón `?`.
- Fondo con parallax, hojas, luciérnagas y tarjetas con inclinación 3D.
- Pokéball con física en la pantalla de acceso (en pantallas anchas).
- Diseño adaptable a móvil y compatible con `prefers-reduced-motion`.

## Instalación y ejecución

Necesitas **Python 3.10 o superior** y conexión a internet (para PokéAPI).

### Windows

Haz doble clic en `iniciar.bat`. Crea el entorno virtual, instala las dependencias y abre la aplicación.

### Linux y macOS

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

| Recurso | Dirección |
| --- | --- |
| Aplicación web | http://127.0.0.1:8000/app/ |
| Documentación interactiva | http://127.0.0.1:8000/docs |
| Esquema OpenAPI | http://127.0.0.1:8000/openapi.json |

> [!IMPORTANT]
> No abras `index.html` con doble clic: el navegador bloquea los módulos de JavaScript bajo `file://`.

> [!NOTE]
> Los usuarios se guardan en memoria, así que se borran al reiniciar el servidor.

## Estructura del proyecto

```
├── iniciar.bat          # arranque en Windows
├── backend/
│   ├── main.py          # app FastAPI, CORS, errores 422 y frontend
│   ├── models.py        # esquemas Pydantic
│   ├── database.py      # usuarios en memoria
│   ├── routers/auth.py  # /register y /login
│   ├── tests/           # pruebas de contrato HTTP
│   └── requirements.txt
├── frontend/
│   ├── index.html
│   ├── css/styles.css   # tema de Kanto
│   ├── js/
│   │   ├── main.js      # vistas, formularios y tarjetas
│   │   ├── auth.js      # conexión con el backend
│   │   ├── api.js       # conexión con PokéAPI
│   │   ├── effects.js   # fondo, partículas y física
│   │   └── tutorial.js  # tutorial guiado
│   └── assets/          # fuentes y sprites
└── docs/images/         # capturas de este README
```

## API de autenticación

Ruta base: `/api/v1/auth`

| Método | Ruta | Campos | Éxito | Errores |
| --- | --- | --- | --- | --- |
| `POST` | `/register` | `nombre`, `apellido`, `email`, `password`, `confirm_password` | `201` con los datos del usuario | `400` correo repetido, `422` datos inválidos |
| `POST` | `/login` | `email`, `password` | `200` con mensaje y usuario | `401` credenciales incorrectas, `422` datos inválidos |

**Validaciones**
- `nombre` y `apellido`: de 2 a 50 caracteres, sin contar espacios en los extremos.
- `email`: formato válido; se guarda en minúsculas.
- `password`: de 6 a 100 caracteres en el registro.
- Ninguna respuesta expone contraseñas ni hashes.

<details>
<summary><strong>Ejemplos con curl</strong></summary>

```bash
B=http://127.0.0.1:8000/api/v1/auth

# Registro
curl -i -X POST $B/register -H 'Content-Type: application/json' \
  -d '{"nombre":"Ana","apellido":"Lopez","email":"ana@example.com","password":"secreta123","confirm_password":"secreta123"}'

# Inicio de sesión
curl -i -X POST $B/login -H 'Content-Type: application/json' \
  -d '{"email":"ana@example.com","password":"secreta123"}'
```

</details>

> [!WARNING]
> Proyecto académico: usa SHA-256 sin sal, CORS abierto y sesión guardada en el navegador. Para producción conviene usar bcrypt o Argon2, limitar los orígenes y manejar sesiones con tokens.

## Pruebas

```bash
cd backend
python -m unittest discover -s tests -v
```

Resultado esperado: `Ran 15 tests ... OK`.

## Créditos

- Datos e imágenes de los Pokémon: [PokéAPI](https://pokeapi.co).
- Sprites del guía y avatares: ForestNpcs.
- Tipografías: Poppins y Press Start 2P.

Pokémon y sus personajes son marcas de Nintendo, Game Freak y The Pokémon Company. Este es un proyecto educativo sin fines comerciales ni afiliación oficial.
