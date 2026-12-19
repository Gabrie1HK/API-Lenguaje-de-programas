from fastapi import APIRouter, HTTPException, status

from pokedex_api.schemas.auth import (
    LoginResponse,
    UserLoginIn,
    UserOut,
    UserRegisterIn,
)
from pokedex_api.services.auth_service import autenticar_usuario, registrar_usuario

router = APIRouter()


@router.post(
    "/register", response_model=UserOut, status_code=status.HTTP_201_CREATED
)
def register(datos: UserRegisterIn):
    usuario = registrar_usuario(datos)
    if usuario is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El correo electrónico ya está registrado",
        )
    return usuario


@router.post(
    "/login", response_model=LoginResponse, status_code=status.HTTP_200_OK
)
def login(datos: UserLoginIn):
    usuario = autenticar_usuario(datos.email, datos.password)
    if usuario is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Correo o contraseña incorrectos",
        )

    return {
        "mensaje": "Inicio de sesión exitoso",
        "usuario": usuario,
    }
