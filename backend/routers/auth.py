import hashlib
from fastapi import APIRouter, HTTPException, status
from models import UserRegisterIn, UserLoginIn, UserOut, LoginResponse
from database import get_user_by_email, add_user

router = APIRouter()


def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(datos: UserRegisterIn):
    if get_user_by_email(datos.email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El correo electrónico ya está registrado",
        )

    nuevo = add_user(
        nombre=datos.nombre,
        apellido=datos.apellido,
        email=datos.email,
        password_hash=hash_password(datos.password),
    )
    return nuevo


@router.post("/login", response_model=LoginResponse, status_code=status.HTTP_200_OK)
def login(datos: UserLoginIn):
    usuario = get_user_by_email(datos.email)
    if not usuario or usuario["password_hash"] != hash_password(datos.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Correo o contraseña incorrectos",
        )

    return {
        "mensaje": "Inicio de sesión exitoso",
        "usuario": usuario,
    }
