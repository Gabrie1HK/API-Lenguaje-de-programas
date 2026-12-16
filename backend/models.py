from typing import Annotated

from pydantic import BaseModel, EmailStr, Field, StringConstraints, model_validator

# Se recortan los espacios antes de validar la longitud para que un nombre
# formado solo por espacios no pase como valido.
Nombre = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=50)]


class UserRegisterIn(BaseModel):
    """Datos que recibe POST /register."""

    nombre: Nombre
    apellido: Nombre
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=100)
    confirm_password: str = Field(..., min_length=6, max_length=100)

    @model_validator(mode="after")
    def verificar_passwords(self):
        """Rechaza el registro (422) si las dos contraseñas no coinciden."""
        if self.password != self.confirm_password:
            raise ValueError("Las contraseñas no coinciden")
        return self


class UserLoginIn(BaseModel):
    """Datos que recibe POST /login."""

    email: EmailStr
    # Sin min_length: una contrasena vacia es una credencial invalida y debe
    # responder 401, no 422.
    password: str


class UserOut(BaseModel):
    """Usuario que se devuelve al cliente (nunca incluye la contraseña)."""

    id: int
    nombre: str
    apellido: str
    email: EmailStr


class LoginResponse(BaseModel):
    """Respuesta de un login exitoso."""

    mensaje: str
    usuario: UserOut
