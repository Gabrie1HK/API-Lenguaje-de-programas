"""Pruebas de contrato HTTP para /api/v1/auth.

Ejecutar desde la carpeta backend:

    python -m unittest discover -s tests -v

No requieren un servidor en ejecucion: usan el TestClient de FastAPI.
"""

import unittest

from fastapi.testclient import TestClient

from main import app

client = TestClient(app)

REGISTER = "/api/v1/auth/register"
LOGIN = "/api/v1/auth/login"

PASSWORD = "secreta123"
EMAIL = "ana.contrato@example.com"


def payload_registro(email=EMAIL, password=PASSWORD, confirm=None):
    return {
        "nombre": "Ana",
        "apellido": "Lopez",
        "email": email,
        "password": password,
        "confirm_password": password if confirm is None else confirm,
    }


def asegurar_usuario(email=EMAIL):
    """Registra el usuario si aun no existe (la BD vive en memoria)."""
    respuesta = client.post(REGISTER, json=payload_registro(email))
    if respuesta.status_code == 400:
        return
    if respuesta.status_code != 201:
        raise AssertionError(f"No se pudo preparar el usuario: {respuesta.text}")


class RegistroTests(unittest.TestCase):
    def test_registro_correcto_devuelve_201(self):
        respuesta = client.post(
            REGISTER, json=payload_registro("nuevo.registro@example.com")
        )

        self.assertEqual(respuesta.status_code, 201)
        cuerpo = respuesta.json()
        self.assertEqual(
            set(cuerpo), {"id", "nombre", "apellido", "email"}
        )
        self.assertIsInstance(cuerpo["id"], int)
        self.assertEqual(cuerpo["nombre"], "Ana")
        self.assertEqual(cuerpo["apellido"], "Lopez")
        self.assertEqual(cuerpo["email"], "nuevo.registro@example.com")

    def test_passwords_distintas_devuelve_422(self):
        respuesta = client.post(
            REGISTER,
            json=payload_registro(
                "pass.distintas@example.com", confirm="otraClave456"
            ),
        )

        self.assertEqual(respuesta.status_code, 422)
        detalle = respuesta.json()["detail"]
        self.assertIsInstance(detalle, list)
        mensajes = " | ".join(error["msg"] for error in detalle)
        self.assertIn("Las contraseñas no coinciden", mensajes)

    def test_correo_existente_devuelve_400(self):
        email = "duplicado@example.com"
        primera = client.post(REGISTER, json=payload_registro(email))
        self.assertEqual(primera.status_code, 201)

        # El correo se compara sin distinguir mayusculas.
        segunda = client.post(
            REGISTER, json=payload_registro("DUPLICADO@Example.com")
        )

        self.assertEqual(segunda.status_code, 400)
        self.assertEqual(
            segunda.json()["detail"], "El correo electrónico ya está registrado"
        )

    def test_nombres_solo_espacios_devuelve_422(self):
        datos = payload_registro("espacios@example.com")
        datos["nombre"] = "   "
        datos["apellido"] = "  "

        respuesta = client.post(REGISTER, json=datos)

        self.assertEqual(respuesta.status_code, 422)

    def test_password_corta_devuelve_422(self):
        datos = payload_registro("corta@example.com", password="abc", confirm="abc")

        respuesta = client.post(REGISTER, json=datos)

        self.assertEqual(respuesta.status_code, 422)


class LoginTests(unittest.TestCase):
    def setUp(self):
        asegurar_usuario()

    def test_login_correcto_devuelve_200(self):
        respuesta = client.post(
            LOGIN, json={"email": EMAIL, "password": PASSWORD}
        )

        self.assertEqual(respuesta.status_code, 200)
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["mensaje"], "Inicio de sesión exitoso")
        self.assertEqual(
            set(cuerpo["usuario"]), {"id", "nombre", "apellido", "email"}
        )
        self.assertEqual(cuerpo["usuario"]["email"], EMAIL)

    def test_login_acepta_correo_en_mayusculas(self):
        respuesta = client.post(
            LOGIN, json={"email": "ANA.Contrato@Example.com", "password": PASSWORD}
        )

        self.assertEqual(respuesta.status_code, 200)

    def test_password_incorrecta_devuelve_401(self):
        respuesta = client.post(
            LOGIN, json={"email": EMAIL, "password": "incorrecta"}
        )

        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(
            respuesta.json()["detail"], "Correo o contraseña incorrectos"
        )

    def test_correo_inexistente_devuelve_401(self):
        respuesta = client.post(
            LOGIN, json={"email": "nadie@example.com", "password": PASSWORD}
        )

        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(
            respuesta.json()["detail"], "Correo o contraseña incorrectos"
        )

    def test_password_vacia_devuelve_401(self):
        respuesta = client.post(LOGIN, json={"email": EMAIL, "password": ""})

        self.assertEqual(respuesta.status_code, 401)


class NoExposicionDeCredencialesTests(unittest.TestCase):
    """Ninguna respuesta debe contener la contrasena ni un hash."""

    def setUp(self):
        asegurar_usuario()

    def verificar_sin_fugas(self, respuesta):
        texto = respuesta.text
        self.assertNotIn(PASSWORD, texto)
        self.assertNotIn("otraClave456", texto)
        self.assertNotIn("password_hash", texto)

    def test_registro_correcto_no_expone_password(self):
        self.verificar_sin_fugas(
            client.post(REGISTER, json=payload_registro("fuga1@example.com"))
        )

    def test_registro_duplicado_no_expone_password(self):
        self.verificar_sin_fugas(
            client.post(REGISTER, json=payload_registro("fuga2@example.com"))
        )
        self.verificar_sin_fugas(
            client.post(REGISTER, json=payload_registro("fuga2@example.com"))
        )

    def test_registro_422_no_reenvia_password(self):
        respuesta = client.post(
            REGISTER,
            json=payload_registro("fuga3@example.com", confirm="otraClave456"),
        )
        self.assertEqual(respuesta.status_code, 422)
        self.verificar_sin_fugas(respuesta)

    def test_login_correcto_no_expone_password(self):
        self.verificar_sin_fugas(
            client.post(LOGIN, json={"email": EMAIL, "password": PASSWORD})
        )

    def test_login_incorrecto_no_expone_password(self):
        self.verificar_sin_fugas(
            client.post(LOGIN, json={"email": EMAIL, "password": "incorrecta"})
        )


if __name__ == "__main__":
    unittest.main()
