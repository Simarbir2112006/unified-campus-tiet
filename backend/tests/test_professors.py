def test_list_professors_requires_login(client):
    response = client.get("/professors")
    assert response.status_code == 401


def test_list_professors_returns_created_rows(client, student_headers, sample_professors):
    response = client.get(
        "/professors", params={"search": "Test Professor"}, headers=student_headers
    )
    assert response.status_code == 200
    body = response.json()
    names = {p["name"] for p in body["items"]}
    assert {"Test Professor Alpha", "Test Professor Beta"}.issubset(names)
    assert body["total"] >= 2


def test_search_matches_name(client, student_headers, sample_professors):
    response = client.get("/professors", params={"search": "Alpha"}, headers=student_headers)
    assert response.status_code == 200
    names = [p["name"] for p in response.json()["items"]]
    assert names == ["Test Professor Alpha"]


def test_search_matches_subjects(client, student_headers, sample_professors):
    response = client.get(
        "/professors", params={"search": "Thermodynamics"}, headers=student_headers
    )
    assert response.status_code == 200
    names = [p["name"] for p in response.json()["items"]]
    assert "Test Professor Beta" in names


def test_department_filter(client, student_headers, sample_professors):
    response = client.get(
        "/professors", params={"department": "Mechanical"}, headers=student_headers
    )
    assert response.status_code == 200
    names = [p["name"] for p in response.json()["items"]]
    assert names == ["Test Professor Beta"]


def test_department_filter_all_returns_everything(client, student_headers, sample_professors):
    response = client.get(
        "/professors",
        params={"department": "All", "search": "Test Professor"},
        headers=student_headers,
    )
    assert response.status_code == 200
    names = {p["name"] for p in response.json()["items"]}
    assert {"Test Professor Alpha", "Test Professor Beta"}.issubset(names)


def test_pagination_limit_is_respected(client, student_headers, sample_professors):
    response = client.get(
        "/professors", params={"limit": 1, "offset": 0}, headers=student_headers
    )
    assert response.status_code == 200
    body = response.json()
    assert len(body["items"]) == 1
    assert body["limit"] == 1
    assert body["offset"] == 0


def test_departments_endpoint_lists_distinct_values(client, student_headers, sample_professors):
    response = client.get("/professors/departments", headers=student_headers)
    assert response.status_code == 200
    assert {"Computer Science", "Mechanical"}.issubset(set(response.json()))


def test_get_professor_by_id_returns_full_profile(client, student_headers, sample_professors):
    target = sample_professors[0]
    response = client.get(f"/professors/{target.id}", headers=student_headers)
    assert response.status_code == 200
    body = response.json()
    assert body["official_email"] == target.official_email
    assert body["department"] == target.department


def test_get_professor_not_found_returns_404(client, student_headers):
    response = client.get("/professors/999999999", headers=student_headers)
    assert response.status_code == 404


def test_get_professor_invalid_id_returns_422(client, student_headers):
    response = client.get("/professors/not-an-id", headers=student_headers)
    assert response.status_code == 422


def test_create_professor_requires_admin(client):
    response = client.post(
        "/professors",
        json={"name": "No Auth Prof", "department": "CSE", "designation": "Professor"},
    )
    assert response.status_code == 401


def test_admin_can_create_update_delete_professor(client, admin_headers):
    create_res = client.post(
        "/professors",
        json={
            "name": "Admin CRUD Test Professor",
            "department": "Computer Science",
            "designation": "Professor",
            "official_email": "admin.crud.test@example.com",
        },
        headers=admin_headers,
    )
    assert create_res.status_code == 201
    professor_id = create_res.json()["id"]

    update_res = client.patch(
        f"/professors/{professor_id}",
        json={"cabin": "101, Block A"},
        headers=admin_headers,
    )
    assert update_res.status_code == 200
    assert update_res.json()["cabin"] == "101, Block A"

    delete_res = client.delete(f"/professors/{professor_id}", headers=admin_headers)
    assert delete_res.status_code == 200

    get_res = client.get(f"/professors/{professor_id}", headers=admin_headers)
    assert get_res.status_code == 404


def test_editing_to_a_duplicate_email_is_a_400(client, admin_headers, sample_professors):
    first, second = sample_professors
    response = client.patch(f"/professors/{second.id}", json={"official_email": first.official_email}, headers=admin_headers)
    assert response.status_code == 400
