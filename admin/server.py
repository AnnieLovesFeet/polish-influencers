from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse
import json
import os
import re
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parent.parent
DATABASE_FILE = ROOT / "database" / "influencers.json"
IMAGE_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tif", ".tiff", ".heic", ".heif", ".avif"
}
VIDEO_EXTENSIONS = {
    ".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v", ".mpeg", ".mpg", ".3gp", ".flv",
    ".wmv", ".ts", ".mts", ".m2ts", ".ogv", ".vob", ".asf"
}


def convert_image(source, target):
    try:
        from PIL import Image, ImageOps
        import pillow_heif
    except ImportError as error:
        raise RuntimeError("Brakuje Pillow. Zainstaluj zależności z admin/requirements.txt.") from error

    pillow_heif.register_heif_opener()
    temporary = target.with_name(f".{target.stem}.conversion.jpg")
    try:
        with Image.open(source) as image:
            image = ImageOps.exif_transpose(image)
            if image.mode in ("RGBA", "LA") or "transparency" in image.info:
                rgba = image.convert("RGBA")
                background = Image.new("RGB", rgba.size, "white")
                background.paste(rgba, mask=rgba.getchannel("A"))
                converted = background
            else:
                converted = image.convert("RGB")
            converted.save(temporary, format="JPEG", quality=92, optimize=True)
        os.replace(temporary, target)
    finally:
        if temporary.exists():
            temporary.unlink()


def image_is_jpeg(source):
    try:
        from PIL import Image
        import pillow_heif
    except ImportError as error:
        raise RuntimeError("Brakuje Pillow. Zainstaluj zależności z admin/requirements.txt.") from error

    pillow_heif.register_heif_opener()
    with Image.open(source) as image:
        return image.format == "JPEG"


def create_image_preview(source, target, max_size=(480, 600), quality=72):
    try:
        from PIL import Image, ImageOps
        import pillow_heif
    except ImportError as error:
        raise RuntimeError("Brakuje Pillow. Zainstaluj zależności z admin/requirements.txt.") from error

    pillow_heif.register_heif_opener()
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = target.with_name(f".{target.stem}.preview.jpg")
    try:
        with Image.open(source) as image:
            image = ImageOps.exif_transpose(image)
            image.thumbnail(max_size, Image.Resampling.LANCZOS)
            if image.mode in ("RGBA", "LA") or "transparency" in image.info:
                rgba = image.convert("RGBA")
                background = Image.new("RGB", rgba.size, "white")
                background.paste(rgba, mask=rgba.getchannel("A"))
                converted = background
            else:
                converted = image.convert("RGB")
            converted.save(temporary, format="JPEG", quality=quality, optimize=True)
        os.replace(temporary, target)
    finally:
        if temporary.exists():
            temporary.unlink()


