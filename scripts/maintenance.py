#!/usr/bin/env python3
"""Nexivo repository maintenance toolkit.

One script, many small tools. Every tool only reads the repository and writes
reports; none of them creates or publishes wallpapers or articles.

  python scripts/maintenance.py report [--public public] [--network] [--github] [--strict]
      Run every check and write reports/maintenance.md (the dashboard).
  python scripts/maintenance.py check  [--public public] [--strict]
      Fast site checks for pushes and pull requests (no network, no history).
  python scripts/maintenance.py <tool> [...]
      Run one tool on its own. `python scripts/maintenance.py --help` lists them.

Standard library only (Python 3.11+). Network and GitHub API tools are opt-in.
"""
from __future__ import annotations

import argparse
import collections
import concurrent.futures
import csv
import datetime as dt
import difflib
import hashlib
import html
import json
import os
import re
import subprocess
import sys
import tomllib
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPORTS = ROOT / "reports"
SITE = "https://www.nexivo.org.in"
UA = "nexivo-maintenance/1.0 (+https://github.com/Abhishek01239/tech-blog)"
TODAY = dt.date.today()

# Paths that are not part of the built site or are generated/vendored.
SKIP_PREFIXES = ("archive/", "node_modules/", "public/", "resources/", "reports/")
TEXT_EXT = {".md", ".html", ".toml", ".json", ".yml", ".yaml", ".js", ".mjs", ".css",
            ".py", ".sh", ".txt", ".gotmpl", ".xml", ".svg"}
BINARY_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".ico", ".pdf", ".zip",
              ".mp4", ".webm", ".woff", ".woff2", ".ttf", ".otf", ".pth", ".bin"}


# --------------------------------------------------------------------------- core

@dataclass
class Result:
    name: str
    title: str
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    body: list[str] = field(default_factory=list)  # markdown lines for the report

    @property
    def status(self) -> str:
        return "❌ fail" if self.errors else ("⚠️ warn" if self.warnings else "✅ ok")

    def markdown(self, limit: int = 40) -> str:
        out = [f"## {self.title}", ""]
        for label, items in (("Errors", self.errors), ("Warnings", self.warnings)):
            if items:
                out.append(f"**{label} ({len(items)})**")
                out += [f"- {i}" for i in items[:limit]]
                if len(items) > limit:
                    out.append(f"- …and {len(items) - limit} more")
                out.append("")
        if self.body:
            out += self.body + [""]
        if not (self.errors or self.warnings or self.body):
            out += ["Nothing to report.", ""]
        return "\n".join(out)


def sh(*args: str, check: bool = True) -> str:
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=check).stdout


def tracked_files() -> list[str]:
    return [f for f in sh("git", "ls-files", "-z").split("\0") if f]


def site_files(prefixes: tuple[str, ...] = ()) -> list[str]:
    files = [f for f in tracked_files() if not f.startswith(SKIP_PREFIXES)]
    return [f for f in files if f.startswith(prefixes)] if prefixes else files


def read(path: str | Path) -> str:
    return (ROOT / path).read_text(encoding="utf-8", errors="replace")


def human(n: float) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024:
            return f"{n:.0f} {unit}" if unit == "B" else f"{n:.1f} {unit}"
        n /= 1024
    return f"{n:.1f} TB"


def http_json(url: str, token: str | None = None, timeout: int = 20):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    if token:
        req.add_header("Authorization", f"Bearer {token}")
        req.add_header("Accept", "application/vnd.github+json")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def table(headers: list[str], rows: list[list]) -> list[str]:
    if not rows:
        return []
    out = ["| " + " | ".join(headers) + " |", "|" + "---|" * len(headers)]
    out += ["| " + " | ".join(str(c).replace("|", "\\|") for c in r) + " |" for r in rows]
    return out


# ------------------------------------------------------------------ front matter

FM_RE = re.compile(r"\A---\s*\n(.*?)\n---\s*\n", re.S)


def parse_front_matter(text: str) -> tuple[dict, str, int]:
    """Parse the YAML subset Hugo front matter uses here. Returns (meta, body, body_line_offset)."""
    m = FM_RE.match(text)
    if not m:
        return {}, text, 0
    meta: dict = {}
    key = None
    for line in m.group(1).splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if line.startswith((" ", "\t")) and key and line.strip().startswith("- "):
            meta.setdefault(key, [])
            if isinstance(meta[key], list):
                meta[key].append(line.strip()[2:].strip().strip("\"'"))
            continue
        if ":" not in line:
            continue
        key, _, val = line.partition(":")
        key, val = key.strip(), val.strip()
        if val.startswith("[") and val.endswith("]"):
            meta[key] = [v.strip().strip("\"'") for v in val[1:-1].split(",") if v.strip()]
        elif val in ("true", "false"):
            meta[key] = val == "true"
        elif val == "":
            meta[key] = []
        else:
            meta[key] = val.strip("\"'")
    return meta, text[m.end():], m.group(0).count("\n")


def parse_date(value) -> dt.datetime | None:
    if not isinstance(value, str):
        return None
    try:
        return dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def content_pages() -> list[tuple[str, dict, str, int]]:
    pages = []
    for f in site_files(("content/",)):
        if f.endswith(".md"):
            meta, body, off = parse_front_matter(read(f))
            pages.append((f, meta, body, off))
    return pages


# ------------------------------------------------------------------------ checks

def check_frontmatter() -> Result:
    """Configuration validator, part 1: every page's front matter."""
    r = Result("frontmatter", "Page front matter")
    cats = {"Guides"}
    for f in site_files(("content/categories/",)):
        if f.endswith("_index.md"):
            t = parse_front_matter(read(f))[0].get("title")
            if t:
                cats.add(t)
    for f, meta, body, _ in content_pages():
        leaf = not f.endswith("_index.md")
        if not meta:
            r.errors.append(f"`{f}`: missing or unreadable front matter")
            continue
        if not meta.get("title"):
            r.errors.append(f"`{f}`: no title")
        if "draft" in meta and not isinstance(meta["draft"], bool):
            r.errors.append(f"`{f}`: draft must be true or false")
        if meta.get("review_status") == "needs-review" and meta.get("draft") is False:
            r.errors.append(f"`{f}`: review_status is needs-review but draft is false (the build will fail)")
        section = f.split("/")[1] if f.count("/") > 1 else ""
        if not leaf or section not in ("wallpapers", "guides", "posts"):
            continue
        date = parse_date(meta.get("date"))
        if not date:
            r.errors.append(f"`{f}`: missing or invalid date")
        lastmod = parse_date(meta.get("lastmod"))
        if date and lastmod and lastmod < date:
            r.warnings.append(f"`{f}`: lastmod is earlier than date")
        if date and date.date() > TODAY + dt.timedelta(days=1) and not meta.get("draft"):
            r.warnings.append(f"`{f}`: date is in the future, so Hugo will not publish it yet")
        desc = meta.get("description") or ""
        if not desc:
            r.errors.append(f"`{f}`: no description (used for search results and social cards)")
        elif not 50 <= len(desc) <= 200:
            r.warnings.append(f"`{f}`: description is {len(desc)} characters (aim for 50–200)")
        if not meta.get("categories"):
            r.warnings.append(f"`{f}`: no categories")
        for c in meta.get("categories") or []:
            if c not in cats:
                r.warnings.append(f"`{f}`: category \"{c}\" has no page in content/categories/")
        img = meta.get("image")
        if not img:
            r.warnings.append(f"`{f}`: no hero image")
        elif img.startswith("/") and not (ROOT / "static" / img.lstrip("/")).exists():
            r.errors.append(f"`{f}`: hero image `{img}` does not exist in static/")
        if not meta.get("author"):
            r.warnings.append(f"`{f}`: no author")
    return r


IMG_MD = re.compile(r"!\[([^\]]*)\]\(([^)\s]+)")
LINK_MD = re.compile(r"(?<!!)\[([^\]]*)\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")


