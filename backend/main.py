import mimetypes

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from pokedex_api.core.config import (
    API_TITLE,
    API_VERSION,
    AUTH_PREFIX,
    CORS_ORIGINS,
    FRONTEND_DIR,
)
from pokedex_api.routers import auth

# Evita que Windows sirva .js como texto y bloquee los módulos.
mimetypes.add_type("text/javascript", ".js")


def crear_app() -> FastAPI:
    app = FastAPI(title=API_TITLE, version=API_VERSION)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request, exc: RequestValidationError
    ):
        """Devuelve los 422 sin reenviar el cuerpo recibido (contraseñas)."""
        errores = [
            {
                "loc": list(error.get("loc", [])),
                "msg": error.get("msg", ""),
                "type": error.get("type", ""),
            }
            for error in exc.errors()
        ]
        return JSONResponse(status_code=422, content={"detail": errores})

    @app.get("/", tags=["Root"])
    def root():
        return {"mensaje": "API funcionando correctamente"}

    app.include_router(auth.router, prefix=AUTH_PREFIX, tags=["Autenticación"])
    app.mount("/app", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
    return app


app = crear_app()
