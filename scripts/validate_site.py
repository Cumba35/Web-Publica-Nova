#!/usr/bin/env python3
"""Validate local links, assets and basic accessibility in the NOVA public site."""
from __future__ import annotations
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import json
import re
import sys
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE_PREFIX = "/Web-Publica-Nova"

class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refs = []
        self.ids = set()
        self.lang = False
        self.title = False
        self.viewport = False
        self.h1 = False
        self.in_title = False
        self.images_without_alt = 0
        self.blank_without_rel = 0
        self.scripts = []
        self.legacy_menu_buttons = 0
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = bool(a.get("lang"))
        if tag == "title":
            self.in_title = True
        if tag == "meta" and (a.get("name") or "").lower() == "viewport":
            self.viewport = True
        if tag == "h1":
            self.h1 = True
        if a.get("id"):
            self.ids.add(a["id"])
        if tag == "a" and a.get("name"):
            self.ids.add(a["name"])
        for attr in ("href", "src", "poster"):
            value = a.get(attr)
            if value:
                self.refs.append((value, tag, attr))
        if tag == "script" and a.get("src"):
            self.scripts.append(a["src"])
        if tag == "button" and "menu-toggle" in (a.get("class") or "").split():
            self.legacy_menu_buttons += 1
        if tag == "img" and "alt" not in a:
            self.images_without_alt += 1
        if tag == "a" and a.get("target") == "_blank":
            rel = set((a.get("rel") or "").lower().split())
            if not {"noopener", "noreferrer"}.issubset(rel):
                self.blank_without_rel += 1
    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
    def handle_data(self, data):
        if self.in_title and data.strip():
            self.title = True

def local_target(source: Path, raw: str):
    raw = raw.strip()
    if not raw or raw.startswith("#"):
        return None, urlsplit(raw).fragment
    parts = urlsplit(raw)
    if parts.scheme or parts.netloc:
        return None, parts.fragment
    path = unquote(parts.path)
    if not path:
        return source, parts.fragment
    if path.startswith(BASE_PREFIX + "/"):
        path = path[len(BASE_PREFIX):]
    elif path == BASE_PREFIX:
        path = "/"
    if path.startswith("/"):
        target = ROOT / path.lstrip("/")
    else:
        target = source.parent / path
    target = target.resolve()
    try:
        target.relative_to(ROOT.resolve())
    except ValueError:
        return Path("__OUTSIDE_SITE__"), parts.fragment
    if target.is_dir():
        target = target / "index.html"
    return target, parts.fragment

errors = []
pages = sorted(ROOT.rglob("*.html"))
if not pages:
    errors.append("No HTML pages found.")
for page in pages:
    parser = PageParser()
    try:
        parser.feed(page.read_text(encoding="utf-8"))
    except Exception as exc:
        errors.append(f"{page.relative_to(ROOT)}: HTML parse error: {exc}")
        continue
    rel = page.relative_to(ROOT)
    for ok, label in ((parser.lang, "html lang"), (parser.title, "title"), (parser.viewport, "viewport meta"), (parser.h1, "h1")):
        if not ok:
            errors.append(f"{rel}: missing {label}")
    if parser.images_without_alt:
        errors.append(f"{rel}: {parser.images_without_alt} image(s) without alt")
    if parser.blank_without_rel:
        errors.append(f"{rel}: {parser.blank_without_rel} target=_blank link(s) missing rel=noopener noreferrer")
    shared_loaders = [src for src in parser.scripts if src.lstrip("./").endswith("assets/js/site-navigation.js")]
    if len(shared_loaders) != 1:
        errors.append(f"{rel}: expected exactly one shared NOVA navigation/account loader; found {len(shared_loaders)}")
    if parser.legacy_menu_buttons:
        errors.append(f"{rel}: legacy menu-toggle button found; the user/account icon must be the single global menu control")
    if not any(raw == BASE_PREFIX + "/#donaciones" for raw, _, _ in parser.refs):
        errors.append(f"{rel}: missing global donation navigation link")
    for raw, tag, attr in parser.refs:
        if raw.startswith("https://cumba35.github.io/Nova-APPS/"):
            errors.append(f"{rel}: link points to Nova Apps GitHub Pages, which is not currently published: {raw}")
        target, fragment = local_target(page, raw)
        if target is None:
            if fragment and raw.startswith("#") and fragment not in parser.ids:
                errors.append(f"{rel}: missing in-page anchor #{fragment}")
            continue
        if target == Path("__OUTSIDE_SITE__"):
            errors.append(f"{rel}: local reference escapes site root: {raw}")
            continue
        if not target.exists():
            errors.append(f"{rel}: broken local {tag} {attr}: {raw} -> {target.relative_to(ROOT) if target.is_relative_to(ROOT) else target}")
            continue
        if fragment and target.suffix.lower() == ".html":
            dest = PageParser()
            try:
                dest.feed(target.read_text(encoding="utf-8"))
                if fragment not in dest.ids:
                    errors.append(f"{rel}: missing anchor #{fragment} in {target.relative_to(ROOT)}")
            except Exception as exc:
                errors.append(f"{rel}: could not inspect anchor target {raw}: {exc}")

