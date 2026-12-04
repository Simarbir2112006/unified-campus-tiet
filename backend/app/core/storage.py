import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile

from app.core.config import get_settings

ALLOWED_CONTENT_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}


def _sniff_image_type(data: bytes) -> str | None:
    """Content type from the file's magic bytes - the client-sent
    content-type header is trivially spoofed."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


async def save_photo(photo: UploadFile) -> str:
    """Validates and saves an uploaded image, returning its public /uploads path.

    The saved filename/extension is derived strictly from the validated
    content-type, never from the client-supplied filename, so a spoofed
    content-type cannot be used to plant a file with an executable extension.
    """
    settings = get_settings()

    if photo.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Photo must be a JPEG, PNG, WEBP or GIF image",
        )

    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    contents = await photo.read(max_bytes + 1)  # bounded: never buffer an oversized upload whole

    if not contents:
        raise HTTPException(status_code=400, detail="Uploaded photo is empty")

    if len(contents) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"Photo must be smaller than {settings.max_upload_size_mb}MB",
        )

    sniffed = _sniff_image_type(contents)
    if sniffed is None:
        raise HTTPException(status_code=400, detail="Photo content is not a valid JPEG, PNG, WEBP or GIF image")

    extension = ALLOWED_CONTENT_TYPES[sniffed]
    filename = f"{uuid.uuid4().hex}{extension}"

    upload_dir = Path(settings.upload_dir)
    try:
        upload_dir.mkdir(parents=True, exist_ok=True)
    except Exception:
        upload_dir = Path(__file__).resolve().parent.parent.parent / "uploads"
        upload_dir.mkdir(parents=True, exist_ok=True)
    (upload_dir / filename).write_bytes(contents)

    return f"/uploads/{filename}"


def delete_photo(photo_url_path: str | None) -> None:
    """Removes a previously uploaded photo from disk if it exists."""
    if not photo_url_path:
        return

    filename = photo_url_path.rsplit("/", 1)[-1]
    if not filename:
        return

    settings = get_settings()
    for base_dir in (
        Path(settings.upload_dir),
        Path(__file__).resolve().parent.parent.parent / "uploads",
    ):
        try:
            (base_dir / filename).unlink(missing_ok=True)
        except Exception:
            pass
