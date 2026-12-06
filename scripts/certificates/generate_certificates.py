#!/usr/bin/env python3
"""BioNOVA Certificate PDF Generator (Playwright Chromium).

Matches the exact visual design and PDF export parameters of BioNova-Certificate-Gen
while supporting the website's `--manifest / --output-dir / --result` CLI contract
and customizable single/batch rendering with pure Python stdlib + playwright.sync_api.
"""

from __future__ import annotations

import argparse
import base64
import html
import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

from playwright.sync_api import sync_playwright

SCRIPT_DIR = Path(__file__).resolve().parent
TEMPLATES_DIR = SCRIPT_DIR / "templates"
DEFAULT_SIGNATURE_PATH = SCRIPT_DIR / "signature.png"

PDF_WIDTH = "1180px"
PDF_HEIGHT = "786px"
VIEWPORT = {"width": 1180, "height": 786}


def safe_file_stem(value: str, fallback: str = "certificate") -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", str(value or "").strip()).strip("._-")
    return cleaned[:96] or fallback


def title_case_english(raw: str) -> str:
    words = [w for w in str(raw or "").strip().split() if w]
    return " ".join(w[:1].upper() + w[1:].lower() for w in words)


def format_name_with_cap_spans(name: str) -> str:
    words = [w for w in str(name or "").strip().split() if w]
    if not words:
        return html.escape("Participant")
    return " ".join(
        f'<span class="cap">{html.escape(w[:1])}</span>{html.escape(w[1:])}' for w in words
    )


def default_signature_data_uri() -> str:
    if DEFAULT_SIGNATURE_PATH.is_file():
        b64 = base64.b64encode(DEFAULT_SIGNATURE_PATH.read_bytes()).decode("ascii")
        return f"data:image/png;base64,{b64}"
    return ""


def render_standalone_html(item: dict[str, Any], manifest: dict[str, Any]) -> str:
    """Fallback standalone HTML renderer when manifest items do not include pre-rendered HTML."""
    template_style = str(
        item.get("templateStyle")
        or manifest.get("templateStyle")
        or ("instructor" if item.get("role") == "instructor" else manifest.get("template") or "completion")
    ).strip()

    if template_style == "instructor":
        tpl_name = "teaching.html"
    elif template_style == "completion_constellation":
        tpl_name = "completion_constellation.html"
    else:
        tpl_name = "completion.html"

    tpl_path = TEMPLATES_DIR / tpl_name
    if not tpl_path.is_file():
        raise FileNotFoundError(f"Certificate template not found: {tpl_path}")

    raw_html = tpl_path.read_text(encoding="utf-8")
    name = title_case_english(
        str(item.get("englishName") or item.get("recipientNameEn") or item.get("name") or "Participant")
    )
    course_title = str(
        item.get("courseNameEn")
        or manifest.get("courseNameEn")
        or (manifest.get("course") or {}).get("englishTitle")
        or (manifest.get("course") or {}).get("title")
        or "Absolute Zero of Research"
    ).strip()
    cert_id = str(
        item.get("certificateNo") or item.get("verificationCode") or item.get("id") or "BN-26-AZR-1001"
    ).strip()
    issue_date = str(
        item.get("issueDateText")
        or manifest.get("issueDateText")
        or datetime.now().strftime("%B %d, %Y")
    ).strip()

    name_len = len(name)
    font_px = 80 if name_len <= 22 else (66 if name_len <= 30 else 52)

    rendered = re.sub(r"\{%\s*set\s+n\s*=\s*[^%]+%\}\s*", "", raw_html)
    rendered = re.sub(
        r'<div class="name"[^>]*>[\s\S]*?</div>',
        f'<div class="name" style="font-size:{font_px}px;">{format_name_with_cap_spans(name)}</div>',
        rendered,
        count=1,
    )
    rendered = rendered.replace("{{ course_title }}", html.escape(course_title))
    rendered = rendered.replace("{{ cert_id }}", html.escape(cert_id))
    rendered = rendered.replace("{{ date }}", html.escape(issue_date))

    sig_uri = default_signature_data_uri()
    if sig_uri:
        rendered = rendered.replace('src="signature.png"', f'src="{sig_uri}"')

    return rendered