def check_wallpapers() -> Result:
    """Site-specific health check for daily wallpaper posts and the uniqueness log."""
    r = Result("wallpapers", "Wallpaper posts and library")
    rows = []
    for f, meta, body, _ in content_pages():
        if not f.startswith("content/wallpapers/") or f.endswith("_index.md"):
            continue
        words = len(re.findall(r"[A-Za-z']+", body))
        imgs = IMG_MD.findall(body)
        low = body.lower()
        missing_4k = 0
        for alt, src in imgs:
            if len(alt.strip()) < 15:
                r.errors.append(f"`{f}`: image `{src}` needs descriptive alt text")
            p = ROOT / "static" / src.lstrip("/")
            if src.startswith("/") and not p.exists():
                r.errors.append(f"`{f}`: image `{src}` does not exist")
            elif src.startswith("/images/wallpapers/") and "/phone/" not in src:
                if not p.with_name(p.stem + "-4k.jpg").exists() and not p.stem.endswith("-4k"):
                    missing_4k += 1
        if missing_4k:
            r.warnings.append(f"`{f}`: {missing_4k} image(s) have no -4k.jpg copy yet "
                              "(the Make 4K workflow creates them)")
        if "ai-generated" not in low:
            r.errors.append(f"`{f}`: no AI-generated disclosure")
        if "personal use" not in low:
            r.warnings.append(f"`{f}`: no personal-use licence wording")
        missing = [d for d in ("windows", "macos", "android", "iphone") if d not in low]
        if missing:
            r.warnings.append(f"`{f}`: setup notes do not mention {', '.join(missing)}")
        if words < 500:
            r.warnings.append(f"`{f}`: only {words} words; thin pages hurt AdSense review (aim for 500+)")
        rows.append([f"`{Path(f).stem}`", meta.get("date", "")[:10], len(imgs), words])
    # Uniqueness log
    log_path = ROOT / "data" / "wallpaper-log.json"
    if log_path.exists():
        try:
            log = json.loads(log_path.read_text())
        except json.JSONDecodeError as e:
            r.errors.append(f"`data/wallpaper-log.json` is not valid JSON: {e}")
            log = {}
        seen_files, seen_slugs, seen_themes = set(), set(), set()
        posts = {Path(f).stem for f, *_ in content_pages() if f.startswith("content/wallpapers/")}
        for c in log.get("collections", []):
            slug, theme = c.get("slug"), (c.get("theme") or "").strip().lower()
            if slug in seen_slugs:
                r.errors.append(f"wallpaper log: slug `{slug}` is listed twice")
            seen_slugs.add(slug)
            if theme and theme in seen_themes:
                r.errors.append(f"wallpaper log: theme \"{c.get('theme')}\" was already used")
            seen_themes.add(theme)
            if slug and slug not in posts:
                r.warnings.append(f"wallpaper log: `{slug}` has no post in content/wallpapers/")
            for im in c.get("images", []):
                name = im.get("file")
                if name in seen_files:
                    r.errors.append(f"wallpaper log: file `{name}` is used twice")
                seen_files.add(name)
                if name and not list((ROOT / "static/images/wallpapers").rglob(name)):
                    r.errors.append(f"wallpaper log: `{name}` is not in static/images/wallpapers/")
        for p in sorted(posts - seen_slugs - {"_index"}):
            r.warnings.append(f"`content/wallpapers/{p}.md` is not recorded in data/wallpaper-log.json")
    r.body += table(["Post", "Date", "Images", "Words"], rows)
    return r


def _internal_target_ok(url: str, public: Path | None) -> bool:
    path = url.split("#")[0].split("?")[0]
    if not path or path == "/":
        return True
    rel = path.lstrip("/")
    if public:
        cand = public / rel
        return cand.is_file() or (cand / "index.html").is_file() or Path(str(cand) + ".html").is_file()
    # Sections built by a content adapter (_content.gotmpl) have no source file per page.
    if (ROOT / "content" / rel.split("/")[0] / "_content.gotmpl").exists():
        return True
    return (ROOT / "static" / rel).exists() or any(
        (ROOT / "content" / (rel.rstrip("/") + suffix)).exists()
        for suffix in (".md", "/_index.md", "/index.md"))


def check_links(public: str | None = None, external: bool = False) -> Result:
    """Broken link scanner for Markdown sources, docs and (optionally) the built site."""
    r = Result("links", "Links")
    pub = (ROOT / public) if public else None
    ext_urls: dict[str, list[str]] = collections.defaultdict(list)
    md_files = site_files(("content/",)) + [f for f in tracked_files()
                                            if f.endswith(".md") and not f.startswith(("content/",) + SKIP_PREFIXES)]
    checked = 0
    for f in md_files:
        if not f.endswith(".md"):
            continue
        text = read(f)
        for i, line in enumerate(text.splitlines(), 1):
            for _, url in IMG_MD.findall(line) + LINK_MD.findall(line):
                url = url.strip("<>")
                checked += 1
                if url.startswith(("http://", "https://")):
                    if url.startswith(SITE) and pub:
                        url = url[len(SITE):] or "/"
                    else:
                        ext_urls[url].append(f"{f}:{i}")
                        continue
                if url.startswith(("mailto:", "tel:", "#", "{{")):
                    continue
                if url.startswith("/"):
                    if f.startswith("content/") and not _internal_target_ok(url, pub):
                        r.errors.append(f"`{f}:{i}` links to `{url}`, which does not exist")
                else:  # relative link in a repo document
                    target = (ROOT / f).parent / url.split("#")[0]
                    if url.split("#")[0] and not target.exists() and not f.startswith("content/"):
                        r.warnings.append(f"`{f}:{i}` links to `{url}`, which is not in the repo")
    # Every internal link and asset in the built HTML (catches template links too)
    if pub and pub.exists():
        attr = re.compile(r"""(?:href|src)=["']?([^"'\s>]+)""")
        broken: dict[str, set[str]] = collections.defaultdict(set)
        for page in pub.rglob("*.html"):
            for url in attr.findall(page.read_text(errors="replace")):
                url = html.unescape(url)
                if url.startswith(SITE):
                    url = url[len(SITE):] or "/"
                if url.startswith("/") and not url.startswith("//") and not _internal_target_ok(url, pub):
                    broken[url].add("/" + str(page.relative_to(pub)).removesuffix("index.html"))
        for url, pages in sorted(broken.items()):
            sample = ", ".join(sorted(pages)[:3])
            r.errors.append(f"built site: `{url}` is missing (linked from {sample}"
                            f"{' and more' if len(pages) > 3 else ''})")
    if external and ext_urls:
        def probe(url: str):
            for method in ("HEAD", "GET"):
                try:
                    req = urllib.request.Request(url, method=method, headers={"User-Agent": UA})
                    with urllib.request.urlopen(req, timeout=15) as resp:
                        return url, resp.status
                except urllib.error.HTTPError as e:
                    if method == "HEAD" and e.code in (403, 405, 429, 501):
                        continue
                    return url, e.code
                except Exception as e:  # noqa: BLE001 - report any network failure
                    if method == "GET":
                        return url, type(e).__name__
            return url, "?"
        with concurrent.futures.ThreadPoolExecutor(8) as pool:
            for url, status in pool.map(probe, sorted(ext_urls)):
                if status in (404, 410) or isinstance(status, str):
                    r.warnings.append(f"`{url}` → {status} (in {', '.join(ext_urls[url][:2])})")
    r.body.append(f"Checked {checked} Markdown links in {len(md_files)} files"
                  + (f", every internal link in the built site" if pub else "")
                  + (f", and {len(ext_urls)} external URLs." if external else
                     f"; {len(ext_urls)} external URLs skipped (run with --network)."))
    return r


def check_markdown(fix: bool = False) -> Result:
    """Markdown formatter and lint."""
    r = Result("markdown", "Markdown formatting")
    fixed = 0
    files = [f for f in site_files() if f.endswith(".md")]
    for f in files:
        text = read(f)
        meta, _, off = parse_front_matter(text)
        lines = text.split("\n")
        out, in_code, blank, last_level = [], False, 0, 1
        for i, line in enumerate(lines, 1):
            if line.lstrip().startswith(("```", "~~~")):
                in_code = not in_code
            if not in_code and i > off:
                stripped = line.rstrip()
                if line != stripped and line[len(stripped):] != "  ":
                    if fix:
                        line = stripped
                    else:
                        r.warnings.append(f"`{f}:{i}` trailing whitespace")
                m = re.match(r"(#{1,6})\s", line)
                if m:
                    level = len(m.group(1))
                    if level == 1 and meta.get("title") and f.startswith("content/"):
                        r.warnings.append(f"`{f}:{i}` extra H1; the page title is already the H1")
                    if level > last_level + 1:
                        r.warnings.append(f"`{f}:{i}` heading jumps from H{last_level} to H{level}")
                    last_level = level
                for alt, src in IMG_MD.findall(line):
                    if not alt.strip():
                        r.errors.append(f"`{f}:{i}` image `{src}` has no alt text")
                for txt, url in LINK_MD.findall(line):
                    if not txt.strip():
                        r.warnings.append(f"`{f}:{i}` link to `{url}` has no text")
                blank = blank + 1 if not line.strip() else 0
                if blank > 1:
                    if fix:
                        continue
                    r.warnings.append(f"`{f}:{i}` more than one blank line in a row")
            out.append(line)
        new = "\n".join(out)
        if not new.endswith("\n"):
            if fix:
                new += "\n"
            else:
                r.warnings.append(f"`{f}` does not end with a newline")
        if fix and new != text:
            (ROOT / f).write_text(new, encoding="utf-8")
            fixed += 1
    r.body.append(f"Checked {len(files)} Markdown files." + (f" Fixed {fixed}." if fix else
                  " Run `python scripts/maintenance.py markdown --fix` to fix whitespace automatically."))
    return r


