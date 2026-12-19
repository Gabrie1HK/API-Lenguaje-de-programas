from typing import Optional

from pokedex_api.core.security import hash_password, verify_password
from pokedex_api.db.users import add_user, get_user_by_email
from pokedex_api.schemas.auth import UserRegisterIn


def registrar_usuario(datos: UserRegisterIn) -> Optional[dict]:
    if get_user_by_email(datos.email):
        return None

    return add_user(
        nombre=datos.nombre,
        apellido=datos.apellido,
        email=datos.email,
        password_hash=hash_password(datos.password),
    )


def autenticar_usuario(email: str, password: str) -> Optional[dict]:
    usuario = get_user_by_email(email)
    if not usuario or not verify_password(usuario["password_hash"], password):
        return None
    return usuario
