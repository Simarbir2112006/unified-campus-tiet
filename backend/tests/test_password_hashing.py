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


def test_very_long_passwords_get_a_validation_error_never_a_500(client):
    long_password = "A1b" * 400  # 1200 chars, over every schema limit
    register = client.post("/auth/register", json={"full_name": "Long Pw", "email": "longpw_be23@thapar.edu",
                                                    "password": long_password})
    login = client.post("/auth/login", json={"email": "longpw_be23@thapar.edu", "password": long_password})
    set_password = client.post("/auth/set-password", json={"token": "t" * 40, "password": long_password})
    assert (register.status_code, login.status_code, set_password.status_code) == (422, 422, 422)


def test_longest_allowed_password_and_legacy_bcrypt_do_not_crash():
    longest = "Zz9!" * 256  # 1024 chars: the largest login/set-password accepts
    assert verify_password(longest, get_password_hash(longest))
    legacy = pwd_context.hash(longest[:72], scheme="bcrypt")  # bcrypt only ever uses 72 bytes
    assert verify_password(longest[:72], legacy)
    assert not verify_password("different", legacy)