def check_config() -> Result:
    """Configuration validator, part 2: config and data files."""
    r = Result("config", "Configuration files")
    try:
        import yaml  # type: ignore
    except ImportError:
        yaml = None
    cfg = {}
    for f in tracked_files():
        if f.startswith(SKIP_PREFIXES):
            continue
        p = ROOT / f
        try:
            if f.endswith(".toml"):
                data = tomllib.loads(p.read_text())
                if f == "hugo.toml":
                    cfg = data
            elif f.endswith(".json") and not f.endswith("package-lock.json"):
                json.loads(p.read_text())
            elif f.endswith((".yml", ".yaml")):
                if yaml:
                    yaml.safe_load(p.read_text())
                elif "\t" in p.read_text():
                    raise ValueError("tab character in YAML")
        except Exception as e:  # noqa: BLE001
            r.errors.append(f"`{f}` cannot be parsed: {e}")
    if cfg:
        if not str(cfg.get("baseURL", "")).startswith("https://"):
            r.errors.append("hugo.toml: baseURL should start with https://")
        params = cfg.get("params", {})
        for k in ("description", "author", "contactEmail"):
            if not params.get(k):
                r.warnings.append(f"hugo.toml: params.{k} is empty")
        pub = params.get("adsensePublisher", "")
        ads = ROOT / "static" / "ads.txt"
        if pub and ads.exists():
            pub_id = pub.replace("ca-", "")
            line = next((l for l in ads.read_text().splitlines() if l.strip() and not l.startswith("#")), "")
            parts = [p.strip() for p in line.split(",")]
            if len(parts) < 3 or parts[0] != "google.com" or parts[1] != pub_id or parts[2] != "DIRECT":
                r.errors.append(f"static/ads.txt does not match AdSense publisher `{pub_id}`: `{line}`")
        elif pub:
            r.errors.append("static/ads.txt is missing")
        if params.get("adsenseEnabled"):
            r.warnings.append("hugo.toml: adsenseEnabled is true; make sure the consent message is set up in AdSense")
    else:
        r.errors.append("hugo.toml is missing or empty")
    r.body.append("Parsed every tracked TOML, JSON and YAML file" + ("" if yaml else " (YAML: basic check only)") + ".")
    return r


def _versions() -> dict[str, dict[str, str]]:
    found: dict[str, dict[str, str]] = collections.defaultdict(dict)
    b = ROOT / "build.sh"
    if b.exists() and (m := re.search(r'HUGO_VERSION="?([\d.]+)', b.read_text())):
        found["Hugo"]["build.sh"] = m.group(1)
    pkg = ROOT / "package.json"
    if pkg.exists():
        data = json.loads(pkg.read_text())
        if v := data.get("hugo-bin", {}).get("version"):
            found["Hugo"]["package.json (hugo-bin.version)"] = v
        if v := data.get("version"):
            found["Site"]["package.json version"] = v
    for wf in (ROOT / ".github/workflows").glob("*.yml"):
        t = wf.read_text()
        for key, pat in (("Node", r"node-version:\s*['\"]?([\d.x]+)"),
                         ("Python", r"python-version:\s*['\"]?([\d.x]+)"),
                         ("Hugo", r"hugo-version:\s*['\"]?([\d.]+)")):
            for m in re.finditer(pat, t):
                found[key][f".github/workflows/{wf.name}"] = m.group(1)
    return found


SEMVER = re.compile(r"^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$")
TAG_FMT = re.compile(r"^v\d{4}\.\d{2}\.\d{2}(\.\d+)?$|^v\d+\.\d+\.\d+$")


def check_versions() -> Result:
    """Version synchronizer, semantic version checker and tag consistency checker."""
    r = Result("versions", "Versions and tags")
    rows = []
    for tool, places in sorted(_versions().items()):
        values = set(places.values())
        for place, v in places.items():
            rows.append([tool, v, f"`{place}`"])
        if tool == "Hugo" and len(values) > 1:
            r.errors.append(f"Hugo versions differ: {places}. Vercel uses build.sh; keep them equal.")
        elif len(values) > 1:
            r.warnings.append(f"{tool} versions differ across workflows: {places}")
        if tool == "Site" and not all(SEMVER.match(v) for v in values):
            r.errors.append(f"package.json version is not semantic versioning: {values}")
    r.body += table(["Tool", "Version", "Where"], rows)
    tags = [t for t in sh("git", "tag", "--list").split() if t]
    for t in tags:
        if not TAG_FMT.match(t):
            r.warnings.append(f"tag `{t}` does not follow vYYYY.MM.DD or vMAJOR.MINOR.PATCH")
    r.body.append("")
    r.body.append(f"Git tags: {len(tags)}" + (f" (latest `{sorted(tags)[-1]}`)" if tags else
                  ". Releases are optional; the Release workflow creates date tags like `v2026.12.14`."))
    return r


NAME_OK = re.compile(r"^[a-z0-9][a-z0-9._/-]*$")


def check_naming() -> Result:
    """Repository naming validator: URL-safe file names for everything that becomes a URL."""
    r = Result("naming", "File and folder names")
    for f in site_files(("content/", "static/", "data/", "layouts/")):
        if f.startswith("layouts/"):
            bad = " " in f
        else:
            bad = not NAME_OK.match(f.split("/", 1)[1]) and not f.startswith("content/") or " " in f \
                or (f.startswith("content/") and not re.match(r"^[a-z0-9_][a-z0-9._/-]*$", f.split("/", 1)[1]))
        if bad:
            r.warnings.append(f"`{f}`: use lowercase letters, digits, hyphens and dots only "
                              "(URLs are case-sensitive on Vercel)")
    return r


def check_files(large_mb: float = 5.0) -> Result:
    """Large file detector, binary file inventory, Git LFS inventory and submodule checker."""
    r = Result("files", "Large files, binaries, LFS and submodules")
    by_ext: dict[str, list[int]] = collections.defaultdict(lambda: [0, 0])
    big = []
    for f in tracked_files():
        p = ROOT / f
        if not p.is_file():
            continue
        size = p.stat().st_size
        ext = p.suffix.lower() or "(none)"
        if ext in BINARY_EXT or (ext not in TEXT_EXT and b"\0" in p.read_bytes()[:2048]):
            by_ext[ext][0] += 1
            by_ext[ext][1] += size
        if size > 100 * 2**20:
            r.errors.append(f"`{f}` is {human(size)}; GitHub rejects files over 100 MB")
        elif size > large_mb * 2**20:
            big.append([f"`{f}`", human(size)])
        elif ext in (".jpg", ".jpeg", ".png", ".webp") and size > 2 * 2**20 and "-4k" not in f:
            r.warnings.append(f"`{f}` is {human(size)}; images over 2 MB slow pages down")
    if big:
        r.warnings.append(f"{len(big)} file(s) over {large_mb:g} MB (listed below)")
        r.body += [f"**Files over {large_mb:g} MB**", ""] + table(["File", "Size"], big) + [""]
    rows = [[ext, n, human(s)] for ext, (n, s) in sorted(by_ext.items(), key=lambda x: -x[1][1])]
    r.body += ["**Binary files by type**", ""] + table(["Type", "Files", "Total"], rows) + [""]
    ga = ROOT / ".gitattributes"
    lfs = [l.split()[0] for l in ga.read_text().splitlines() if "filter=lfs" in l] if ga.exists() else []
    r.body.append(f"Git LFS: {'tracking ' + ', '.join(lfs) if lfs else 'not used (all files are stored in Git directly)'}.")
    gm = ROOT / ".gitmodules"
    if gm.exists():
        for path in re.findall(r"path\s*=\s*(.+)", gm.read_text()):
            if not (ROOT / path.strip()).exists():
                r.errors.append(f"submodule `{path.strip()}` is declared but missing")
        r.body.append("Submodules: " + sh("git", "submodule", "status", check=False).strip())
    else:
        r.body.append("Submodules: none.")
    return r