# Guard the shared account/menu controller and its core interactions against regressions.
account_file = ROOT / "assets/js/account.js"
navigation_file = ROOT / "assets/js/site-navigation.js"
if not account_file.is_file():
    errors.append("Missing assets/js/account.js.")
else:
    account_js = account_file.read_text(encoding="utf-8")
    for token, label in (
        ("signInWithOAuth", "Google sign-in"),
        ("updateUser", "profile editing"),
        ("signOut", "sign-out"),
        ("nova-theme", "theme persistence"),
        ("Cambiar a modo claro", "light-mode action label"),
        ("Cambiar a modo oscuro", "dark-mode action label"),
        ('aria-expanded', "accessible menu state"),
        ('addEventListener("keydown"', "Escape-key handling"),
    ):
        if token not in account_js:
            errors.append(f"assets/js/account.js: missing {label} implementation.")
if not navigation_file.is_file():
    errors.append("Missing assets/js/site-navigation.js.")
else:
    navigation_js = navigation_file.read_text(encoding="utf-8")
    if 'assets/js/account.js' not in navigation_js:
        errors.append("assets/js/site-navigation.js: does not load the shared account/menu controller.")

# The NOVA IA public launcher must be self-hosted by this public repository.
launcher_css = ROOT / "assets" / "css" / "nova-assistant-launcher.css"
launcher_js = ROOT / "assets" / "js" / "nova-assistant-launcher.js"
for required_file in (launcher_css, launcher_js):
    if not required_file.is_file():
        errors.append(f"Missing public NOVA IA launcher asset: {required_file.relative_to(ROOT)}")
for page_path in (ROOT / "nova-apps" / "index.html",):
    if page_path.is_file():
        page_html = page_path.read_text(encoding="utf-8")
        if "../assets/css/nova-assistant-launcher.css" not in page_html:
            errors.append(f"{page_path.relative_to(ROOT)}: missing local NOVA IA launcher stylesheet.")
        if "../assets/js/nova-assistant-launcher.js" not in page_html:
            errors.append(f"{page_path.relative_to(ROOT)}: missing local NOVA IA launcher script.")

# The public sitemap must list every published HTML route, and robots.txt must expose it.
sitemap_file = ROOT / "sitemap.xml"
robots_file = ROOT / "robots.txt"
if not sitemap_file.is_file():
    errors.append("Missing sitemap.xml.")
else:
    try:
        sitemap_root = ET.parse(sitemap_file).getroot()
        namespace = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        listed = {node.text.strip() for node in sitemap_root.findall("sm:url/sm:loc", namespace) if node.text}
        expected = set()
        for page in pages:
            rel = page.relative_to(ROOT)
            route = "" if rel.as_posix() == "index.html" else rel.parent.as_posix() + "/"
            expected.add("https://cumba35.github.io/Web-Publica-Nova/" + route)
        for missing in sorted(expected - listed):
            errors.append(f"sitemap.xml: missing public route {missing}")
    except (ET.ParseError, OSError) as exc:
        errors.append(f"Invalid sitemap.xml: {exc}")
