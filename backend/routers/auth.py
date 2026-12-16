import hashlib
from fastapi import APIRouter, HTTPException, status
from models import UserRegisterIn, UserLoginIn, UserOut, LoginResponse
from database import get_user_by_email, add_user

router = APIRouter()


def hash_password(password: str) -> str:
    """Convierte la contraseña en un hash SHA-256.

    Suficiente para una práctica; en producción conviene bcrypt o argon2.
    """
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(datos: UserRegisterIn):
    """POST /api/v1/auth/register

    201: cuenta creada | 400: correo repetido | 422: datos inválidos.
    """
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
    """POST /api/v1/auth/login

    200: credenciales correctas | 401: correo o contraseña incorrectos
    422: falta un campo o el correo tiene formato inválido.
    """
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
