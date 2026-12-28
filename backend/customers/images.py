from io import BytesIO
from pathlib import Path

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError

from .constants import MAX_IMAGE_BYTES

QUALITY_STEPS = (90, 82, 74, 66, 58, 50, 42, 34)
DOWNSCALE_FACTOR = 0.85
MIN_LONG_EDGE = 800


def _to_rgb(img: Image.Image) -> Image.Image:
    if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
        rgba = img.convert("RGBA")
        background = Image.new("RGB", rgba.size, (255, 255, 255))
        background.paste(rgba, mask=rgba.split()[3])
        return background
    if img.mode != "RGB":
        return img.convert("RGB")
    return img


def optimize_image_to_max_size(uploaded_file, max_bytes: int = MAX_IMAGE_BYTES):
    """
    Validate an uploaded file is an image. If its size already fits within
    ``max_bytes`` (1 MB by default), return it untouched. Otherwise iteratively
    re-encode as JPEG (and downscale if needed) until it is <= ``max_bytes``.
    """
    uploaded_file.seek(0)
    try:
        with Image.open(uploaded_file) as probe:
            probe.verify()
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError("Only valid image files are allowed.") from exc

    uploaded_file.seek(0)
    if uploaded_file.size <= max_bytes:
        return uploaded_file

    try:
        with Image.open(uploaded_file) as raw:
            img = _to_rgb(ImageOps.exif_transpose(raw))
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError("Could not process this image file.") from exc

    stem = Path(getattr(uploaded_file, "name", "image")).stem or "image"
    working = img

    while True:
        for quality in QUALITY_STEPS:
            buffer = BytesIO()
            working.save(buffer, format="JPEG", quality=quality, optimize=True, progressive=True)
            data = buffer.getvalue()
            if len(data) <= max_bytes:
                return ContentFile(data, name=f"{stem}.jpg")

        long_edge = max(working.size)
        if long_edge <= MIN_LONG_EDGE:
            break

        new_size = (
            max(1, int(working.width * DOWNSCALE_FACTOR)),
            max(1, int(working.height * DOWNSCALE_FACTOR)),
        )
        working = working.resize(new_size, Image.Resampling.LANCZOS)

    raise ValidationError(f"Could not optimize image below {max_bytes // (1024 * 1024)} MB.")