if not robots_file.is_file():
    errors.append("Missing robots.txt.")
elif "Sitemap: https://cumba35.github.io/Web-Publica-Nova/sitemap.xml" not in robots_file.read_text(encoding="utf-8"):
    errors.append("robots.txt must advertise the public sitemap.")

# NOVA Social: guard the first usable social experience and its shared data contract.
social_page = ROOT / "nova-social" / "index.html"
social_js = ROOT / "assets" / "js" / "social-feed.js"
social_css = ROOT / "assets" / "css" / "social.css"
for required_file in (social_page, social_js, social_css):
    if not required_file.is_file():
        errors.append(f"Missing NOVA Social asset: {required_file.relative_to(ROOT)}")
if social_page.is_file():
    social_html = social_page.read_text(encoding="utf-8")
    if 'type="module" src="../assets/js/social-feed.js"' not in social_html:
        errors.append("nova-social/index.html: missing social-feed module.")
    if '../assets/css/social.css' not in social_html:
        errors.append("nova-social/index.html: missing social stylesheet.")
if social_js.is_file():
    social_js_text = social_js.read_text(encoding="utf-8")
    for token, label in (
        ("nova_social_posts", "social publications"),
        ("nova_social_follows", "following relationships"),
        ("nova_social_reactions", "post reactions"),
        ("nova_social_comments", "comments"),
        ("nova_social_bookmarks", "saved posts"),
        ("nova_social_reports", "report submission"),
        ("nova_social_blocks", "blocking"),
        ("nova_social_notifications", "in-app notifications"),
        ("loadNotifications", "notification panel"),
        ("unfollowUser", "unfollow controls"),
        ("loadOutgoingRequests", "outgoing follow requests"),
        ("rankPosts", "transparent recommendation ranking"),
        ("personalized_feed_enabled", "personalization preference"),
    ):
        if token not in social_js_text:
            errors.append(f"assets/js/social-feed.js: missing {label} integration.")

# Confirm production migration files and the global menu entry stay in sync.
migration_files = (
    "20261118210042_nova_social_foundation.sql",
    "20261118210127_nova_social_fk_indexes.sql",
    "20261118210222_nova_social_profile_block_visibility.sql",
    "20261118210440_nova_social_visibility_and_reports.sql",
    "20261118210810_nova_social_follow_block_guard.sql",
    "20261118210935_nova_social_notifications.sql",
    "20261118210944_nova_social_notification_function_permissions.sql",
    "20261118210956_nova_social_comment_policy_fix.sql",
    "20261118211146_nova_social_notification_fk_indexes.sql",
    "20261118211551_nova_social_follow_status_column_guard.sql",
)
for filename in migration_files:
    if not (ROOT / "supabase" / "migrations" / filename).is_file():
        errors.append(f"Missing production social migration: {filename}")
account_controller = ROOT / "assets" / "js" / "account.js"
if account_controller.is_file() and '["Nova Social","/Web-Publica-Nova/nova-social/"]' not in account_controller.read_text(encoding="utf-8"):
    errors.append("assets/js/account.js: Nova Social is missing from the global page menu.")


# All NOVA web surfaces must share one persistent Supabase Auth client.
auth_client_file = ROOT / "assets" / "js" / "supabase-client.js"
account_script = ROOT / "assets" / "js" / "account.js"
admin_core_file = ROOT / "nova-ia" / "admin-core.js"
if auth_client_file.is_file():
    auth_client_source = auth_client_file.read_text(encoding="utf-8")
    if "persistSession: true" not in auth_client_source or "autoRefreshToken: true" not in auth_client_source or "detectSessionInUrl: true" not in auth_client_source:
        errors.append("assets/js/supabase-client.js: persistent sessions, automatic refresh and OAuth callback detection must remain enabled.")