def resolve_html_source(item: dict[str, Any], manifest: dict[str, Any]) -> tuple[str | None, str | None]:
    html_path_raw = item.get("renderedHtmlPath") or item.get("htmlPath")
    if html_path_raw:
        html_path = Path(str(html_path_raw)).resolve()
        if html_path.is_file():
            return str(html_path), None
    if item.get("renderedHtml"):
        return None, str(item["renderedHtml"])
    return None, render_standalone_html(item, manifest)


def merge_pdfs_from_manifest(manifest_path: Path, out_pdf_path: Path) -> int:
    try:
        from pypdf import PdfReader, PdfWriter  # type: ignore
    except ImportError as exc:  # noqa: BLE001
        raise RuntimeError(f"pypdf is not installed: {exc}") from exc

    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    files = data.get("files") or []
    writer = PdfWriter()
    added = 0
    for f in files:
        p = Path(str(f)).resolve()
        if not p.is_file():
            continue
        reader = PdfReader(str(p))
        for pg in reader.pages:
            writer.add_page(pg)
            added += 1
    if added == 0:
        raise RuntimeError("No readable PDF pages to merge.")
    out_pdf_path.parent.mkdir(parents=True, exist_ok=True)
    with out_pdf_path.open("wb") as handle:
        writer.write(handle)
    return 0


def render_page_to_pdf(
    page: Any,
    html_file: str | None,
    html_content: str | None,
    pdf_path: Path,
    png_path: Path | None = None,
) -> None:
    if html_file:
        page.goto(Path(html_file).as_uri(), wait_until="load")
    else:
        page.set_content(html_content or "", wait_until="load")
    page.evaluate("() => (document.fonts ? document.fonts.ready : Promise.resolve())")
    page.wait_for_timeout(40)
    page.pdf(
        path=str(pdf_path),
        width=PDF_WIDTH,
        height=PDF_HEIGHT,
        print_background=True,
        prefer_css_page_size=True,
        page_ranges="1",
        margin={"top": "0px", "right": "0px", "bottom": "0px", "left": "0px"},
    )
    if png_path:
        page.screenshot(path=str(png_path), full_page=False)


