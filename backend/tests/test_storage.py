import re
from types import SimpleNamespace

import pytest
from botocore.exceptions import ClientError
from fastapi import HTTPException

from app.core import storage

PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02"
    b"\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0\x00\x00\x03\x01"
    b"\x01\x00\x18\xdd\x8d\xb0\x00\x00\x00\x00IEND\xaeB`\x82"
)


def local_settings(tmp_path, **overrides):
    settings = {
        "image_storage_backend": "local",
        "upload_dir": str(tmp_path),
        "max_upload_size_mb": 1,
        "s3_endpoint_url": "",
        "s3_region": "eu-west-1",
        "s3_bucket": "",
        "s3_access_key_id": SimpleNamespace(get_secret_value=lambda: ""),
        "s3_secret_access_key": SimpleNamespace(get_secret_value=lambda: ""),
    }
    settings.update(overrides)
    return SimpleNamespace(**settings)


class FakeBody:
    def __init__(self, content):
        self.content = content
        self.closed = False

    def iter_chunks(self, chunk_size):
        yield self.content

    def close(self):
        self.closed = True


class FakeS3:
    def __init__(self):
        self.puts = []
        self.gets = []
        self.deletes = []
        self.body = FakeBody(PNG_BYTES)

    def put_object(self, **kwargs):
        self.puts.append(kwargs)

    def get_object(self, **kwargs):
        self.gets.append(kwargs)
        return {"Body": self.body, "ContentType": "image/png"}

    def delete_object(self, **kwargs):
        self.deletes.append(kwargs)


def test_local_storage_uses_validated_type_and_safe_unique_name(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "get_settings", lambda: local_settings(tmp_path))

    path = storage.save_photo_bytes(PNG_BYTES, "image/png")
    filename = path.removeprefix("/uploads/")

    assert re.fullmatch(r"[0-9a-f]{32}\.png", filename)
    assert (tmp_path / filename).read_bytes() == PNG_BYTES
    response = storage.get_photo(filename)
    assert response.media_type == "image/png"


def test_s3_client_uses_supabase_signature_v4_and_path_addressing(monkeypatch):
    settings = local_settings(
        ".",
        image_storage_backend="s3",
        s3_endpoint_url="https://project-ref.storage.supabase.co/storage/v1/s3",
        s3_region="eu-west-1",
        s3_bucket="ucms-images",
        s3_access_key_id=SimpleNamespace(get_secret_value=lambda: "access"),
        s3_secret_access_key=SimpleNamespace(get_secret_value=lambda: "secret"),
    )
    client_args = {}
    monkeypatch.setattr(storage, "get_settings", lambda: settings)
    monkeypatch.setattr(storage.boto3, "client", lambda service, **kwargs: client_args.update(service=service, **kwargs))

    storage._s3_client()

    assert client_args["service"] == "s3"
    assert client_args["endpoint_url"] == settings.s3_endpoint_url
    assert client_args["region_name"] == "eu-west-1"
    assert client_args["config"].signature_version == "s3v4"
    assert client_args["config"].s3["addressing_style"] == "path"


def test_storage_rejects_mismatched_or_oversized_uploads(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "get_settings", lambda: local_settings(tmp_path))

    with pytest.raises(HTTPException, match="supported image"):
        storage.save_photo_bytes(PNG_BYTES, "image/jpeg")
    with pytest.raises(HTTPException, match="smaller"):
        storage.save_photo_bytes(PNG_BYTES + b"x" * (1024 * 1024), "image/png")
    with pytest.raises(HTTPException, match="supported image"):
        storage.save_photo_bytes(b"not an image", "image/png")


def test_s3_storage_upload_retrieval_and_delete_use_same_private_key(tmp_path, monkeypatch):
    settings = local_settings(
        tmp_path,
        image_storage_backend="s3",
        s3_bucket="ucms-images",
    )
    fake_s3 = FakeS3()
    monkeypatch.setattr(storage, "get_settings", lambda: settings)
    monkeypatch.setattr(storage, "_s3_client", lambda: fake_s3)

    path = storage.save_photo_bytes(PNG_BYTES, "image/png")
    filename = path.removeprefix("/uploads/")
    assert fake_s3.puts == [
        {
            "Bucket": "ucms-images",
            "Key": filename,
            "Body": PNG_BYTES,
            "ContentType": "image/png",
            "CacheControl": "public, max-age=86400",
        }
    ]

    response = storage.get_photo(filename)
    assert response.media_type == "image/png"
    assert response.body_iterator is not None
    assert fake_s3.body.closed is False
    assert fake_s3.gets == [{"Bucket": "ucms-images", "Key": filename}]
    storage.delete_photo(path)
    assert fake_s3.deletes == [{"Bucket": "ucms-images", "Key": filename}]


def test_s3_delete_also_removes_a_legacy_local_copy(tmp_path, monkeypatch):
    settings = local_settings(tmp_path, image_storage_backend="s3", s3_bucket="ucms-images")
    legacy_path = tmp_path / "legacy.png"
    legacy_path.write_bytes(PNG_BYTES)
    fake_s3 = FakeS3()
    monkeypatch.setattr(storage, "get_settings", lambda: settings)
    monkeypatch.setattr(storage, "_s3_client", lambda: fake_s3)

    storage.delete_photo("/uploads/legacy.png")

    assert fake_s3.deletes == [{"Bucket": "ucms-images", "Key": "legacy.png"}]
    assert not legacy_path.exists()


def test_s3_missing_object_falls_back_to_existing_local_path(tmp_path, monkeypatch):
    settings = local_settings(tmp_path, image_storage_backend="s3", s3_bucket="ucms-images")
    (tmp_path / "legacy.png").write_bytes(PNG_BYTES)
    monkeypatch.setattr(storage, "get_settings", lambda: settings)

    class MissingS3:
        def get_object(self, **_kwargs):
            raise ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")

    monkeypatch.setattr(storage, "_s3_client", lambda: MissingS3())

    assert storage.get_photo("legacy.png").media_type == "image/png"


def test_local_migration_is_dry_run_by_default(tmp_path, monkeypatch):
    (tmp_path / "legacy.png").write_bytes(PNG_BYTES)
    settings = local_settings(tmp_path, image_storage_backend="s3", s3_bucket="ucms-images")
    monkeypatch.setattr(storage, "get_settings", lambda: settings)
    fake_s3 = FakeS3()
    monkeypatch.setattr(storage, "_s3_client", lambda: fake_s3)

    assert storage.migrate_local_uploads_to_s3() == {"uploaded": 1, "skipped": 0}
    assert fake_s3.puts == []


def test_local_migration_uploads_to_same_s3_key(tmp_path, monkeypatch):
    (tmp_path / "legacy.png").write_bytes(PNG_BYTES)
    settings = local_settings(tmp_path, image_storage_backend="s3", s3_bucket="ucms-images")
    monkeypatch.setattr(storage, "get_settings", lambda: settings)

    class MigrationS3(FakeS3):
        def head_object(self, **_kwargs):
            raise ClientError({"Error": {"Code": "404"}}, "HeadObject")

    fake_s3 = MigrationS3()
    monkeypatch.setattr(storage, "_s3_client", lambda: fake_s3)

    assert storage.migrate_local_uploads_to_s3(apply=True) == {"uploaded": 1, "skipped": 0}
    assert fake_s3.puts[0]["Key"] == "legacy.png"