def check_duplicates(min_bytes: int = 1024) -> Result:
    """Duplicate file finder (SHA-256)."""
    r = Result("duplicates", "Duplicate files")
    groups: dict[str, list[str]] = collections.defaultdict(list)
    for f in site_files():
        p = ROOT / f
        if p.is_file() and p.stat().st_size >= min_bytes:
            groups[hashlib.sha256(p.read_bytes()).hexdigest()].append(f)
    dup = [g for g in groups.values() if len(g) > 1]
    wasted = sum((ROOT / g[0]).stat().st_size * (len(g) - 1) for g in dup)
    for g in sorted(dup, key=lambda g: -(ROOT / g[0]).stat().st_size):
        r.warnings.append(f"identical ({human((ROOT / g[0]).stat().st_size)}): " + ", ".join(f"`{x}`" for x in g))
    if dup:
        r.body.append(f"{len(dup)} group(s) of identical files, {human(wasted)} that could be saved.")
    return r


def check_empty_dirs() -> Result:
    """Empty folder detector."""
    r = Result("empty", "Empty folders")
    files = tracked_files()
    dirs = collections.defaultdict(list)
    for f in files:
        dirs[str(Path(f).parent)].append(Path(f).name)
    for d, names in sorted(dirs.items()):
        if set(names) <= {".gitkeep", ".keep"} and not any(x.startswith(d + "/") for x in dirs if x != d):
            r.warnings.append(f"`{d}/` only holds a placeholder file")
    for dirpath, dirnames, filenames in os.walk(ROOT):
        rel = os.path.relpath(dirpath, ROOT)
        dirnames[:] = [x for x in dirnames if x not in (".git", "node_modules", "public", "resources", ".vercel", "models")]
        if rel != "." and not dirnames and not filenames:
            r.warnings.append(f"`{rel}/` is empty on disk")
    return r


JUNK = {".DS_Store": ".DS_Store", "Thumbs.db": "Thumbs.db", "__pycache__/": "__pycache__/",
        ".env": ".env*", "node_modules/": "node_modules/", "public/": "public/",
        "resources/_gen/": "resources/", ".hugo_build.lock": ".hugo_build.lock", ".log": "*.log",
        ".vercel/": ".vercel", "models/": "models/"}


def check_gitignore() -> Result:
    """Git ignore generator: junk that is tracked, and patterns .gitignore should have."""
    r = Result("gitignore", ".gitignore")
    for f in tracked_files():
        for needle, pattern in JUNK.items():
            if f.endswith(needle) or f"/{needle}" in f"/{f}" or (needle == ".log" and f.endswith(".log")):
                r.errors.append(f"`{f}` is tracked but should be ignored (`{pattern}`)")
    ignore = (ROOT / ".gitignore").read_text() if (ROOT / ".gitignore").exists() else ""
    have = {l.strip() for l in ignore.splitlines()}
    suggest = [p for p in ("public/", "resources/", ".hugo_build.lock", "node_modules/", "__pycache__/",
                           ".env*", ".DS_Store", "Thumbs.db", "*.log", ".vercel", "models/") if p not in have]
    if suggest:
        r.warnings.append("add to .gitignore: " + ", ".join(f"`{s}`" for s in suggest))
    untracked = [l[3:] for l in sh("git", "status", "--porcelain").splitlines() if l.startswith("??")]
    for u in untracked:
        if u.rstrip("/") in ("public", "resources", "node_modules") or u.endswith((".log", ".pyc")):
            r.warnings.append(f"untracked `{u}` is not ignored")
    return r


TODO_RE = re.compile(r"\b(TODO|FIXME|HACK|XXX)\b[:(]?\s*(.*)")


def collect_todos() -> Result:
    """TODO collector and FIXME tracker. Writes reports/todo.md."""
    r = Result("todos", "TODO and FIXME notes")
    rows = []
    me = "scripts/maintenance.py"
    for f in site_files():
        if f == me or Path(f).suffix.lower() not in TEXT_EXT or f.startswith("static/data/"):
            continue
        for i, line in enumerate(read(f).splitlines(), 1):
            if m := TODO_RE.search(line):
                rows.append([m.group(1), f"`{f}:{i}`", m.group(2).strip()[:100].rstrip(" -*/>") or "—"])
    fixmes = [x for x in rows if x[0] in ("FIXME", "XXX")]
    if fixmes:
        r.warnings.append(f"{len(fixmes)} unresolved FIXME/XXX note(s)")
    r.body.append(f"{len(rows)} note(s): " + ", ".join(
        f"{k} {v}" for k, v in collections.Counter(x[0] for x in rows).most_common()) if rows else "No TODO or FIXME notes.")
    r.body += [""] + table(["Kind", "Where", "Note"], sorted(rows))
    return r


def check_docs() -> Result:
    """Documentation freshness checker."""
    r = Result("docs", "Documentation freshness")
    docs = [f for f in tracked_files() if f.endswith(".md") and not f.startswith(("content/",) + SKIP_PREFIXES)]
    rows = []
    for f in docs:
        last = sh("git", "log", "-1", "--format=%cs", "--", f, check=False).strip()
        age = (TODAY - dt.date.fromisoformat(last)).days if last else None
        rows.append([f"`{f}`", last or "?", age if age is not None else "?"])
        if age is not None and age > 120:
            r.warnings.append(f"`{f}` has not changed in {age} days; check it is still accurate")
        for ref in re.findall(r"`([A-Za-z0-9_./-]+/[A-Za-z0-9_./-]*|[A-Za-z0-9_-]+\.(?:md|json|toml|sh|py|yml|mjs))`", read(f)):
            if ref.startswith(("http", "/", "-")) or "*" in ref or "<" in ref:
                continue
            if not (ROOT / ref).exists() and not (ROOT / ref.rstrip("/")).exists():
                if not list(ROOT.glob(f"**/{Path(ref).name}"))[:1]:
                    r.warnings.append(f"`{f}` mentions `{ref}`, which does not exist")
    for f, meta, _, _ in content_pages():
        if f.startswith("content/guides/") and not f.endswith("_index.md"):
            d = parse_date(meta.get("lastmod") or meta.get("date"))
            if d and (TODAY - d.date()).days > 365:
                r.warnings.append(f"`{f}` was last updated {d.date()}; review the steps still work")
    r.body += table(["Document", "Last changed", "Days ago"], rows)
    return r


# ------------------------------------------------------------------ dependencies

PY_IMPORT_NAMES = {"pillow": "PIL", "torch": "torch", "torchvision": "torchvision", "numpy": "numpy",
                   "spandrel": "spandrel", "requests": "requests", "pyyaml": "yaml"}
COPYLEFT = re.compile(r"\b(A?GPL|LGPL|SSPL|EUPL|CC-BY-SA)", re.I)


def _dependency_inventory() -> list[dict]:
    deps = []
    pkg = ROOT / "package.json"
    if pkg.exists():
        data = json.loads(pkg.read_text())
        for kind in ("dependencies", "devDependencies"):
            for name, ver in data.get(kind, {}).items():
                deps.append({"eco": "npm", "name": name, "version": ver, "where": f"package.json ({kind})"})
    for wf in sorted((ROOT / ".github/workflows").glob("*.yml")):
        t = wf.read_text()
        for m in re.finditer(r"uses:\s*([\w.-]+/[\w.-]+)(?:/[\w./-]+)?@([\w.-]+)", t):
            deps.append({"eco": "actions", "name": m.group(1), "version": m.group(2), "where": wf.name})
        for line in re.findall(r"^\s*(?:python3? -m )?pip install ([^\n#]+)", t, re.M):
            for tok in line.split():
                if tok in ("&&", "||", ";", "|"):
                    break
                if tok.startswith("-") or "://" in tok or not re.match(r"^[A-Za-z0-9_.\[\]-]+(==[\w.]+)?$", tok):
                    continue
                name, _, ver = tok.partition("==")
                deps.append({"eco": "pypi", "name": name, "version": ver or "(unpinned)", "where": wf.name})
    seen, out = set(), []
    for d in deps:
        key = (d["eco"], d["name"], d["version"])
        if key not in seen:
            seen.add(key)
            out.append(d)
    return out


