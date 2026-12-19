import unittest

from pokedex_api.core.security import hash_password, verify_password

PASSWORD = "Secreta123!"


class HashPasswordTests(unittest.TestCase):
    def test_hash_usa_argon2id(self):
        resultado = hash_password(PASSWORD)

        self.assertTrue(resultado.startswith("$argon2id$"))
        self.assertNotEqual(resultado, PASSWORD)

    def test_hash_usa_sal_aleatoria(self):
        self.assertNotEqual(hash_password(PASSWORD), hash_password(PASSWORD))

    def test_verify_acepta_password_correcta(self):
        self.assertTrue(verify_password(hash_password(PASSWORD), PASSWORD))

    def test_verify_rechaza_password_incorrecta(self):
        self.assertFalse(verify_password(hash_password(PASSWORD), "OtraClave456!"))

    def test_verify_rechaza_hash_invalido(self):
        self.assertFalse(verify_password("no-es-un-hash", PASSWORD))


if __name__ == "__main__":
    unittest.main()
