import unittest

from fastapi.testclient import TestClient

from main import app
from pokedex_api.db.users import get_user_by_email

client = TestClient(app)

REGISTER = "/api/v1/auth/register"
LOGIN = "/api/v1/auth/login"

PASSWORD = "Secreta123!"
OTRA_PASSWORD = "OtraClave456!"
EMAIL = "ana.contrato@example.com"


def registrar(email=EMAIL, password=PASSWORD, confirm=None, **cambios):
    datos = {
        "nombre": "Ana",
        "apellido": "Lopez",
        "email": email,
        "password": password,
        "confirm_password": password if confirm is None else confirm,
    }
    datos.update(cambios)
    return client.post(REGISTER, json=datos)


def iniciar(email=EMAIL, password=PASSWORD):
    return client.post(LOGIN, json={"email": email, "password": password})


def asegurar_usuario(email=EMAIL):
    respuesta = registrar(email)
    if respuesta.status_code not in (201, 400):
        raise AssertionError(f"No se pudo preparar el usuario: {respuesta.text}")


def mensajes_422(respuesta):
    return " | ".join(error["msg"] for error in respuesta.json()["detail"])


class RegistroTests(unittest.TestCase):
    def test_registro_correcto_devuelve_201(self):
        respuesta = registrar("nuevo.registro@example.com")

        self.assertEqual(respuesta.status_code, 201)
        cuerpo = respuesta.json()
        self.assertEqual(set(cuerpo), {"id", "nombre", "apellido", "email"})
        self.assertIsInstance(cuerpo["id"], int)
        self.assertEqual(cuerpo["nombre"], "Ana")
        self.assertEqual(cuerpo["apellido"], "Lopez")
        self.assertEqual(cuerpo["email"], "nuevo.registro@example.com")

    def test_passwords_distintas_devuelve_422(self):
        respuesta = registrar("pass.distintas@example.com", confirm=OTRA_PASSWORD)

        self.assertEqual(respuesta.status_code, 422)
        self.assertIsInstance(respuesta.json()["detail"], list)
        self.assertIn("Las contraseñas no coinciden", mensajes_422(respuesta))

    def test_correo_existente_devuelve_400(self):
        email = "duplicado@example.com"
        self.assertEqual(registrar(email).status_code, 201)

        respuesta = registrar("DUPLICADO@Example.com")

        self.assertEqual(respuesta.status_code, 400)
        self.assertEqual(
            respuesta.json()["detail"], "El correo electrónico ya está registrado"
        )

    def test_nombres_solo_espacios_devuelve_422(self):
        respuesta = registrar(
            "espacios@example.com", nombre="   ", apellido="  "
        )
        self.assertEqual(respuesta.status_code, 422)

    def test_password_corta_devuelve_422(self):
        respuesta = registrar("corta@example.com", password="Abcde1!")
        self.assertEqual(respuesta.status_code, 422)

    def test_password_invalida_por_composicion_devuelve_422(self):
        casos = [
            ("sin.mayuscula@example.com", "secreta123!", "mayúscula"),
            ("sin.minuscula@example.com", "SECRETA123!", "minúscula"),
            ("sin.digito@example.com", "Secreta!!!", "dígito"),
            ("sin.especial@example.com", "Secreta123", "carácter especial"),
            ("enie.especial@example.com", "Secretañ1", "carácter especial"),
        ]
        for email, password, requisito in casos:
            with self.subTest(password=password):
                respuesta = registrar(email, password=password)
                self.assertEqual(respuesta.status_code, 422)
                self.assertIn(requisito, mensajes_422(respuesta))

    def test_password_valida_de_8_caracteres_devuelve_201(self):
        respuesta = registrar("longitud.minima@example.com", password="Abcdef1!")
        self.assertEqual(respuesta.status_code, 201)

    def test_registro_guarda_hash_argon2id_no_texto_plano(self):
        email = "hash.argon2@example.com"
        respuesta = registrar(email)

        self.assertEqual(respuesta.status_code, 201)
        usuario = get_user_by_email(email)
        self.assertIsNotNone(usuario)
        self.assertTrue(usuario["password_hash"].startswith("$argon2id$"))
        self.assertNotEqual(usuario["password_hash"], PASSWORD)


class LoginTests(unittest.TestCase):
    def setUp(self):
        asegurar_usuario()

    def test_login_correcto_devuelve_200(self):
        respuesta = iniciar()

        self.assertEqual(respuesta.status_code, 200)
        cuerpo = respuesta.json()
        self.assertEqual(cuerpo["mensaje"], "Inicio de sesión exitoso")
        self.assertEqual(
            set(cuerpo["usuario"]), {"id", "nombre", "apellido", "email"}
        )
        self.assertEqual(cuerpo["usuario"]["email"], EMAIL)

    def test_login_acepta_correo_en_mayusculas(self):
        respuesta = iniciar("ANA.Contrato@Example.com")
        self.assertEqual(respuesta.status_code, 200)

    def test_password_incorrecta_devuelve_401(self):
        respuesta = iniciar(password="Incorrecta1!")

        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(
            respuesta.json()["detail"], "Correo o contraseña incorrectos"
        )

    def test_correo_inexistente_devuelve_401(self):
        respuesta = iniciar("nadie@example.com")

        self.assertEqual(respuesta.status_code, 401)
        self.assertEqual(
            respuesta.json()["detail"], "Correo o contraseña incorrectos"
        )

    def test_password_vacia_devuelve_401(self):
        self.assertEqual(iniciar(password="").status_code, 401)


class NoExposicionDeCredencialesTests(unittest.TestCase):
    def setUp(self):
        asegurar_usuario()

    def verificar_sin_fugas(self, respuesta):
        texto = respuesta.text
        self.assertNotIn(PASSWORD, texto)
        self.assertNotIn(OTRA_PASSWORD, texto)
        self.assertNotIn("password_hash", texto)
        self.assertNotIn("$argon2", texto)

    def test_registro_correcto_no_expone_password(self):
        self.verificar_sin_fugas(registrar("fuga1@example.com"))

    def test_registro_duplicado_no_expone_password(self):
        self.verificar_sin_fugas(registrar("fuga2@example.com"))
        self.verificar_sin_fugas(registrar("fuga2@example.com"))

    def test_registro_422_no_reenvia_password(self):
        respuesta = registrar("fuga3@example.com", confirm=OTRA_PASSWORD)
        self.assertEqual(respuesta.status_code, 422)
        self.verificar_sin_fugas(respuesta)

    def test_login_correcto_no_expone_password(self):
        self.verificar_sin_fugas(iniciar())

    def test_login_incorrecto_no_expone_password(self):
        self.verificar_sin_fugas(iniciar(password="Incorrecta1!"))


if __name__ == "__main__":
    unittest.main()
