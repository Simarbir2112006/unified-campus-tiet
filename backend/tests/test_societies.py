def test_list_societies_requires_login(client):
    response = client.get("/societies")
    assert response.status_code == 401


def test_list_societies_returns_created_rows(client, student_headers, sample_societies):
    response = client.get("/societies", params={"search": "Test "}, headers=student_headers)
    assert response.status_code == 200
    body = response.json()
    names = {s["name"] for s in body["items"]}
    assert {"Test Technical Society", "Test Cultural Society"}.issubset(names)
    assert body["total"] >= 2


def test_search_matches_name(client, student_headers, sample_societies):
    response = client.get(
        "/societies", params={"search": "Test Technical Society"}, headers=student_headers
    )
    assert response.status_code == 200
    names = [s["name"] for s in response.json()["items"]]
    assert names == ["Test Technical Society"]


def test_category_filter(client, student_headers, sample_societies):
    response = client.get(
        "/societies",
        params={"category": "Cultural", "search": "Test "},
        headers=student_headers,
    )
    assert response.status_code == 200
    names = [s["name"] for s in response.json()["items"]]
    assert "Test Cultural Society" in names
    assert "Test Technical Society" not in names


def test_categories_endpoint_lists_distinct_values(client, student_headers, sample_societies):
    response = client.get("/societies/categories", headers=student_headers)
    assert response.status_code == 200
    assert {"Technical", "Cultural"}.issubset(set(response.json()))


def test_get_society_by_id(client, student_headers, sample_societies):
    target = sample_societies[0]
    response = client.get(f"/societies/{target.id}", headers=student_headers)
    assert response.status_code == 200
    assert response.json()["name"] == target.name


def test_get_society_not_found_returns_404(client, student_headers):
    response = client.get("/societies/999999999", headers=student_headers)
    assert response.status_code == 404


def test_create_society_requires_admin(client):
    response = client.post(
        "/societies",
        json={"name": "No Auth Society", "category": "Technical", "description": "x"},
    )
    assert response.status_code == 401


def test_admin_can_create_update_delete_society(client, admin_headers):
    create_res = client.post(
        "/societies",
        json={
            "name": "Admin CRUD Test Society",
            "category": "Technical",
            "description": "Created via admin CRUD test.",
        },
        headers=admin_headers,
    )
    assert create_res.status_code == 201
    society_id = create_res.json()["id"]

    update_res = client.patch(
        f"/societies/{society_id}",
        json={"description": "Updated via admin CRUD test."},
        headers=admin_headers,
    )
    assert update_res.status_code == 200
    assert update_res.json()["description"] == "Updated via admin CRUD test."

    delete_res = client.delete(f"/societies/{society_id}", headers=admin_headers)
    assert delete_res.status_code == 200

    get_res = client.get(f"/societies/{society_id}", headers=admin_headers)
    assert get_res.status_code == 404


def test_create_society_duplicate_name_rejected(client, admin_headers, sample_societies):
    response = client.post(
        "/societies",
        json={
            "name": sample_societies[0].name,
            "category": "Technical",
            "description": "Duplicate name attempt.",
        },
        headers=admin_headers,
    )
    assert response.status_code == 400


def test_renaming_to_a_duplicate_name_is_a_400(client, admin_headers, sample_societies):
    first, second = sample_societies
    response = client.patch(f"/societies/{second.id}", json={"name": first.name}, headers=admin_headers)
    assert response.status_code == 400
