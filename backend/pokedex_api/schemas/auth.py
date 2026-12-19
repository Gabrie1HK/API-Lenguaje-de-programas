from typing import Annotated

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from pokedex_api.core.security import (
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    requisitos_password_faltantes,
)

# El recorte evita aceptar nombres solo con espacios.
Nombre = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=2, max_length=50),
]


class UserRegisterIn(BaseModel):
    nombre: Nombre
    apellido: Nombre
    email: EmailStr
    password: str = Field(
        ..., min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH
    )
    confirm_password: str = Field(
        ..., min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH
    )

    @field_validator("password")
    @classmethod
    def validar_politica_password(cls, password: str) -> str:
        faltantes = requisitos_password_faltantes(password)
        if faltantes:
            raise ValueError(
                "La contraseña debe incluir al menos " + ", ".join(faltantes)
            )
        return password

    @model_validator(mode="after")
    def verificar_passwords(self):
        if self.password != self.confirm_password:
            raise ValueError("Las contraseñas no coinciden")
        return self


class UserLoginIn(BaseModel):
    email: EmailStr
    # Sin min_length: una contraseña vacía debe dar 401, no 422.
    password: str


class UserOut(BaseModel):
    id: int
    nombre: str
    apellido: str
    email: EmailStr


class LoginResponse(BaseModel):
    mensaje: str
    usuario: UserOut
