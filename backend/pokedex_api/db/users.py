from typing import Optional

users_db: list[dict] = []
_user_id_counter = 0


def get_user_by_email(email: str) -> Optional[dict]:
    email_normalizado = email.strip().lower()
    return next((u for u in users_db if u["email"] == email_normalizado), None)


def add_user(nombre: str, apellido: str, email: str, password_hash: str) -> dict:
    global _user_id_counter
    _user_id_counter += 1
    nuevo_usuario = {
        "id": _user_id_counter,
        "nombre": nombre.strip(),
        "apellido": apellido.strip(),
        "email": email.strip().lower(),
        "password_hash": password_hash,
    }
    users_db.append(nuevo_usuario)
    return nuevo_usuario
