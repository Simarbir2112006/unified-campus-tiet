import logging
import mimetypes
import uuid
from pathlib import Path

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from fastapi import HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from starlette.background import BackgroundTask
from starlette.responses import FileResponse, Response, StreamingResponse

from app.core.config import get_settings

logger = logging.getLogger(__name__)

ALLOWED_CONTENT_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}


def _sniff_image_type(data: bytes) -> str | None:
    """Determine the image type from its signature, not the upload header."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def _local_upload_dirs() -> tuple[Path, ...]:
    settings = get_settings()
    return (
        Path(settings.upload_dir),
        Path(__file__).resolve().parent.parent.parent / "uploads",
    )


def _local_upload_dir() -> Path:
    for directory in _local_upload_dirs():
        try:
            directory.mkdir(parents=True, exist_ok=True)
            return directory
        except OSError:
            continue
    raise HTTPException(status_code=500, detail="Image storage is unavailable")


def _safe_filename(filename: str) -> str:
    if (
        not filename
        or filename in (".", "..")
        or Path(filename).name != filename
        or "/" in filename
        or "\\" in filename
    ):
        raise HTTPException(status_code=404, detail="Image not found")
    return filename


def _s3_client():
    settings = get_settings()
    return boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_url,
        region_name=settings.s3_region,
        aws_access_key_id=settings.s3_access_key_id.get_secret_value(),
        aws_secret_access_key=settings.s3_secret_access_key.get_secret_value(),
        config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
    )


def save_photo_bytes(contents: bytes, content_type: str | None = None, filename: str | None = None) -> str:
    """Validate and persist an image, returning its stable API path."""
    settings = get_settings()
    if not contents:
        raise HTTPException(status_code=400, detail="Uploaded photo is empty")

    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(contents) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"Photo must be smaller than {settings.max_upload_size_mb}MB",
        )

    sniffed_type = _sniff_image_type(contents)
    if sniffed_type is None or (content_type and content_type != sniffed_type):
        raise HTTPException(status_code=400, detail="Photo content is not a valid supported image")

    extension = ALLOWED_CONTENT_TYPES[sniffed_type]
    object_name = _safe_filename(filename or f"{uuid.uuid4().hex}{extension}")
    if Path(object_name).suffix.lower() != extension:
        raise HTTPException(status_code=400, detail="Photo filename does not match its image content")

    if settings.image_storage_backend == "s3":
        try:
            _s3_client().put_object(
                Bucket=settings.s3_bucket,
                Key=object_name,
                Body=contents,
                ContentType=sniffed_type,
                CacheControl="public, max-age=86400",
            )
        except (BotoCoreError, ClientError):
            logger.exception("S3-compatible image upload failed")
            raise HTTPException(status_code=503, detail="Image storage is unavailable") from None
    else:
        try:
            (_local_upload_dir() / object_name).write_bytes(contents)
        except OSError:
            logger.exception("Local image upload failed")
            raise HTTPException(status_code=500, detail="Image storage is unavailable") from None

    return f"/uploads/{object_name}"


async def save_photo(photo: UploadFile) -> str:
    settings = get_settings()
    if photo.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(status_code=400, detail="Photo must be a JPEG, PNG, WEBP or GIF image")

    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    contents = await photo.read(max_bytes + 1)
    return await run_in_threadpool(save_photo_bytes, contents, photo.content_type)


def _local_photo_response(filename: str) -> Response:
    for directory in _local_upload_dirs():
        path = directory / filename
        if path.is_file():
            content_type, _ = mimetypes.guess_type(path.name)
            if content_type not in ALLOWED_CONTENT_TYPES:
                raise HTTPException(status_code=404, detail="Image not found")
            return FileResponse(path, media_type=content_type, headers={"Cache-Control": "public, max-age=86400"})
    raise HTTPException(status_code=404, detail="Image not found")


def get_photo(filename: str) -> Response:
    """Serve an image through the API; the object storage bucket stays private."""
    filename = _safe_filename(filename)
    settings = get_settings()
    if settings.image_storage_backend != "s3":
        return _local_photo_response(filename)

    try:
        stored = _s3_client().get_object(Bucket=settings.s3_bucket, Key=filename)
    except ClientError as exc:
        code = exc.response.get("Error", {}).get("Code")
        if code not in ("NoSuchKey", "404", "NotFound"):
            logger.exception("S3-compatible image retrieval failed")
            raise HTTPException(status_code=502, detail="Image storage is unavailable") from None
        # This fallback lets old local paths continue to work while local files
        # are being copied to object storage with the same filename as the object key.
        return _local_photo_response(filename)
    except BotoCoreError:
        logger.exception("S3-compatible image retrieval failed")
        raise HTTPException(status_code=502, detail="Image storage is unavailable") from None

    body = stored["Body"]
    content_type = stored.get("ContentType", "application/octet-stream")
    if content_type not in ALLOWED_CONTENT_TYPES:
        body.close()
        raise HTTPException(status_code=404, detail="Image not found")
    return StreamingResponse(
        body.iter_chunks(chunk_size=64 * 1024),
        media_type=content_type,
        headers={"Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff"},
        background=BackgroundTask(body.close),
    )


def delete_photo(photo_url_path: str | None) -> None:
    if not photo_url_path:
        return

    filename = photo_url_path.split("?", 1)[0].rsplit("/", 1)[-1]
    try:
        filename = _safe_filename(filename)
    except HTTPException:
        logger.warning("Skipped deletion for invalid stored image path")
        return

    settings = get_settings()
    if settings.image_storage_backend == "s3":
        try:
            _s3_client().delete_object(Bucket=settings.s3_bucket, Key=filename)
        except (BotoCoreError, ClientError):
            logger.exception("S3-compatible image deletion failed for %s", filename)

    # Also remove a same-named legacy local copy after migration or when storage
    # retrieval has fallen back to the old development upload directory.
    for directory in _local_upload_dirs():
        try:
            (directory / filename).unlink(missing_ok=True)
        except OSError:
            logger.exception("Local image deletion failed for %s", filename)


def migrate_local_uploads_to_s3(apply: bool = False) -> dict[str, int]:
    """Copy existing local files to same-named private S3 keys without DB edits."""
    settings = get_settings()
    if settings.image_storage_backend != "s3":
        raise ValueError("Set IMAGE_STORAGE_BACKEND=s3 and its environment variables before migration")

    seen: set[str] = set()
    uploaded = skipped = 0
    for directory in _local_upload_dirs():
        if not directory.is_dir():
            continue
        for path in sorted(directory.iterdir()):
            if not path.is_file() or path.name in seen:
                continue
            seen.add(path.name)
            max_bytes = settings.max_upload_size_mb * 1024 * 1024
            if path.stat().st_size > max_bytes:
                raise ValueError(f"Existing image exceeds configured size limit: {path}")
            contents = path.read_bytes()
            content_type = _sniff_image_type(contents)
            if content_type is None or path.suffix.lower() != ALLOWED_CONTENT_TYPES[content_type]:
                raise ValueError(f"Unsupported existing image file: {path}")
            if not apply:
                uploaded += 1
                continue
            client = _s3_client()
            try:
                client.head_object(Bucket=settings.s3_bucket, Key=path.name)
                skipped += 1
                continue
            except ClientError as exc:
                if exc.response.get("Error", {}).get("Code") not in ("404", "NoSuchKey", "NotFound"):
                    raise
            client.put_object(
                Bucket=settings.s3_bucket,
                Key=_safe_filename(path.name),
                Body=contents,
                ContentType=content_type,
                CacheControl="public, max-age=86400",
            )
            uploaded += 1

    return {"uploaded": uploaded, "skipped": skipped}
