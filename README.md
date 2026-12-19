<div align="center">

# Pokédex de Kanto

API de autenticación con FastAPI y una interfaz web inspirada en la Pokédex, que consume [PokéAPI](https://pokeapi.co).

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Pydantic](https://img.shields.io/badge/Pydantic-E92063?style=for-the-badge&logo=pydantic&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

**[Ver la aplicación en línea](https://api-lenguaje-de-programas.vercel.app/app/)**

<img src="docs/images/pokedex.png" alt="Vista principal de la Pokédex" width="850">

</div>

## Contenido

- [Capturas](#capturas)
- [Características](#características)
- [Instalación y ejecución](#instalación-y-ejecución)
- [Despliegue en Vercel](#despliegue-en-vercel)
- [Estructura del proyecto](#estructura-del-proyecto)
- [API de autenticación](#api-de-autenticación)
- [Verificación de requerimientos](#verificación-de-requerimientos)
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
- Validaciones en frontend y backend: campos obligatorios, formato de correo, longitud de nombre/apellido, coincidencia de contraseña y correo no duplicado.
- Contraseñas almacenadas con **Argon2id** y sal aleatoria (nunca en texto plano).
- Indicador de requisitos y medidor de fuerza de la contraseña en tiempo real.
- Luces y lente de la Pokédex que reaccionan a la carga, el error y el éxito.
- Conexión al backend mediante ruta relativa (`/api/v1/auth`), por lo que funciona desde `127.0.0.1`, `localhost`, otra IP/puerto o detrás de un proxy.

**Pokédex**
- Carga inicial de 20 Pokémon con sus detalles obtenidos en paralelo.
- Búsqueda en tiempo real por nombre completo, parte del nombre o número de la Pokédex.
- Manejo de estados de carga, errores de red, respuestas HTTP no válidas y búsquedas sin resultados.
- Ficha con imagen oficial, tipos, altura, peso y las 6 estadísticas base.
- Botón **¡Pokémon salvaje!** con uno al azar de los 151 de Kanto.
- Datos externos renderizados de forma segura con `textContent`/`createElement` (sin `innerHTML`).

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

## Despliegue en Vercel

La aplicación está publicada en Vercel.

| Recurso | Dirección |
| --- | --- |
| Aplicación web | https://api-lenguaje-de-programas.vercel.app/app/ |
| Documentación interactiva | https://api-lenguaje-de-programas.vercel.app/docs |
| Comprobación de la API | https://api-lenguaje-de-programas.vercel.app/ |

Para el despliegue se usan dos archivos en la raíz:

- `app.py`: punto de entrada que Vercel detecta; importa la app de `backend/main.py`.
- `requirements.txt`: copia de `backend/requirements.txt`, porque el constructor de Python de Vercel no admite referencias `-r`. Si cambian las dependencias del backend, actualiza también esta copia.

> [!NOTE]
> Los usuarios se guardan en la memoria del servidor. En Vercel una cuenta puede desaparecer en cualquier momento, porque las instancias se reinician o se crean otras nuevas. La ejecución local conserva las cuentas mientras el servidor siga encendido.

## Estructura del proyecto

```
├── iniciar.bat          # arranque en Windows
├── app.py               # punto de entrada para Vercel
├── requirements.txt     # dependencias para Vercel
├── backend/
│   ├── main.py          # app FastAPI: CORS, errores 422, rutas y frontend
│   ├── requirements.txt
│   ├── pokedex_api/     # paquete modular de la API
│   │   ├── core/
│   │   │   ├── config.py    # título, versión, rutas y CORS
│   │   │   └── security.py  # política de contraseñas y Argon2id
│   │   ├── db/
│   │   │   └── users.py     # usuarios en memoria
│   │   ├── schemas/
│   │   │   └── auth.py      # esquemas y validaciones de registro/login
│   │   ├── services/
│   │   │   └── auth_service.py # lógica de registro e inicio de sesión
│   │   └── routers/
│   │       └── auth.py      # /register y /login
│   └── tests/           # pruebas de contrato HTTP y de seguridad
│       ├── test_auth_contract.py
│       └── test_security.py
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
- `nombre` y `apellido`: de 2 a 50 caracteres, sin contar espacios en los extremos; un valor formado solo por espacios se rechaza.
- `email`: formato válido; se normaliza a minúsculas y no admite duplicados (comparación sin distinguir mayúsculas).
- `password`: de 8 a 100 caracteres en el registro; debe incluir al menos una letra mayúscula, una letra minúscula, un dígito y un carácter especial (símbolo o signo de puntuación; letras como la `ñ`, números y espacios no cuentan como especiales).
- `confirm_password`: debe coincidir exactamente con `password`; si no, responde `422`.
- Las contraseñas se guardan con **Argon2id** (sal aleatoria por usuario) y el login las verifica sin comparar texto plano.
- En el login una contraseña vacía responde `401` (credencial inválida), no `422`.
- Ninguna respuesta expone contraseñas ni hashes.
- El frontend consume la API con ruta relativa `/api/v1/auth` y traduce los errores del backend (400, 401, 422) a mensajes legibles en la interfaz.

<details>
<summary><strong>Ejemplos con curl</strong></summary>

```bash
B=http://127.0.0.1:8000/api/v1/auth

# Registro
curl -i -X POST $B/register -H 'Content-Type: application/json' \
  -d '{"nombre":"Ana","apellido":"Lopez","email":"ana@example.com","password":"Secreta123!","confirm_password":"Secreta123!"}'

# Inicio de sesión
curl -i -X POST $B/login -H 'Content-Type: application/json' \
  -d '{"email":"ana@example.com","password":"Secreta123!"}'
```

</details>

> [!WARNING]
> Proyecto académico: las contraseñas usan Argon2id, pero el CORS está abierto y la sesión se guarda en `localStorage` sin token del backend. Para producción conviene limitar los orígenes y manejar sesiones con tokens.

## Verificación de requerimientos

| Requerimiento | Implementación | Estado |
| --- | --- | --- |
| Registro con nombre, apellido, correo, contraseña y confirmación | `frontend/index.html`, `frontend/js/main.js`, `backend/pokedex_api/schemas/auth.py`, `POST /api/v1/auth/register` | ✅ |
| Política de contraseña en el registro (8+, mayúscula, minúscula, dígito y carácter especial) | `backend/pokedex_api/core/security.py`, `backend/pokedex_api/schemas/auth.py` y `frontend/js/main.js` | ✅ |
| Almacenamiento seguro de contraseñas | `backend/pokedex_api/core/security.py` (Argon2id con sal y política) | ✅ |
| Validar coincidencia de contraseñas | `UserRegisterIn.verificar_passwords` (backend) y aviso en vivo en `main.js` (frontend) | ✅ |
| Validar correo no duplicado | `get_user_by_email` + `registrar_usuario` y respuesta `400` en `routers/auth.py` | ✅ |
| Inicio de sesión contra el backend | `POST /api/v1/auth/login` + `iniciarSesion` en `frontend/js/auth.js` | ✅ |
| Vista post-login con datos de la API externa | `#vista-principal`, `frontend/js/api.js` consumiendo PokéAPI | ✅ |
| Buscador funcional en tiempo real | Buscador con debounce de 300 ms: nombre completo, parcial o ID; `buscarPokemonEnTiempoReal` | ✅ |
| Comunicación frontend–backend | `frontend/js/auth.js` con ruta relativa `/api/v1/auth`, CORS configurado y manejo de errores HTTP/red | ✅ |
| Estructura modular, rutas y validaciones en FastAPI | `backend/pokedex_api/` (`core`, `db`, `schemas`, `services`, `routers`) y pruebas | ✅ |

### Comprobaciones realizadas

- Pruebas del backend: **23/23 OK** (18 de contrato HTTP y 5 de seguridad de contraseñas).
- Verificación manual con Uvicorn y `curl`:
  - `GET /` → `200` con `{"mensaje": "API funcionando correctamente"}`.
  - `GET /app/` → `200` y sirve `index.html`; `GET /app/js/main.js` con tipo `text/javascript`.
  - Registro correcto → `201`.
  - Registro con correo duplicado → `400`.
  - Registro con contraseñas distintas → `422`.
  - Login correcto → `200`; credenciales incorrectas → `401`.
- Verificación del frontend con Node contra el backend y PokéAPI reales:
  - Registro, login, sesión persistida, cierre de sesión, correo duplicado y credenciales inválidas.
  - Carga inicial de Pokémon, búsqueda parcial (`pika`) y búsqueda por ID (`25` → Pikachu).
- Sintaxis de todos los archivos JS comprobada con `node --check`.
- Renderizado de la interfaz verificado con captura headless de Firefox.

## Pruebas

```bash
cd backend
python -m unittest discover -s tests -v
```

Resultado esperado: `Ran 23 tests ... OK`.

## Créditos

- Datos e imágenes de los Pokémon: [PokéAPI](https://pokeapi.co).
- Sprites del guía y avatares: ForestNpcs.
- Tipografías: Poppins y Press Start 2P.

Pokémon y sus personajes son marcas de Nintendo, Game Freak y The Pokémon Company. Este es un proyecto educativo sin fines comerciales ni afiliación oficial.