def convert_video(source, target):
    try:
        import imageio_ffmpeg
    except ImportError as error:
        raise RuntimeError("Brakuje imageio-ffmpeg. Zainstaluj zależności z admin/requirements.txt.") from error

    temporary = target.with_name(f".{target.stem}.conversion.mp4")
    try:
        subprocess.run(
            [
                imageio_ffmpeg.get_ffmpeg_exe(),
                "-nostdin",
                "-v", "error",
                "-y",
                "-i", str(source),
                "-map", "0:v:0",
                "-map", "0:a?",
                "-c:v", "libx264",
                "-preset", "fast",
                "-crf", "23",
                "-c:a", "aac",
                "-movflags", "+faststart",
                "-f", "mp4",
                str(temporary),
            ],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        os.replace(temporary, target)
    except subprocess.CalledProcessError as error:
        details = error.stderr.decode("utf-8", errors="replace").strip()
        raise RuntimeError(details or "Nie udało się przekonwertować filmu do MP4.") from error
    finally:
        if temporary.exists():
            temporary.unlink()


def create_video_preview(source, target):
    try:
        import imageio_ffmpeg
    except ImportError as error:
        raise RuntimeError("Brakuje imageio-ffmpeg. Zainstaluj zależności z admin/requirements.txt.") from error

    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = target.with_name(f".{target.stem}.preview.jpg")
    try:
        subprocess.run(
            [
                imageio_ffmpeg.get_ffmpeg_exe(),
                "-nostdin",
                "-v", "error",
                "-i", str(source),
                "-map", "0:v:0",
                "-vf", "scale=640:640:force_original_aspect_ratio=decrease",
                "-frames:v", "1",
                "-q:v", "4",
                "-y",
                str(temporary),
            ],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        os.replace(temporary, target)
    except subprocess.CalledProcessError as error:
        details = error.stderr.decode("utf-8", errors="replace").strip()
        raise RuntimeError(details or "Nie udało się utworzyć podglądu filmu.") from error
    finally:
        if temporary.exists():
            temporary.unlink()


def numbered_media_file(nickname, filename, extension):
    match = re.fullmatch(rf"{re.escape(nickname)}-(\d+){re.escape(extension)}", filename, re.IGNORECASE)
    return int(match.group(1)) if match else None


class AdminHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path).path

        if path == "/api/influencers":
            try:
                with DATABASE_FILE.open("r", encoding="utf-8") as file:
                    return self.send_json(200, json.load(file))
            except (OSError, json.JSONDecodeError) as error:
                return self.send_json(500, {"error": str(error)})

        return super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path

        if path == "/api/influencers/sync-images":
            return self.sync_images()

        if path == "/api/influencers":
            content_length = int(self.headers.get("Content-Length", 0))
            try:
                payload = json.loads(self.rfile.read(content_length).decode("utf-8"))
            except (json.JSONDecodeError, UnicodeDecodeError) as error:
                return self.send_json(400, {"error": str(error)})

            try:
                DATABASE_FILE.parent.mkdir(parents=True, exist_ok=True)
                with DATABASE_FILE.open("w", encoding="utf-8") as file:
                    json.dump(payload, file, ensure_ascii=False, indent=4)
                return self.send_json(200, {"saved": True})
            except OSError as error:
                return self.send_json(500, {"error": str(error)})

        if path == "/api/influencers/upload":
            return self.handle_upload()

        return self.send_json(404, {"error": "Nie znaleziono endpointu"})

    def sync_images(self):
        try:
            with DATABASE_FILE.open("r", encoding="utf-8") as file:
                database = json.load(file)

            data_root = ROOT / "database" / "data"
            added = {"profile": 0, "banner": 0, "pictures": 0, "ai": 0, "videos": 0}
            updated_influencers = 0

            for influencer in database.get("influencers", []):
                nickname = influencer.get("nickname", "")
                if not re.fullmatch(r"[A-Za-z0-9._-]+", nickname):
                    continue

                changed = False
                previews = influencer.get("previews")
                if not isinstance(previews, dict):
                    previews = {}
                    influencer["previews"] = previews
                    changed = True

                influencer_folders = (
                    data_root / nickname,
                    data_root / "influencers" / nickname,
                )

                for image_type in ("profile", "banner"):
                    image_path = next(
                        (
                            image
                            for folder in influencer_folders
                            if folder.is_dir()
                            for image in sorted(
                                folder.iterdir(),
                                key=lambda item: (item.suffix.lower() != ".jpg", item.name.lower()),
                            )
                            if image.is_file()
                            and image.stem.lower() == image_type
                            and image.suffix.lower() in IMAGE_EXTENSIONS
                        ),
                        None,
                    )

                    if image_path is not None:
                        normalized_path = image_path.with_name(f"{image_type}.jpg")
                        same_path = os.path.normcase(os.path.abspath(image_path)) == os.path.normcase(
                            os.path.abspath(normalized_path)
                        )
                        if image_path.name != normalized_path.name or not image_is_jpeg(image_path):
                            convert_image(image_path, normalized_path)
                            if not same_path:
                                image_path.unlink()
                        database_path = f"./{normalized_path.relative_to(ROOT / 'database').as_posix()}"
                        if influencer.get(image_type) != database_path:
                            influencer[image_type] = database_path
                            added[image_type] += 1
                            changed = True

                if "banner" in previews:
                    del previews["banner"]
                    changed = True

                for image_type in ("profile",):
                    image_path = influencer.get(image_type)
                    if not isinstance(image_path, str) or not image_path:
                        continue
                    source_path = (ROOT / "database" / image_path.removeprefix("./")).resolve()
                    try:
                        source_path.relative_to((ROOT / "database").resolve())
                    except ValueError:
                        continue
                    if not source_path.is_file():
                        continue

                    preview_target = data_root / nickname / "previews" / f"{image_type}.jpg"
                    if (
                        not preview_target.exists()
                        or source_path.stat().st_mtime_ns > preview_target.stat().st_mtime_ns
                    ):
                        create_image_preview(source_path, preview_target, (512, 512), quality=70)
                    preview_path = f"./{preview_target.relative_to(ROOT / 'database').as_posix()}"
                    if previews.get(image_type) != preview_path:
                        previews[image_type] = preview_path
                        changed = True

                for media_type in ("pictures", "ai", "videos"):
                    discovered = []
                    discovered_previews = {}
                    output_extension = ".mp4" if media_type == "videos" else ".jpg"
                    source_extensions = VIDEO_EXTENSIONS if media_type == "videos" else IMAGE_EXTENSIONS

                    for influencer_folder in influencer_folders:
                        folder = influencer_folder / media_type
                        if not folder.is_dir():
                            continue

                        files = [
                            item for item in folder.iterdir()
                            if item.is_file() and item.suffix.lower() in source_extensions
                        ]
                        reserved_numbers = {
                            number
                            for item in files
                            if (number := numbered_media_file(nickname, item.name, output_extension)) is not None
                        }
                        used_numbers = set()
                        files.sort(key=lambda item: (
                            numbered_media_file(nickname, item.name, output_extension) is None,
                            numbered_media_file(nickname, item.name, output_extension) or 0,
                            item.name.lower(),
                        ))

                        for item in files:
                            number = numbered_media_file(nickname, item.name, output_extension)
                            if number is None or number in used_numbers:
                                number = 1
                                while number in reserved_numbers or number in used_numbers:
                                    number += 1

                            used_numbers.add(number)
                            target = folder / f"{nickname}-{number:04d}{output_extension}"
                            same_path = os.path.normcase(os.path.abspath(item)) == os.path.normcase(
                                os.path.abspath(target)
                            )
                            if media_type == "videos":
                                if not same_path or item.suffix.lower() != ".mp4":
                                    convert_video(item, target)
                            elif item.name != target.name or not image_is_jpeg(item):
                                convert_image(item, target)
                            if not same_path:
                                item.unlink()

                            preview_target = folder / "previews" / f"{target.stem}.jpg"
                            if (
                                not preview_target.exists()
                                or target.stat().st_mtime_ns > preview_target.stat().st_mtime_ns
                            ):
                                if media_type == "videos":
                                    create_video_preview(target, preview_target)
                                else:
                                    create_image_preview(target, preview_target)

                            database_path = f"./{target.relative_to(ROOT / 'database').as_posix()}"
                            preview_path = f"./{preview_target.relative_to(ROOT / 'database').as_posix()}"
                            if database_path not in discovered:
                                discovered.append(database_path)
                            discovered_previews[database_path] = preview_path

                    current = influencer.get(media_type)
                    if not isinstance(current, list):
                        current = []
                    normalized_entries = []
                    normalized_previews = []
                    current_previews = previews.get(media_type)
                    if not isinstance(current_previews, list):
                        current_previews = []
                    for index, entry in enumerate(current):
                        if not isinstance(entry, str):
                            continue
                        filename = Path(entry).name
                        if numbered_media_file(nickname, filename, output_extension) is not None:
                            if entry not in normalized_entries:
                                normalized_entries.append(entry)
                                normalized_previews.append(
                                    discovered_previews.get(
                                        entry,
                                        current_previews[index] if index < len(current_previews) else None,
                                    )
                                )

                    for database_path in discovered:
                        if database_path not in normalized_entries:
                            normalized_entries.append(database_path)
                            normalized_previews.append(discovered_previews[database_path])
                            added[media_type] += 1
                        else:
                            index = normalized_entries.index(database_path)
                            normalized_previews[index] = discovered_previews[database_path]

                    if normalized_entries != current:
                        influencer[media_type] = normalized_entries
                        changed = True
                    if normalized_previews != current_previews:
                        previews[media_type] = normalized_previews
                        changed = True

                if changed:
                    updated_influencers += 1

            if updated_influencers:
                with DATABASE_FILE.open("w", encoding="utf-8") as file:
                    json.dump(database, file, ensure_ascii=False, indent=4)

            return self.send_json(200, {
                "added": added,
                "updatedInfluencers": updated_influencers,
                "influencers": database.get("influencers", []),
            })
        except RuntimeError as error:
            return self.send_json(422, {"error": str(error)})
        except (OSError, json.JSONDecodeError) as error:
            return self.send_json(500, {"error": str(error)})

    def handle_upload(self):
        content_type = self.headers.get("Content-Type", "")
        if "multipart/form-data" not in content_type:
            return self.send_json(400, {"error": "Wymagane multipart/form-data"})

        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length)

        try:
            from email.parser import BytesParser
            from email.policy import default

            message = BytesParser(policy=default).parsebytes(
                b"Content-Type: " + content_type.encode("ascii") + b"\r\n"
                b"MIME-Version: 1.0\r\n\r\n" + body
            )
        except Exception as error:
            return self.send_json(400, {"error": str(error)})

        nickname = None
        media_type = None
        uploaded = []

        for part in message.iter_parts():
            disposition = part.get("Content-Disposition", "")
            field_name = part.get_param("name", header="content-disposition")

            if field_name == "nickname":
                nickname = part.get_payload(decode=True).decode("utf-8").strip()
            elif field_name == "type":
                media_type = part.get_payload(decode=True).decode("utf-8").strip()
            elif field_name == "files":
                filename = part.get_filename()
                if filename:
                    uploaded.append((filename, part.get_payload(decode=True)))

        if not nickname or not re.fullmatch(r"[A-Za-z0-9._-]+", nickname) or media_type not in (
            "pictures", "ai", "videos"
        ):
            return self.send_json(400, {"error": "Nieprawidłowy nickname lub typ"})
        if not uploaded:
            return self.send_json(400, {"error": "Nie przesłano plików"})

        if media_type == "videos" and any(
            Path(original_name).suffix.lower() not in VIDEO_EXTENSIONS
            for original_name, _ in uploaded
        ):
            return self.send_json(400, {"error": "Nieobsługiwane rozszerzenie pliku wideo"})

        try:
            with DATABASE_FILE.open("r", encoding="utf-8") as file:
                database = json.load(file)
            influencer = next(
                (item for item in database["influencers"] if item["nickname"] == nickname),
                None,
            )
        except (OSError, json.JSONDecodeError, KeyError) as error:
            return self.send_json(500, {"error": str(error)})

        if influencer is None:
            return self.send_json(404, {"error": "Nie znaleziono influencerki"})

        folder = ROOT / "database" / "data" / nickname / media_type
        folder.mkdir(parents=True, exist_ok=True)

        output_extension = ".mp4" if media_type == "videos" else ".jpg"
        next_number = max(
            (
                number
                for item in folder.iterdir()
                if (number := numbered_media_file(nickname, item.name, output_extension)) is not None
            ),
            default=0,
        ) + 1

        saved_paths = []
        saved_preview_paths = []
        for original_name, file_body in uploaded:
            filename = f"{nickname}-{next_number:04d}{output_extension}"
            target = folder / filename
            preview_target = folder / "previews" / f"{nickname}-{next_number:04d}.jpg"
            temporary_suffix = Path(original_name).suffix.lower()
            temporary_file = None
            try:
                with tempfile.NamedTemporaryFile(
                    dir=folder,
                    suffix=temporary_suffix,
                    prefix=".upload-",
                    delete=False,
                ) as source:
                    source.write(file_body)
                    temporary_file = Path(source.name)

                if media_type == "videos":
                    convert_video(temporary_file, target)
                    create_video_preview(target, preview_target)
                else:
                    convert_image(temporary_file, target)
                    create_image_preview(target, preview_target)
            except (OSError, RuntimeError) as error:
                return self.send_json(422, {"error": str(error)})
            finally:
                if temporary_file is not None and temporary_file.exists():
                    temporary_file.unlink()

            saved_paths.append(f"./data/{nickname}/{media_type}/{filename}")
            saved_preview_paths.append(
                f"./data/{nickname}/{media_type}/previews/{preview_target.name}"
            )
            next_number += 1

        influencer.setdefault(media_type, [])
        influencer[media_type].extend(saved_paths)
        previews = influencer.get("previews")
        if not isinstance(previews, dict):
            previews = {}
            influencer["previews"] = previews
        previews.setdefault(media_type, [])
        previews[media_type].extend(saved_preview_paths)
        try:
            with DATABASE_FILE.open("w", encoding="utf-8") as file:
                json.dump(database, file, ensure_ascii=False, indent=4)
        except OSError as error:
            return self.send_json(500, {"error": str(error)})

        return self.send_json(200, {"paths": saved_paths})


if __name__ == "__main__":
    server = HTTPServer(("127.0.0.1", 4173), AdminHandler)
    print("PolishInfluencers: http://127.0.0.1:4173/admin/")
    server.serve_forever()