def main() -> int:
    parser = argparse.ArgumentParser(description="Render BioNOVA certificates to PDF using Playwright.")
    parser.add_argument("--manifest", required=False, help="Path to manifest JSON file.")
    parser.add_argument("--output-dir", required=False, help="Directory to write generated PDFs.")
    parser.add_argument("--result", required=False, help="Path to write JSON summary result.")
    parser.add_argument("--png-dir", required=False, help="Optional directory to also export PNG previews.")
    parser.add_argument("--merge-manifest", required=False, help="Optional JSON file listing PDF paths to merge.")
    parser.add_argument("--merge-output", required=False, help="Destination merged multi-page PDF path.")
    args = parser.parse_args()

    if args.merge_manifest and args.merge_output:
        return merge_pdfs_from_manifest(Path(args.merge_manifest).resolve(), Path(args.merge_output).resolve())

    if not args.manifest or not args.output_dir or not args.result:
        parser.error("--manifest, --output-dir and --result are required unless merging PDFs.")

    manifest_path = Path(args.manifest).resolve()
    output_dir = Path(args.output_dir).resolve()
    result_path = Path(args.result).resolve()
    png_dir = Path(args.png_dir).resolve() if args.png_dir else None

    output_dir.mkdir(parents=True, exist_ok=True)
    result_path.parent.mkdir(parents=True, exist_ok=True)
    if png_dir:
        png_dir.mkdir(parents=True, exist_ok=True)

    manifest: dict[str, Any] = json.loads(manifest_path.read_text(encoding="utf-8"))
    items: list[dict[str, Any]] = manifest.get("items") or manifest.get("recipients") or []

    generated: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []

    if not items:
        result_path.write_text(
            json.dumps({"generated": [], "errors": []}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        return 0

    with sync_playwright() as p:
        chromium_executable = os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH", "").strip()
        launch_kwargs: dict[str, Any] = {
            "headless": True,
            "args": [
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",
                "--font-render-hinting=none",
            ],
        }
        if chromium_executable and Path(chromium_executable).exists():
            launch_kwargs["executable_path"] = chromium_executable

        browser = p.chromium.launch(**launch_kwargs)
        try:
            page = browser.new_page(viewport=VIEWPORT, device_scale_factor=2)
            for idx, item in enumerate(items):
                try:
                    cert_no = str(
                        item.get("certificateNo") or item.get("verificationCode") or f"cert_{idx + 1}"
                    ).strip()
                    requested_name = str(item.get("outputFileName") or item.get("fileName") or "").strip()
                    if requested_name:
                        file_name = Path(requested_name).name
                        if not file_name.lower().endswith(".pdf"):
                            file_name = f"{file_name}.pdf"
                    else:
                        english_label = safe_file_stem(
                            str(item.get("englishName") or item.get("name") or f"recipient_{idx + 1}")
                        )
                        cert_label = safe_file_stem(cert_no)
                        file_name = f"{english_label}_{cert_label}.pdf"

                    skip_online = bool(item.get("skipOnline"))
                    pdf_path = output_dir / file_name
                    png_path_str = None
                    online_rendered = False

                    if not skip_online:
                        html_file, html_content = resolve_html_source(item, manifest)
                        target_png = (png_dir / f"{Path(file_name).stem}.png") if png_dir else None
                        render_page_to_pdf(page, html_file, html_content, pdf_path, target_png)
                        if target_png:
                            png_path_str = str(target_png)
                        online_rendered = True

                    # Optional Printable In-Person Edition (blank pen signature & physical stamp area)
                    print_file_name = None
                    print_pdf_path_str = None
                    print_html_raw = item.get("printHtmlPath")
                    if print_html_raw and Path(str(print_html_raw)).is_file():
                        req_print = str(item.get("printOutputFileName") or "").strip()
                        if req_print:
                            print_file_name = Path(req_print).name
                            if not print_file_name.lower().endswith(".pdf"):
                                print_file_name = f"{print_file_name}.pdf"
                        else:
                            print_file_name = f"{Path(file_name).stem}_PRINT.pdf"
                        print_pdf_path = output_dir / print_file_name
                        print_png = (png_dir / f"{Path(print_file_name).stem}.png") if png_dir else None
                        render_page_to_pdf(page, str(Path(str(print_html_raw)).resolve()), None, print_pdf_path, print_png)
                        print_pdf_path_str = str(print_pdf_path)

                    generated.append(
                        {
                            "index": idx,
                            "participantId": item.get("participantId"),
                            "userId": item.get("userId"),
                            "verificationCode": item.get("verificationCode") or cert_no,
                            "certificateNo": cert_no,
                            "fileName": file_name if online_rendered else None,
                            "filePath": str(pdf_path) if online_rendered else None,
                            "printFileName": print_file_name,
                            "printFilePath": print_pdf_path_str,
                            "pngPath": png_path_str,
                            "name": item.get("name"),
                            "englishName": item.get("englishName"),
                            "email": item.get("email"),
                            "role": item.get("role") or "student",
                        }
                    )
                except Exception as exc:  # noqa: BLE001
                    errors.append(
                        {
                            "index": idx,
                            "participantId": item.get("participantId"),
                            "name": item.get("englishName") or item.get("name"),
                            "error": str(exc),
                        }
                    )
        finally:
            browser.close()

    result_payload = {
        "generated": generated,
        "errors": errors,
        "generatedCount": len(generated),
        "errorCount": len(errors),
    }
    result_path.write_text(json.dumps(result_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0 if generated or not errors else 1


if __name__ == "__main__":
    sys.exit(main())