def _latest(d: dict, token: str | None) -> tuple[str, str]:
    """Return (latest_version, license) from the package's registry."""
    try:
        if d["eco"] == "npm":
            j = http_json(f"https://registry.npmjs.org/{d['name']}/latest")
            return j.get("version", "?"), str(j.get("license", "?"))
        if d["eco"] == "pypi":
            info = http_json(f"https://pypi.org/pypi/{d['name']}/json")["info"]
            lic = info.get("license_expression") or info.get("license") or ""
            if not lic or len(lic) > 40:
                lic = next((c.split("::")[-1].strip() for c in info.get("classifiers", [])
                            if c.startswith("License ::")), lic[:40] or "?")
            return info.get("version", "?"), lic
        if d["eco"] == "actions":
            j = http_json(f"https://api.github.com/repos/{d['name']}/releases/latest", token)
            lic = http_json(f"https://api.github.com/repos/{d['name']}/license", token).get("license", {}).get("spdx_id", "?")
            return j.get("tag_name", "?"), lic
    except Exception:  # noqa: BLE001
        pass
    return "?", "?"


def check_dependencies(network: bool = False) -> Result:
    """Dependency inventory, update reporter, unused-dependency detector,
    license detector and license compliance scanner."""
    r = Result("dependencies", "Dependencies and licences")
    deps = _dependency_inventory()
    token = os.environ.get("GITHUB_TOKEN")
    if network:
        with concurrent.futures.ThreadPoolExecutor(8) as pool:
            for d, (latest, lic) in zip(deps, pool.map(lambda x: _latest(x, token), deps)):
                d["latest"], d["license"] = latest, lic
    rows = []
    for d in deps:
        latest, lic = d.get("latest", "—"), d.get("license", "—")
        cur = d["version"].lstrip("^~v")
        outdated = network and latest not in ("?", "—") and cur and cur != "(unpinned)" and not latest.lstrip("v").startswith(
            cur.split(".")[0] if d["eco"] == "actions" else cur)
        if outdated and d["eco"] == "pypi":
            latest += " (pinned on purpose; upgrade torch and torchvision together)" if d["name"] in ("torch", "torchvision") else ""
        elif outdated:
            r.warnings.append(f"{d['eco']} `{d['name']}` {d['version']} → {latest} available ({d['where']})")
        if network and lic not in ("?", "—") and COPYLEFT.search(lic):
            r.warnings.append(f"{d['eco']} `{d['name']}` is {lic} (copyleft); fine for build tools, check before shipping its code")
        rows.append([d["eco"], f"`{d['name']}`", d["version"], latest, lic, d["where"]])
    r.body += table(["Type", "Package", "Using", "Latest", "Licence", "Where"], rows)
    # Unused: npm packages nobody calls, pip packages no script imports
    code = "\n".join(read(f) for f in tracked_files() if Path(f).suffix in (".py", ".sh", ".mjs", ".js", ".json", ".yml")
                     and not f.endswith("package-lock.json") and not f.startswith(SKIP_PREFIXES))
    for d in deps:
        if d["eco"] == "npm":
            used = d["name"] == "hugo-bin" and re.search(r"\bnpx hugo\b|\"hugo ", code) or \
                re.search(rf"require\(['\"]{re.escape(d['name'])}|from ['\"]{re.escape(d['name'])}", code)
            if not used:
                r.warnings.append(f"npm `{d['name']}` looks unused")
        elif d["eco"] == "pypi":
            mod = PY_IMPORT_NAMES.get(d["name"].lower(), d["name"].replace("-", "_"))
            if not re.search(rf"^\s*(import|from)\s+{re.escape(mod)}\b", code, re.M) and d["name"] != "torchvision":
                r.warnings.append(f"pip `{d['name']}` is installed in {d['where']} but no script imports `{mod}`")
    if not any((ROOT / n).exists() for n in ("LICENSE", "LICENSE.md", "LICENCE", "COPYING")):
        r.warnings.append("no LICENSE file: the code is public on GitHub but nobody may legally reuse it. "
                          "Add one only if you want to allow that; wallpapers stay under the site's personal-use licence.")
    if not network:
        r.body.append("\nLatest versions and licences are looked up with `--network` (the weekly run does this).")
    r.body.append("Dependabot (`.github/dependabot.yml`) opens update pull requests for npm and GitHub Actions.")
    return r


# ------------------------------------------------------------------ git history

def git_stats() -> Result:
    """Commit statistics, history statistics, contributor leaderboard, activity
    calendar / contribution graph and code ownership report."""
    r = Result("history", "Commit activity")
    if sh("git", "rev-parse", "--is-shallow-repository").strip() == "true":
        r.body.append("Shallow clone: history statistics need `fetch-depth: 0`.")
    log = sh("git", "log", "--no-merges", "--format=%x1e%H%x1f%an%x1f%cs%x1f%s", "--name-only", "-n", "3000")
    commits = []
    for chunk in log.split("\x1e")[1:]:
        head, _, files = chunk.partition("\n")
        h, author, date, subject = head.split("\x1f")
        commits.append({"author": author, "date": dt.date.fromisoformat(date), "subject": subject,
                        "files": [x for x in files.split("\n") if x]})
    if not commits:
        return r
    bots = re.compile(r"bot\b|\[bot\]|github-actions", re.I)
    days = collections.Counter(c["date"] for c in commits)
    last = lambda n: sum(1 for c in commits if (TODAY - c["date"]).days < n)  # noqa: E731
    first = min(c["date"] for c in commits)
    r.body += [f"- Commits: **{len(commits)}** since {first} · last 7 days **{last(7)}** · "
               f"last 30 days **{last(30)}**",
               f"- Active days in the last 30: **{len({c['date'] for c in commits if (TODAY - c['date']).days < 30})}**", ""]
    # Daily report (last 14 days)
    r.body += ["**Commits per day (last 14 days)**", ""] + table(
        ["Day", "Commits", ""], [[d.strftime("%a %d %b"), days.get(d, 0), "█" * days.get(d, 0)]
                                 for d in (TODAY - dt.timedelta(n) for n in range(13, -1, -1))]) + [""]
    # Leaderboard
    since = TODAY - dt.timedelta(days=90)
    board = collections.Counter(c["author"] for c in commits if c["date"] >= since)
    r.body += ["**Contributors, last 90 days**", ""] + table(
        ["#", "Author", "Commits", "Type"],
        [[i, a, n, "bot" if bots.search(a) else "person"] for i, (a, n) in enumerate(board.most_common(10), 1)]) + [""]
    # Ownership by top-level area
    owners: dict[str, collections.Counter] = collections.defaultdict(collections.Counter)
    churn = collections.Counter()
    for c in commits:
        for f in c["files"]:
            area = "/".join(f.split("/")[:2]) if f.count("/") >= 2 else f.split("/")[0]
            owners[area][c["author"]] += 1
            churn[f] += 1
    rows = [[f"`{a}`", ctr.most_common(1)[0][0], f"{100 * ctr.most_common(1)[0][1] // sum(ctr.values())}%",
             sum(ctr.values())] for a, ctr in sorted(owners.items(), key=lambda x: -sum(x[1].values()))[:15]]
    r.body += ["**Code ownership (who changes each area most)**", ""] + table(
        ["Area", "Main author", "Share", "Changes"], rows) + [""]
    r.body += ["**Most frequently changed files**", ""] + table(
        ["File", "Commits"], [[f"`{f}`", n] for f, n in churn.most_common(10)]) + [""]
    _activity_svg(days)
    r.body.append("![Commit activity, last 26 weeks](activity.svg)")
    return r


