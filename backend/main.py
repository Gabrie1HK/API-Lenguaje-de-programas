from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from routers import auth

app = FastAPI(
    title="API Evaluacion - Autenticacion y Consumo",
    version="1.0.0",
)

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


app.include_router(auth.router, prefix="/api/v1/auth", tags=["Autenticación"])


@app.get("/", tags=["Root"])
def root():
    return {"mensaje": "API funcionando correctamente"}
