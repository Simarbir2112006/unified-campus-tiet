from app.core.security import get_password_hash, pwd_context, verify_password


def test_default_password_hash_verifies_and_rejects_wrong_password():
    password = "UCMS-Password-Test123!"
    encoded = get_password_hash(password)

    assert encoded.startswith("$pbkdf2-sha256$")
    assert verify_password(password, encoded)
    assert not verify_password("Incorrect-Password123!", encoded)


def test_legacy_bcrypt_hashes_can_be_created_and_verified():
    password = "Legacy-Bcrypt-Test123!"
    encoded = pwd_context.hash(password, scheme="bcrypt")

    assert encoded.startswith("$2b$")
    assert verify_password(password, encoded)
    assert not verify_password("Incorrect-Bcrypt123!", encoded)
