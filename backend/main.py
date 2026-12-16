"""Punto de entrada de la API.

Endpoints disponibles:
    GET  /                       -> comprobar que el servidor está activo
    POST /api/v1/auth/register   -> crear una cuenta
    POST /api/v1/auth/login      -> iniciar sesión

El cierre de sesión no tiene endpoint: el frontend borra los datos locales.
"""

import mimetypes
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from routers import auth

app = FastAPI(
    title="API Evaluacion - Autenticacion y Consumo",
    version="1.0.0",
)

# CORS: permite que el frontend (otro puerto) llame a la API. "*" acepta
# cualquier origen; sirve para desarrollo, no para producción.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Devuelve los errores 422 sin reenviar el cuerpo recibido.

    FastAPI incluye por defecto la clave ``input`` con los datos enviados por el
    cliente. En /auth eso reenviaria las contrasenas en texto plano, por lo que
    solo se conservan ``loc``, ``msg`` y ``type``.
    """
    errores = [
        {
            "loc": list(error.get("loc", [])),
            "msg": error.get("msg", ""),
            "type": error.get("type", ""),
        }
        for error in exc.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={"detail": errores},
    )


# Todas las rutas de routers/auth.py quedan bajo /api/v1/auth
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Autenticación"])


# GET / : comprobación rápida de que la API responde
@app.get("/", tags=["Root"])
def root():
    return {"mensaje": "API funcionando correctamente"}


# Sirve el frontend en http://127.0.0.1:8000/app (un solo servidor para todo).
# Algunas PC con Windows marcan .js como texto y el navegador bloquea los módulos.
mimetypes.add_type("text/javascript", ".js")
FRONTEND = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/app", StaticFiles(directory=FRONTEND, html=True), name="frontend")
