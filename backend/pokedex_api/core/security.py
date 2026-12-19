from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 100

_hasher = PasswordHasher()


def requisitos_password_faltantes(password: str) -> list[str]:
    reglas = (
        ("una letra mayúscula", any(c.isupper() for c in password)),
        ("una letra minúscula", any(c.islower() for c in password)),
        ("un dígito", any(c.isdecimal() for c in password)),
        # Letras (incluidas ñ y acentos), números y espacios no son especiales.
        (
            "un carácter especial",
            any(not c.isalnum() and not c.isspace() for c in password),
        ),
    )
    return [descripcion for descripcion, cumple in reglas if not cumple]


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False