def _activity_svg(days: collections.Counter, weeks: int = 26) -> None:
    """Contribution calendar as an SVG (reports/activity.svg)."""
    start = TODAY - dt.timedelta(days=TODAY.weekday() + 7 * (weeks - 1))
    peak = max([days.get(start + dt.timedelta(i), 0) for i in range(weeks * 7)] + [1])
    shades = ["#1b1f24", "#0b4f6c", "#007BA7", "#3FB8EA", "#FF2D95"]
    cells = []
    for i in range(weeks * 7):
        d = start + dt.timedelta(i)
        if d > TODAY:
            break
        n = days.get(d, 0)
        lvl = 0 if n == 0 else min(4, 1 + int(3 * n / peak))
        cells.append(f'<rect x="{30 + (i // 7) * 14}" y="{20 + (i % 7) * 14}" width="11" height="11" rx="2" '
                     f'fill="{shades[lvl]}"><title>{d}: {n} commit{"s" if n != 1 else ""}</title></rect>')
    w = 30 + weeks * 14 + 10
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="130" viewBox="0 0 {w} 130" '
           f'font-family="sans-serif" font-size="10"><rect width="100%" height="100%" fill="#0A0A0A"/>'
           f'<text x="30" y="13" fill="#A9AFB9">Commits, last {weeks} weeks (to {TODAY})</text>'
           + "".join(f'<text x="2" y="{29 + k * 14}" fill="#767D88">{n}</text>'
                     for k, n in ((0, "Mon"), (2, "Wed"), (4, "Fri")))
           + "".join(cells) + "</svg>")
    REPORTS.mkdir(exist_ok=True)
    (REPORTS / "activity.svg").write_text(svg)


def size_history(record: bool = False) -> Result:
    """Repository size tracker. Appends to reports/history/size.csv when record=True."""
    r = Result("size", "Repository size")
    files = [ROOT / f for f in tracked_files()]
    total = sum(p.stat().st_size for p in files if p.is_file())
    images = sum(p.stat().st_size for p in files if p.is_file() and p.suffix.lower() in BINARY_EXT)
    git_dir = sum(p.stat().st_size for p in (ROOT / ".git").rglob("*") if p.is_file())
    commits = sh("git", "rev-list", "--count", "HEAD", check=False).strip() or "0"
    row = [TODAY.isoformat(), len(files), total, images, git_dir, commits]
    hist = REPORTS / "history" / "size.csv"
    rows = list(csv.reader(hist.open())) if hist.exists() else [["date", "files", "bytes", "binary_bytes", "git_bytes", "commits"]]
    if record:
        rows = [x for x in rows if x[0] != row[0]] + [[str(c) for c in row]]
        hist.parent.mkdir(parents=True, exist_ok=True)
        with hist.open("w", newline="") as fh:
            csv.writer(fh).writerows(rows)
    r.body += table(["Date", "Files", "Checkout", "Images & binaries", ".git", "Commits"],
                    [[x[0], x[1], human(int(x[2])), human(int(x[3])), human(int(x[4])), x[5]] for x in rows[1:][-8:]]
                    or [[row[0], row[1], human(total), human(images), human(git_dir), commits]])
    if git_dir > 900 * 2**20:
        r.warnings.append(f".git is {human(git_dir)}; GitHub recommends repositories stay under 1 GB")
    return r


# ------------------------------------------------------------------ GitHub API

def _gh(path: str, token: str, repo: str):
    return http_json(f"https://api.github.com/repos/{repo}" + (f"/{path}" if path else ""), token)


LABEL_HINTS = {"bug": r"\b(bug|broken|error|fail|crash|404)\b", "wallpaper": r"wallpaper|image|4k|phone",
               "adsense": r"adsense|ads\.txt|consent", "seo": r"\bseo\b|sitemap|search console|google",
               "design": r"\b(css|theme|layout|design|ui)\b", "automation": r"workflow|action|ci\b|automation",
               "documentation": r"readme|docs?\b|guide"}


def github_reports(stale_days: int = 30) -> Result:
    """Branch cleanup reporter, pull request and issue age reporters, merge
    conflict detector (open PRs), duplicate issue detector and label suggestions."""
    r = Result("github", "Branches, pull requests and issues")
    token, repo = os.environ.get("GITHUB_TOKEN"), os.environ.get("GITHUB_REPOSITORY")
    if not (token and repo):
        r.body.append("Skipped: needs GITHUB_TOKEN and GITHUB_REPOSITORY (set automatically in GitHub Actions).")
        return r
    now = dt.datetime.now(dt.timezone.utc)
    age = lambda s: (now - dt.datetime.fromisoformat(s.replace("Z", "+00:00"))).days  # noqa: E731
    default = _gh("", token, repo)["default_branch"]
    rows = []
    for b in _gh("branches?per_page=100", token, repo):
        name = b["name"]
        if name == default:
            continue
        info = _gh(f"branches/{name}", token, repo)
        days = age(info["commit"]["commit"]["committer"]["date"])
        cmp = _gh(f"compare/{default}...{name}", token, repo)
        merged = cmp.get("ahead_by", 1) == 0
        verdict = "merged — safe to delete" if merged else ("stale" if days > stale_days else "active")
        if merged or days > stale_days:
            rows.append([f"`{name}`", days, cmp.get("ahead_by"), cmp.get("behind_by"), verdict])
    if rows:
        r.warnings.append(f"{len(rows)} branch(es) are merged or have had no commits for {stale_days}+ days")
        r.body += ["**Branches to clean up**", ""] + table(["Branch", "Days idle", "Ahead", "Behind", "Status"],
                                                           sorted(rows, key=lambda x: -x[1])) + [""]
    prs = _gh("pulls?state=open&per_page=100", token, repo)
    prow = []
    for p in prs:
        detail = _gh(f"pulls/{p['number']}", token, repo)
        state = {True: "clean", False: "**has conflicts**", None: "checking"}[detail.get("mergeable")]
        if detail.get("mergeable") is False:
            r.warnings.append(f"PR #{p['number']} has merge conflicts with {default}")
        d = age(p["created_at"])
        if d > 14:
            r.warnings.append(f"PR #{p['number']} has been open {d} days")
        prow.append([f"[#{p['number']}]({p['html_url']})", p["title"][:60], d, state])
    r.body += ["**Open pull requests**", ""] + (table(["PR", "Title", "Days open", "Merge"], prow) or ["None."]) + [""]
    issues = [i for i in _gh("issues?state=open&per_page=100", token, repo) if "pull_request" not in i]
    irow = []
    for i in issues:
        d, idle = age(i["created_at"]), age(i["updated_at"])
        labels = ", ".join(l["name"] for l in i["labels"]) or "—"
        hint = ""
        if not i["labels"]:
            text = f"{i['title']} {i.get('body') or ''}".lower()
            hint = ", ".join(k for k, pat in LABEL_HINTS.items() if re.search(pat, text))
        irow.append([f"[#{i['number']}]({i['html_url']})", i["title"][:60], d, idle, labels, hint or "—"])
        if d > 60:
            r.warnings.append(f"issue #{i['number']} has been open {d} days")
    r.body += ["**Open issues**", ""] + (table(["Issue", "Title", "Days open", "Days idle", "Labels",
                                                "Suggested labels"], irow) or ["None."]) + [""]
    titles = [(i["number"], i["title"].lower()) for i in issues]
    for a in range(len(titles)):
        for b in range(a + 1, len(titles)):
            ratio = difflib.SequenceMatcher(None, titles[a][1], titles[b][1]).ratio()
            if ratio > 0.8:
                r.warnings.append(f"issues #{titles[a][0]} and #{titles[b][0]} look like duplicates ({ratio:.0%} similar titles)")
    return r


# ------------------------------------------------------------- pull request tools

CONVENTIONAL = re.compile(r"^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert|data|content)(\(.+\))?!?: .+")


def lint_commits(rev_range: str) -> Result:
    """Commit message validator."""
    r = Result("commits", "Commit messages")
    for line in sh("git", "log", "--no-merges", "--format=%h%x1f%s%x1f%b", rev_range, check=False).split("\n"):
        if "\x1f" not in line:
            continue
        h, subject, _ = line.split("\x1f")
        if not subject.strip():
            r.errors.append(f"`{h}` has an empty message")
        if re.match(r"(?i)^(wip|fixup!|squash!|tmp|asdf|update$|changes?$)", subject.strip()):
            r.errors.append(f"`{h}` \"{subject}\": squash or reword work-in-progress commits before merging")
        if len(subject) > 72:
            r.warnings.append(f"`{h}` subject is {len(subject)} characters (keep it under 72)")
        if subject.endswith("."):
            r.warnings.append(f"`{h}` subject ends with a full stop")
        if subject[:1].islower() and not CONVENTIONAL.match(subject):
            r.warnings.append(f"`{h}` \"{subject}\": start with a capital letter or a type like `fix:`")
    return r