if admin_core_file.is_file():
    admin_core_source = admin_core_file.read_text(encoding="utf-8")
    if '../assets/js/supabase-client.js' not in admin_core_source or 'createClient(' in admin_core_source:
        errors.append("nova-ia/admin-core.js: must reuse the shared Supabase browser client, not create a second auth client.")
if account_script.is_file():
    account_source = account_script.read_text(encoding="utf-8")
    if 'exchangeCodeForSession(' in account_source:
        errors.append("assets/js/account.js: OAuth PKCE code must be handled once by the shared Supabase client.")

# NOVA Nexus owns the single private administration entry point.
admin_page = ROOT / "nova-nexus" / "admin-center.htm"
admin_script = ROOT / "nova-nexus" / "admin-center.js"
for required_file in (admin_page, admin_script):
    if not required_file.is_file():
        errors.append(f"Missing NOVA Nexus administration asset: {required_file.relative_to(ROOT)}")
if admin_page.is_file():
    admin_html = admin_page.read_text(encoding="utf-8")
    if 'name="robots" content="noindex,nofollow,noarchive"' not in admin_html:
        errors.append("nova-nexus/admin-center.htm: private administration page must remain noindex.")
    if './admin-center.js' not in admin_html or '../assets/js/site-navigation.js' not in admin_html:
        errors.append("nova-nexus/admin-center.htm: missing administration script or shared navigation.")
nexus_page = ROOT / "nova-nexus" / "index.html"
if nexus_page.is_file() and './admin-center.htm' not in nexus_page.read_text(encoding="utf-8"):
    errors.append("nova-nexus/index.html: missing central administration entry point.")
private_bot_page = ROOT / "nova-ia" / "admin-bots.htm"
private_bot_core = ROOT / "nova-ia" / "admin-core.js"
private_bot_js = ROOT / "nova-ia" / "js" / "nova" / "admin-bots.js"
private_bot_css = ROOT / "nova-ia" / "css" / "admin.css"
for required_file in (private_bot_page, private_bot_core, private_bot_js, private_bot_css):
    if not required_file.is_file():
        errors.append(f"Missing private bot management asset: {required_file.relative_to(ROOT)}")
if private_bot_page.is_file():
    private_html = private_bot_page.read_text(encoding="utf-8")
    if 'name="robots" content="noindex,nofollow,noarchive"' not in private_html:
        errors.append("nova-ia/admin-bots.htm: private bot panel must remain noindex.")
    if './js/nova/admin-bots.js' not in private_html or './css/admin.css' not in private_html:
        errors.append("nova-ia/admin-bots.htm: missing bot panel script or stylesheet.")
    if '../assets/js/site-navigation.js' not in private_html:
        errors.append("nova-ia/admin-bots.htm: missing shared NOVA navigation/account loader.")
if sitemap_file.is_file() and ("nova-ia/admin-bots.htm" in sitemap_file.read_text(encoding="utf-8") or "nova-nexus/admin-center.htm" in sitemap_file.read_text(encoding="utf-8")):
    errors.append("sitemap.xml: private administration routes must not be indexed.")

# NOVA IA is a chat-only surface; all administration entry points belong to Nova Nexus.
chat_script = ROOT / "nova-ia" / "chat.js"
if not chat_script.is_file():
    errors.append("Missing nova-ia/chat.js.")
public_ia_page = ROOT / "nova-ia" / "index.html"
if public_ia_page.is_file():
    ia_html = public_ia_page.read_text(encoding="utf-8")
    if './chat.js' not in ia_html or 'id="chatForm"' not in ia_html:
        errors.append("nova-ia/index.html: missing the NOVA IA chat interface.")
    if "admin-bots.htm" in ia_html or "admin-center" in ia_html:
        errors.append("nova-ia/index.html: administrative links must be removed from the chat-only page.")
    if 'assets/css/nova-assistant-launcher.css' not in ia_html or 'assets/js/nova-assistant-launcher.js' not in ia_html:
        errors.append("nova-ia/index.html: missing the global NOVA IA launcher resources.")
