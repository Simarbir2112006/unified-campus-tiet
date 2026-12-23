import pytest
from sqlmodel import Session, delete

from app.db.session import engine
from app.models.professor import Professor
from app.models.user import User


@pytest.fixture()
def linkable_user(client):
    client.post(
        "/auth/register",
        json={
            "full_name": "Future Faculty",
            "email": "futurefaculty@thapar.edu",
            "password": "FacultyPass123",
        },
    )
    login = client.post(
        "/auth/login", json={"email": "futurefaculty@thapar.edu", "password": "FacultyPass123"}
    )

    yield login.json()["user"]["id"], login.json()["access_token"]

    with Session(engine) as session:
        session.exec(delete(User).where(User.email == "futurefaculty@thapar.edu"))
        session.commit()


def test_link_requires_admin(client, linkable_user, sample_professors):
    user_id, _token = linkable_user
    response = client.post(
        f"/professors/{sample_professors[0].id}/link-user", json={"user_id": user_id}
    )
    assert response.status_code == 401


def test_admin_links_professor_and_grants_faculty_role(
    client, admin_headers, linkable_user, sample_professors
):
    user_id, user_token = linkable_user
    professor = sample_professors[0]

    link_res = client.post(
        f"/professors/{professor.id}/link-user",
        json={"user_id": user_id},
        headers=admin_headers,
    )
    assert link_res.status_code == 200
    assert link_res.json()["linked_user_id"] == user_id

    me_res = client.get("/auth/me", headers={"Authorization": f"Bearer {user_token}"})
    assert me_res.json()["role"] == "faculty"

    unlink_res = client.delete(f"/professors/{professor.id}/link-user", headers=admin_headers)
    assert unlink_res.status_code == 200
    assert unlink_res.json()["linked_user_id"] is None

    me_after = client.get("/auth/me", headers={"Authorization": f"Bearer {user_token}"})
    assert me_after.json()["role"] == "student"


def test_me_endpoint_returns_own_professor_or_403(
    client, admin_headers, linkable_user, sample_professors
):
    user_id, user_token = linkable_user
    professor = sample_professors[0]
    headers = {"Authorization": f"Bearer {user_token}"}

    before = client.get("/professors/me", headers=headers)
    assert before.status_code == 403

    client.post(f"/professors/{professor.id}/link-user", json={"user_id": user_id}, headers=admin_headers)

    after = client.get("/professors/me", headers=headers)
    assert after.status_code == 200
    assert after.json()["id"] == professor.id

    client.delete(f"/professors/{professor.id}/link-user", headers=admin_headers)


def test_cannot_link_same_user_to_two_professors(
    client, admin_headers, linkable_user, sample_professors
):
    user_id, _token = linkable_user
    client.post(
        f"/professors/{sample_professors[0].id}/link-user",
        json={"user_id": user_id},
        headers=admin_headers,
    )
    response = client.post(
        f"/professors/{sample_professors[1].id}/link-user",
        json={"user_id": user_id},
        headers=admin_headers,
    )
    assert response.status_code == 400

    client.delete(f"/professors/{sample_professors[0].id}/link-user", headers=admin_headers)


def test_linking_an_admin_keeps_their_admin_role(client, admin_headers, sample_professors):
    professor_id = sample_professors[0].id
    admin_id = client.get("/auth/me", headers=admin_headers).json()["id"]
    assert client.post(f"/professors/{professor_id}/link-user", json={"user_id": admin_id}, headers=admin_headers).status_code == 200
    assert client.get("/auth/me", headers=admin_headers).json()["role"] == "admin"
    # A linked professor can be neither re-linked to someone else nor deleted.
    assert client.delete(f"/professors/{professor_id}", headers=admin_headers).status_code == 400
    assert client.delete(f"/professors/{professor_id}/link-user", headers=admin_headers).status_code == 200
    assert client.get("/auth/me", headers=admin_headers).json()["role"] == "admin"


def test_linked_professor_cannot_be_relinked_to_another_account(client, admin_headers, linkable_user, sample_professors):
    user_id, _token = linkable_user
    url = f"/professors/{sample_professors[0].id}/link-user"
    admin_id = client.get("/auth/me", headers=admin_headers).json()["id"]
    client.post(url, json={"user_id": user_id}, headers=admin_headers)
    assert client.post(url, json={"user_id": admin_id}, headers=admin_headers).status_code == 400
    client.delete(url, headers=admin_headers)