def check_pr(base: str) -> Result:
    """Pull request checklist checker and merge conflict detector."""
    r = Result("pr", "Pull request")
    event = os.environ.get("GITHUB_EVENT_PATH")
    body = ""
    if event and Path(event).exists():
        body = (json.loads(Path(event).read_text()).get("pull_request") or {}).get("body") or ""
    if event:
        for section in ("## What changed", "## Checklist"):
            if section.lower() not in body.lower():
                r.warnings.append(f"PR description is missing the \"{section[3:]}\" section from the template")
        unchecked = re.findall(r"^\s*[-*] \[ \] (.+)$", body, re.M)
        for item in unchecked:
            r.warnings.append(f"checklist item not ticked: {item.strip()}")
    out = subprocess.run(["git", "merge-tree", "--write-tree", "--name-only", base, "HEAD"],
                         cwd=ROOT, capture_output=True, text=True)
    if out.returncode == 1:
        files = [l for l in out.stdout.splitlines()[1:] if l and not l.startswith(("Auto-merging", "CONFLICT"))]
        r.errors.append(f"merging into `{base}` will conflict in: " + ", ".join(f"`{f}`" for f in files[:10]))
    elif out.returncode not in (0, 1):
        r.body.append(f"Merge check skipped: {out.stderr.strip()[:200]}")
    else:
        r.body.append(f"Merges cleanly into `{base}`.")
    return r


# --------------------------------------------------------- generators (README etc.)

def _replace_block(text: str, name: str, content: str) -> str:
    start, end = f"<!-- auto:{name}:start -->", f"<!-- auto:{name}:end -->"
    block = f"{start}\n{content.strip()}\n{end}"
    if start in text and end in text:
        return re.sub(re.escape(start) + r".*?" + re.escape(end), lambda _: block, text, flags=re.S)
    return text


def site_stats() -> dict[str, int]:
    walls = [f for f in tracked_files() if f.startswith("static/images/wallpapers/")
             and f.lower().endswith((".jpg", ".jpeg", ".png", ".webp"))]
    desktop = [f for f in walls if "/phone/" not in f and not Path(f).stem.endswith("-4k")]
    styles = 0
    if (ROOT / "data/styles.toml").exists():
        data = tomllib.loads(read("data/styles.toml"))
        styles = len(next((v for v in data.values() if isinstance(v, list)), []))
    pages = content_pages()
    leaf = lambda sec: [p for p in pages if p[0].startswith(f"content/{sec}/") and not p[0].endswith("_index.md")  # noqa: E731
                        and not p[1].get("draft")]
    return {"collections": len(leaf("wallpapers")), "desktop": len(desktop),
            "4k": sum(1 for f in walls if Path(f).stem.endswith("-4k")),
            "phone": sum(1 for f in walls if "/phone/" in f), "guides": len(leaf("guides")), "styles": styles,
            "words": sum(len(re.findall(r"[A-Za-z']+", p[2])) for p in pages)}


def file_tree(depth: int = 2) -> str:
    counts: dict[str, int] = collections.Counter()
    for f in tracked_files():
        parts = f.split("/")
        for d in range(1, min(depth, len(parts) - 1) + 1):
            counts["/".join(parts[:d]) + "/"] += 1
    lines = ["tech-blog/"]
    for path in sorted(counts):
        level = path.count("/") - 1
        lines.append("    " * level + f"├── {path.split('/')[-2]}/  ({counts[path]} files)")
    tops = sorted({f for f in tracked_files() if "/" not in f})
    lines += [f"├── {f}" for f in tops]
    return "\n".join(lines)


def update_readme() -> Result:
    """README auto updater: statistics, badges, table of contents and file tree."""
    r = Result("readme", "README")
    p = ROOT / "README.md"
    text = p.read_text()
    s = site_stats()
    repo = os.environ.get("GITHUB_REPOSITORY", "Abhishek01239/tech-blog")
    badges = " ".join(
        f"[![{n}](https://github.com/{repo}/actions/workflows/{w}/badge.svg)](https://github.com/{repo}/actions/workflows/{w})"
        for n, w in (("Site checks", "site-checks.yml"), ("Weekly maintenance", "weekly-maintenance.yml"),
                     ("Make 4K", "make-4k.yml")))
    badges += (f" ![Wallpapers](https://img.shields.io/badge/wallpapers-{s['desktop'] + s['phone']}-FF2D95)"
               f" ![Guides](https://img.shields.io/badge/guides-{s['guides']}-007BA7)")
    stats = "\n".join([
        "| Library | Count |", "|---|---|",
        f"| Daily wallpaper collections | {s['collections']} |",
        f"| Laptop & desktop wallpapers | {s['desktop']} |",
        f"| 4K (AI-upscaled) copies | {s['4k']} |",
        f"| Phone wallpapers | {s['phone']} |",
        f"| Styles | {s['styles']} |",
        f"| Guides | {s['guides']} |",
        f"| Words of written content | {s['words']:,} |",
        "", f"_Updated automatically on {TODAY} by the weekly maintenance workflow._"])
    new = _replace_block(text, "badges", badges)
    new = _replace_block(new, "stats", stats)
    new = _replace_block(new, "tree", "```text\n" + file_tree() + "\n```")
    heads = [(len(m.group(1)), m.group(2).strip()) for m in re.finditer(r"^(##+)\s+(.+)$", new, re.M)
             if m.group(2).strip() != "Contents"]
    toc = "\n".join("  " * (lvl - 2) + f"- [{t}](#{re.sub(r'[^a-z0-9 -]', '', t.lower()).replace(' ', '-')})"
                    for lvl, t in heads if lvl <= 3)
    new = _replace_block(new, "toc", toc)
    if new != text:
        p.write_text(new)
        r.body.append("README updated.")
    else:
        r.body.append("README already up to date" + ("" if "<!-- auto:" in text else
                      " (add `<!-- auto:stats:start -->` / `end` markers to enable it)") + ".")
    return r


SECTIONS = [("Fixes", r"^(fix|repair|correct)|\bfix(es|ed)?\b"), ("Wallpapers", r"wallpaper|\b4k\b|phone"),
            ("Content", r"^(add|publish|write|new)\b.*(guide|post|page|article)|^content:"),
            ("Design", r"theme|css|design|layout|redesign|style"), ("Data", r"^data:|snapshot"),
            ("Automation", r"workflow|action|automation|script|ci\b"),
            ("SEO & AdSense", r"adsense|seo|sitemap|ads\.txt|consent")]


def _classify(subject: str) -> str:
    s = subject.lower()
    return next((name for name, pat in SECTIONS if re.search(pat, s)), "Other changes")


def _commits(rev: str = "HEAD", since: str | None = None) -> list[tuple[str, str, str]]:
    args = ["git", "log", "--no-merges", "--format=%cs%x1f%h%x1f%s", rev]
    if since:
        args.insert(3, f"--since={since}")
    out = []
    for line in sh(*args, check=False).splitlines():
        d, h, s = line.split("\x1f", 2)
        if s.startswith(("Merge ", "Revert \"Revert")):
            continue
        out.append((d, h, s))
    return out


def notes_markdown(commits: list[tuple[str, str, str]], repo: str) -> str:
    groups: dict[str, list] = collections.defaultdict(list)
    for d, h, s in commits:
        groups[_classify(s)].append((d, h, s))
    out = []
    for name in [n for n, _ in SECTIONS] + ["Other changes"]:
        if groups.get(name):
            merged: dict[str, list[str]] = {}
            for _, h, s in groups[name]:
                merged.setdefault(s, []).append(h)
            out += [f"### {name}", ""] + [
                f"- {s} ([`{hs[0]}`](https://github.com/{repo}/commit/{hs[0]}))" + (f" ×{len(hs)}" if len(hs) > 1 else "")
                for s, hs in merged.items()] + [""]
    return "\n".join(out) or "No changes."


def changelog() -> Result:
    """Changelog generator: CHANGELOG.md grouped by month and type."""
    r = Result("changelog", "Changelog")
    repo = os.environ.get("GITHUB_REPOSITORY", "Abhishek01239/tech-blog")
    commits = _commits()[:1500]
    months: dict[str, list] = collections.defaultdict(list)
    for c in commits:
        months[c[0][:7]].append(c)
    out = ["# Changelog", "", "Generated automatically from commit messages by "
           "`scripts/maintenance.py changelog`. Do not edit by hand.", ""]
    for m in sorted(months, reverse=True):
        label = dt.date.fromisoformat(m + "-01").strftime("%B %Y")
        out += [f"## {label}", "", notes_markdown(months[m], repo).replace("### ", "#### "), ""]
    (ROOT / "CHANGELOG.md").write_text("\n".join(out).rstrip() + "\n")
    r.body.append(f"CHANGELOG.md written from {len(commits)} commits.")
    return r


