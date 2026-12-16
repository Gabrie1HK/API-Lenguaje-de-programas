# API Lenguaje de programas

Backend de autenticación con FastAPI (registro e inicio de sesión) y frontend
mínimo de consumo en `frontend/`.

## Estructura

```
backend/
  main.py            # app FastAPI, CORS y manejo de errores 422
  models.py          # esquemas Pydantic de entrada y salida
  database.py        # almacenamiento en memoria de usuarios
  routers/auth.py    # endpoints /register y /login
  tests/             # pruebas de contrato HTTP
  requirements.txt
frontend/
  index.html
  css/styles.css
  js/auth.js
  js/api.js
```

## Ejecución

### Backend

```bash
cd backend
python -m venv venv          # si aún no existe
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

- Documentación interactiva: http://127.0.0.1:8000/docs
- OpenAPI: http://127.0.0.1:8000/openapi.json

> La base de datos es en memoria: los usuarios se pierden al reiniciar el
> proceso.

### Frontend

Los módulos ES (`type="module"`) requieren servirse por HTTP; abrir
`index.html` directamente con `file://` provoca errores de CORS en el
navegador. Con el backend en marcha en el puerto 8000:

```bash
cd frontend
python -m http.server 5500
```

- Aplicación web: http://127.0.0.1:5500
- `js/auth.js` consume `http://127.0.0.1:8000/api/v1/auth`.
- `js/api.js` consume PokéAPI (`https://pokeapi.co/api/v2`): carga inicial de
  20 Pokémon al iniciar sesión y buscador en tiempo real por nombre parcial,
  nombre exacto o ID (con debounce de 300 ms).

## Contrato de autenticación

| Caso | Endpoint | Entrada | Resultado esperado |
| --- | --- | --- | --- |
| Registro correcto | `POST /api/v1/auth/register` | `nombre`, `apellido`, `email`, `password`, `confirm_password` válidos | `201 Created` + `{id, nombre, apellido, email}` |
| Contraseñas distintas | `POST /api/v1/auth/register` | `password` ≠ `confirm_password` | `422 Unprocessable Entity` |
| Correo ya existente | `POST /api/v1/auth/register` | `email` ya registrado (sin distinguir mayúsculas) | `400 Bad Request` |
| Login correcto | `POST /api/v1/auth/login` | `email`, `password` correctos | `200 OK` + `{mensaje, usuario}` |
| Login incorrecto | `POST /api/v1/auth/login` | correo desconocido o contraseña errónea (incluida vacía) | `401 Unauthorized` |

Reglas de validación adicionales:

- `nombre` y `apellido`: 2–50 caracteres, se recortan espacios y no admiten
  valores formados solo por espacios.
- `email`: formato válido; se normaliza a minúsculas al almacenarse.
- `password`: 6–100 caracteres en el registro.
- Los 422 nunca reenvían el cuerpo recibido: solo incluyen `loc`, `msg` y
  `type`, de modo que ninguna respuesta expone contraseñas ni hashes.

## Verificación manual (curl)

Con el servidor en marcha en el puerto 8000:

```bash
B=http://127.0.0.1:8000/api/v1/auth

# 1) Registro correcto -> 201
curl -i -X POST $B/register -H 'Content-Type: application/json' \
  -d '{"nombre":"Ana","apellido":"Lopez","email":"Ana@Example.com","password":"secreta123","confirm_password":"secreta123"}'

# 2) Contraseñas distintas -> 422
curl -i -X POST $B/register -H 'Content-Type: application/json' \
  -d '{"nombre":"Ana","apellido":"Lopez","email":"otra@example.com","password":"secreta123","confirm_password":"distinta123"}'

# 3) Correo existente -> 400
curl -i -X POST $B/register -H 'Content-Type: application/json' \
  -d '{"nombre":"Ana","apellido":"Lopez","email":"ana@example.com","password":"secreta123","confirm_password":"secreta123"}'

# 4) Login correcto -> 200
curl -i -X POST $B/login -H 'Content-Type: application/json' \
  -d '{"email":"ana@example.com","password":"secreta123"}'

# 5) Login incorrecto -> 401
curl -i -X POST $B/login -H 'Content-Type: application/json' \
  -d '{"email":"ana@example.com","password":"incorrecta"}'
```

Resultados obtenidos en la validación:

| # | Caso | Código | Cuerpo relevante |
| --- | --- | --- | --- |
| 1 | Registro correcto | `201` | `{"id":1,"nombre":"Ana","apellido":"Lopez","email":"ana@example.com"}` |
| 2 | Contraseñas distintas | `422` | `{"detail":[{"loc":["body"],"msg":"Value error, Las contraseñas no coinciden","type":"value_error"}]}` |
| 3 | Correo existente | `400` | `{"detail":"El correo electrónico ya está registrado"}` |
| 4 | Login correcto | `200` | `{"mensaje":"Inicio de sesión exitoso","usuario":{...}}` |
| 5 | Login incorrecto | `401` | `{"detail":"Correo o contraseña incorrectos"}` |

## Pruebas automatizadas

```bash
cd backend
python -m unittest discover -s tests -v
```

Salida esperada: `Ran 15 tests ... OK`.

Las pruebas cubren los cinco casos del contrato, la no exposición de
contraseñas/hashes en todas las respuestas (incluido el 422), la
normalización del correo y validaciones adicionales (contraseña vacía en
login → 401, nombres en blanco → 422, contraseña corta → 422).
