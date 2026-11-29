"""RESPONDA Image Processing & Upload Service.

Requirements (PROJECT.md §6 & §14):
- Accept JPG, JPEG, PNG <= 10 MB.
- Decode with Pillow (never trust file extension).
- Validate MIME type and file signature / magic bytes.
- Reject corrupt or unsupported files.
- Generate random UUID storage filename (never preserve user filename).
- Strip unnecessary EXIF metadata.
- Store privately in upload directory (never served statically).
- Record file size, format and upload timestamp.
"""

from __future__ import annotations

import io
import os
import uuid
from typing import Tuple
from PIL import Image, ImageOps
from fastapi import HTTPException, UploadFile, status
from app.core.config import settings

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB

# Magic byte signatures
MAGIC_BYTES = {
    "image/jpeg": [b"\xff\xd8\xff"],
    "image/png": [b"\x89PNG\r\n\x1a\n"],
}


def validate_magic_bytes(header: bytes) -> str:
    """Check magic bytes to determine true image format."""
    for mime_type, signatures in MAGIC_BYTES.items():
        for sig in signatures:
            if header.startswith(sig):
                return mime_type
    return "unknown"


async def process_and_save_upload(file: UploadFile) -> Tuple[str, str, int]:
    """
    Validate, sanitize, strip EXIF and save an uploaded chest image.

    Returns:
        (storage_path, detected_mime_type, file_size)
    """
    contents = await file.read()
    file_size = len(contents)

    if file_size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if file_size > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds 10 MB limit. Actual size: {file_size / (1024 * 1024):.1f} MB.",
        )

    # 1. Magic bytes validation
    detected_mime = validate_magic_bytes(contents[:16])
    if detected_mime == "unknown":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image format. Only JPEG and PNG files are accepted.",
        )

    # 2. Pillow decoding verification (checks integrity and corrupt bytes)
    try:
        with Image.open(io.BytesIO(contents)) as pil_img:
            pil_img.verify()  # verify integrity
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Corrupt or unreadable image file: {exc}",
        )

    # 3. Strip EXIF by re-opening and saving clean pixel buffer
    # Re-open after verify() (Pillow verify alters file pointer)
    try:
        with Image.open(io.BytesIO(contents)) as pil_img:
            # Handle orientation if present, then strip exif
            clean_img = ImageOps.exif_transpose(pil_img)
            if clean_img is None:
                clean_img = pil_img.copy()

            ext = "png" if detected_mime == "image/png" else "jpg"
            storage_filename = f"{uuid.uuid4()}.{ext}"
            os.makedirs(settings.upload_dir, exist_ok=True)
            storage_path = os.path.join(settings.upload_dir, storage_filename)

            # Save clean image without any EXIF or metadata
            save_format = "PNG" if ext == "png" else "JPEG"
            if clean_img.mode in ("RGBA", "P") and save_format == "JPEG":
                clean_img = clean_img.convert("RGB")
            clean_img.save(storage_path, format=save_format)

    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error saving sanitized image: {exc}",
        )

    return storage_path, detected_mime, file_size