# --------------------------------------------------------------------- dashboard

def write_dashboard(results: list[Result], title: str = "Repository maintenance dashboard", save: bool = True) -> str:
    REPORTS.mkdir(exist_ok=True)
    errors = sum(len(r.errors) for r in results)
    warns = sum(len(r.warnings) for r in results)
    head = [f"# {title}", "",
            f"Generated {dt.datetime.now(dt.timezone.utc):%Y-%m-%d %H:%M} UTC by `scripts/maintenance.py`. "
            f"**{errors} error(s), {warns} warning(s).**", ""]
    head += table(["Check", "Status", "Errors", "Warnings"],
                  [[f"[{r.title}](#{re.sub(r'[^a-z0-9 -]', '', r.title.lower()).replace(' ', '-')})",
                    r.status, len(r.errors), len(r.warnings)] for r in results]) + [""]
    md = "\n".join(head + [r.markdown() for r in results])
    if save:
        (REPORTS / "maintenance.md").write_text(md)
    todo = next((r for r in results if r.name == "todos"), None)
    if todo and save:
        (REPORTS / "todo.md").write_text(todo.markdown(limit=500))
    deps = next((r for r in results if r.name == "dependencies"), None)
    if deps and save:
        (REPORTS / "dependencies.md").write_text(deps.markdown(limit=500))
    if summary := os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(summary, "a") as fh:
            fh.write(md.replace("](activity.svg)", "](https://github.com/"
                                + os.environ.get("GITHUB_REPOSITORY", "") + "/blob/main/reports/activity.svg)") + "\n")
    return md


def emit_annotations(results: list[Result]) -> None:
    if not os.environ.get("GITHUB_ACTIONS"):
        return
    for r in results:
        for level, items in (("error", r.errors), ("warning", r.warnings)):
            for msg in items[:20]:
                m = re.match(r"`([^`:]+)(?::(\d+))?`", msg)
                loc = f" file={m.group(1)}" + (f",line={m.group(2)}" if m.group(2) else "") if m and (ROOT / m.group(1)).exists() else ""
                print(f"::{level}{loc}::{r.title}: {msg.replace('`', '')}")


def print_results(results: list[Result]) -> None:
    for r in results:
        print(f"{r.status:9} {r.title}  ({len(r.errors)} errors, {len(r.warnings)} warnings)")
        for e in r.errors[:15]:
            print(f"    ERROR   {e}")
        for w in r.warnings[:8]:
            print(f"    warning {w}")
        if len(r.warnings) > 8:
            print(f"    … {len(r.warnings) - 8} more warnings in the report")


# --------------------------------------------------------------------------- CLI

def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def add(name, help_, *opts):
        p = sub.add_parser(name, help=help_)
        for o in opts:
            if o == "public":
                p.add_argument("--public", help="built site folder (e.g. public) to check every internal link")
            elif o == "network":
                p.add_argument("--network", action="store_true", help="look things up online")
            elif o == "strict":
                p.add_argument("--strict", action="store_true", help="exit 1 when any error is found")
        return p

    add("report", "full maintenance dashboard (all checks)", "public", "network", "strict").add_argument(
        "--github", action="store_true", help="include branch/PR/issue reports (needs GITHUB_TOKEN)")
    add("check", "fast site checks for pushes and pull requests", "public", "strict")
    add("links", "broken link scanner", "public", "network", "strict")
    add("markdown", "Markdown formatter/linter", "strict").add_argument("--fix", action="store_true")
    for name, help_ in (("frontmatter", "page front matter validator"), ("wallpapers", "wallpaper post and log check"),
                        ("config", "configuration validator"), ("versions", "version sync, semver and tag checks"),
                        ("naming", "file naming validator"), ("files", "large/binary/LFS/submodule inventory"),
                        ("duplicates", "duplicate file finder"), ("empty", "empty folder detector"),
                        ("gitignore", "gitignore suggestions"), ("todos", "TODO/FIXME collector"),
                        ("docs", "documentation freshness"), ("history", "commit statistics and activity graph"),
                        ("github", "branches, PRs and issues report"), ("readme", "update README auto blocks"),
                        ("changelog", "regenerate CHANGELOG.md"), ("tree", "print the repository file tree"),
                        ("stats", "print site statistics as JSON")):
        add(name, help_, "strict")
    add("dependencies", "dependency inventory, updates, licences", "network", "strict")
    add("size", "repository size tracker").add_argument("--record", action="store_true")
    add("commits", "commit message validator", "strict").add_argument("range", nargs="?", default="origin/main..HEAD")
    add("pr", "PR checklist and merge conflict check", "strict").add_argument("--base", default="origin/main")
    rn = add("release-notes", "release notes since a tag or date")
    rn.add_argument("--since", help="tag, commit or date (default: latest tag)")
    rn.add_argument("--output")

    a = ap.parse_args(argv)
    public = getattr(a, "public", None)
    network = getattr(a, "network", False)
    single = {"frontmatter": check_frontmatter, "wallpapers": check_wallpapers, "config": check_config,
              "versions": check_versions, "naming": check_naming, "files": check_files,
              "duplicates": check_duplicates, "empty": check_empty_dirs, "gitignore": check_gitignore,
              "todos": collect_todos, "docs": check_docs, "history": git_stats, "github": github_reports,
              "readme": update_readme, "changelog": changelog}

    if a.cmd == "tree":
        print(file_tree(3))
        return 0
    if a.cmd == "stats":
        print(json.dumps(site_stats(), indent=2))
        return 0
    if a.cmd == "release-notes":
        repo = os.environ.get("GITHUB_REPOSITORY", "Abhishek01239/tech-blog")
        since = a.since or sh("git", "describe", "--tags", "--abbrev=0", check=False).strip()
        commits = _commits(f"{since}..HEAD") if since and not re.match(r"\d{4}-\d\d-\d\d$", since) else _commits(since=since)
        text = f"## What's new\n\n{len(commits)} change(s)" + (f" since `{since}`" if since else "") + ".\n\n" \
            + notes_markdown(commits, repo)
        (Path(a.output).write_text(text) if a.output else print(text))
        return 0

    if a.cmd == "check":
        results = [check_frontmatter(), check_wallpapers(), check_links(public), check_markdown(),
                   check_config(), check_versions(), check_naming(), check_files(), check_gitignore()]
    elif a.cmd == "report":
        results = [check_frontmatter(), check_wallpapers(), check_links(public, network), check_markdown(),
                   check_config(), check_versions(), check_naming(), check_files(), check_duplicates(),
                   check_empty_dirs(), check_gitignore(), collect_todos(), check_docs(),
                   check_dependencies(network), git_stats(), size_history(record=True)]
        if a.github:
            try:
                results.append(github_reports())
            except Exception as e:  # noqa: BLE001 - the API is optional; never break the report
                gr = Result("github", "Branches, pull requests and issues")
                gr.warnings.append(f"GitHub API unavailable: {e}")
                results.append(gr)
    elif a.cmd == "links":
        results = [check_links(public, network)]
    elif a.cmd == "markdown":
        results = [check_markdown(a.fix)]
    elif a.cmd == "dependencies":
        results = [check_dependencies(network)]
    elif a.cmd == "size":
        results = [size_history(a.record)]
    elif a.cmd == "commits":
        results = [lint_commits(a.range)]
    elif a.cmd == "pr":
        results = [check_pr(a.base)]
    else:
        try:
            results = [single[a.cmd]()]
        except urllib.error.URLError as e:
            print(f"{a.cmd}: network/API error: {e}")
            return 0

    print_results(results)
    emit_annotations(results)
    if a.cmd in ("report", "check"):
        write_dashboard(results, "Repository maintenance dashboard" if a.cmd == "report" else "Site checks",
                        save=a.cmd == "report")
    elif os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as fh:
            fh.write("\n".join(r.markdown() for r in results) + "\n")
    errors = sum(len(r.errors) for r in results)
    return 1 if getattr(a, "strict", False) and errors else 0


if __name__ == "__main__":
    sys.exit(main())