if chat_script.is_file():
    chat_js = chat_script.read_text(encoding="utf-8")
    for token in ('/functions/v1/nova-ia', 'Authorization', 'NOVA_SUPABASE_KEY', 'mode: "chat"'):
        if token not in chat_js:
            errors.append(f"nova-ia/chat.js: missing authenticated Edge Function integration token {token!r}.")
launcher_script = ROOT / "assets/js/nova-assistant-launcher.js"
if launcher_script.is_file():
    launcher_js = launcher_script.read_text(encoding="utf-8")
    if '/Web-Publica-Nova/nova-ia/?embedded=1' not in launcher_js:
        errors.append("Global NOVA IA launcher does not open the embedded central chat route.")
for page in pages:
    if page.resolve() == public_ia_page.resolve():
        continue
    parser = PageParser()
    parser.feed(page.read_text(encoding="utf-8"))
    if not any(src.lstrip("./").endswith("assets/js/nova-assistant-launcher.js") for src in parser.scripts):
        errors.append(f"{page.relative_to(ROOT)}: missing global NOVA IA chat launcher.")


# Validate the global NOVA IA chat launcher and authenticated Edge Function client.
if public_ia_page.is_file():
    ia_html = public_ia_page.read_text(encoding="utf-8")
    if 'assets/css/nova-assistant-launcher.css' not in ia_html or 'assets/js/nova-assistant-launcher.js' not in ia_html:
        errors.append("nova-ia/index.html: missing the global NOVA IA launcher resources.")
if chat_script.is_file():
    chat_js = chat_script.read_text(encoding="utf-8")
    for token in ('/functions/v1/nova-ia', 'Authorization', 'NOVA_SUPABASE_KEY', 'mode: "chat"'):
        if token not in chat_js:
            errors.append(f"nova-ia/chat.js: missing authenticated Edge Function integration token {token!r}.")
launcher_script = ROOT / "assets/js/nova-assistant-launcher.js"
if launcher_script.is_file():
    launcher_js = launcher_script.read_text(encoding="utf-8")
    if '/Web-Publica-Nova/nova-ia/?embedded=1' not in launcher_js:
        errors.append("Global NOVA IA launcher does not open the embedded central chat route.")
for page in pages:
    if page.resolve() == public_ia_page.resolve():
        continue
    parser = PageParser()
    parser.feed(page.read_text(encoding="utf-8"))
    if not any(src.lstrip("./").endswith("assets/js/nova-assistant-launcher.js") for src in parser.scripts):
        errors.append(f"{page.relative_to(ROOT)}: missing global NOVA IA chat launcher.")

# Ensure Nova Nexus' searchable project catalogue includes the game page.
nexus_catalog = ROOT / "nova-nexus" / "proyectos-oficiales.json"
if not nexus_catalog.is_file():
    errors.append("Missing Nova Nexus official project catalogue.")
else:
    try:
        catalog_data = json.loads(nexus_catalog.read_text(encoding="utf-8"))
        catalog_projects = catalog_data.get("projects", [])
        if not any(project.get("id") == "reinos-de-ceniza" for project in catalog_projects):
            errors.append("Nova Nexus project catalogue is missing Reinos de Ceniza.")
        if catalog_data.get("count") != len(catalog_projects):
            errors.append("Nova Nexus project catalogue count does not match its project list.")
    except (json.JSONDecodeError, OSError) as error:
        errors.append(f"Nova Nexus project catalogue is invalid: {error}")


# Nova Apps official storefront manifest and client assets.
storefront_page = ROOT / "nova-apps" / "index.html"
storefront_catalog = ROOT / "nova-apps" / "catalogo.json"
storefront_script = ROOT / "nova-apps" / "catalogo.js"
storefront_styles = ROOT / "nova-apps" / "catalogo.css"
storefront_updates = ROOT / "nova-apps" / "actualizaciones.json"
for required_file in (storefront_page, storefront_catalog, storefront_script, storefront_styles, storefront_updates):
    if not required_file.is_file(): errors.append(f"Missing Nova Apps storefront asset: {required_file.relative_to(ROOT)}")
if storefront_catalog.is_file():
    try:
        data=json.loads(storefront_catalog.read_text(encoding="utf-8")); entries=data.get("items",[]); ids=[x.get("id") for x in entries]
        if len(ids)!=len(set(ids)): errors.append("nova-apps/catalogo.json: duplicate IDs.")
        if data.get("count")!=len(entries): errors.append("nova-apps/catalogo.json: incorrect count.")
        if not any(x.get("id")=="reinos-de-ceniza" and x.get("href")=="./juegos/reinos-de-ceniza/" for x in entries): errors.append("Nova Apps catalog does not nest Reinos de Ceniza.")
        if any(x.get("downloadUrl") for x in entries): errors.append("Catalog has unverified download URLs.")
    except (json.JSONDecodeError,OSError) as error: errors.append(f"Nova Apps catalog invalid: {error}")

# Reinos de Ceniza: public game page, daily server codes and release feed.
reinos_page = ROOT / "nova-apps" / "juegos" / "reinos-de-ceniza" / "index.html"
reinos_script = ROOT / "assets" / "js" / "reinos-de-ceniza.js"
reinos_styles = ROOT / "assets" / "css" / "reinos-de-ceniza.css"
reinos_updates = ROOT / "nova-apps" / "juegos" / "reinos-de-ceniza" / "updates.json"
for required_file in (reinos_page, reinos_script, reinos_styles, reinos_updates):
    if not required_file.is_file():
        errors.append(f"Missing Reinos de Ceniza public asset: {required_file.relative_to(ROOT)}")
if reinos_page.is_file():
    reinos_html = reinos_page.read_text(encoding="utf-8")
    for token, label in (
        ("id=\"codigos-diarios\"", "daily code section"),
        ("id=\"daily-code-expiry\"", "daily code expiry"),
        ("id=\"actualizaciones\"", "game update feed"),
        ("../../../assets/js/reinos-de-ceniza.js", "daily code and update loader"),
        ("../../../assets/css/reinos-de-ceniza.css", "game page stylesheet"),
    ):
        if token not in reinos_html:
            errors.append(f"nova-apps/juegos/reinos-de-ceniza/index.html: missing {label}.")
if reinos_script.is_file():
    reinos_js = reinos_script.read_text(encoding="utf-8")
    for token, label in (
        ("/functions/v1/reinos-daily-codes", "server daily code endpoint"),
        ("updates.json", "release update feed"),
        ("navigator.clipboard.writeText", "copy-code action"),
    ):
        if token not in reinos_js:
            errors.append(f"assets/js/reinos-de-ceniza.js: missing {label}.")

if errors:
    print("NOVA public site validation FAILED")
    for error in errors:
        print(" - " + error)
    sys.exit(1)
print(f"NOVA public site validation passed: {len(pages)} HTML page(s), all local links/assets and basic accessibility checks OK.")



# NOVA Engine: public browser-first project page and ecosystem navigation.
engine_page = ROOT / "nova-engine" / "index.html"
engine_icon = ROOT / "assets" / "icons" / "nova-engine.svg"
for required_file in (engine_page, engine_icon):
    if not required_file.is_file():
        errors.append(f"Missing NOVA Engine public asset: {required_file.relative_to(ROOT)}")
if engine_page.is_file():
    engine_html = engine_page.read_text(encoding="utf-8")
    for token, label in (
        ("WebAssembly", "WebAssembly browser runtime direction"),
        ("WebGPU", "WebGPU rendering target"),
        ("WebGL2", "WebGL2 fallback"),
        ("Android", "Android compatibility target"),
        ("PC", "PC compatibility target"),
        ("../assets/js/site-navigation.js", "shared NOVA navigation/account loader"),
        ("../assets/js/nova-assistant-launcher.js", "global NOVA IA launcher"),
    ):
        if token not in engine_html:
            errors.append(f"nova-engine/index.html: missing {label}.")
if account_controller.is_file() and '["NOVA Engine","/Web-Publica-Nova/nova-engine/"]' not in account_controller.read_text(encoding="utf-8"):
    errors.append("assets/js/account.js: NOVA Engine is missing from the global page menu.")
