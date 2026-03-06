import os
import re
import csv
import json
import sqlite3
import secrets
import socket
import webbrowser
from datetime import datetime, date, timedelta
from pathlib import Path
from flask import Flask, render_template, request, jsonify, send_from_directory, session, redirect, url_for, make_response

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "data.db"
UPLOAD_DIR = BASE_DIR / "static" / "uploads"
UPLOAD_PHOTOS_DIR = UPLOAD_DIR / "photos"
UPLOAD_WISHES_DIR = UPLOAD_DIR / "wishes"

for d in (UPLOAD_DIR, UPLOAD_PHOTOS_DIR, UPLOAD_WISHES_DIR):
    d.mkdir(parents=True, exist_ok=True)

def env(name: str, default: str = "") -> str:
    return os.environ.get(name, default)

SITE = {
    "couple_names": "Никита и Вероника",
    "tagline": "Будем счастливы разделить этот день с вами",
    "event_date_iso": "2026-08-20",
    "rsvp_deadline_iso": "2026-08-10",
    "city": "Москва",
    "venue_name": "Площадка для торжества",
    "telegram_url": "https://t.me/",
    "palette": [
        {"name": "Шампань", "hex": "#F3E9DD"},
        {"name": "Пудрово‑розовый", "hex": "#EFD6D2"},
        {"name": "Нежный шалфей", "hex": "#D7E2D5"},
        {"name": "Пыльно‑голубой", "hex": "#D7E3F2"},
        {"name": "Лавандовый", "hex": "#E3D7F2"},
        {"name": "Слоновая кость", "hex": "#F7F2E8"},
    ],
    "dress_code": {
        "title": "Дресс‑код",
        "text": "Пастельные оттенки, спокойные фактуры. Если сомневаетесь — выбирайте нейтральное."
    },
    "menu": {
        "title": "Меню",
        "text": "Будет несколько вариантов блюд. Пожалуйста, укажите предпочтения в анкете ниже."
    },
    "wishes_block": {
        "title": "Пожелания",
        "text": "Самое ценное — ваше присутствие. Если хотите, добавьте тёплое пожелание."
    },
    "schedule": [
        {
            "time": "15:30",
            "title": "Сбор гостей",
            "place": "Лобби площадки",
            "address": "Москва, ул. Примерная, 1",
            "lat": 55.751244,
            "lon": 37.618423,
            "marker": "pm2rdm",
            "color": "#E88FA8",
        },
        {
            "time": "16:00",
            "title": "Церемония",
            "place": "Зал церемонии",
            "address": "Москва, ул. Примерная, 1",
            "lat": 55.751700,
            "lon": 37.619200,
            "marker": "pm2blm",
            "color": "#8FB5E8",
        },
        {
            "time": "18:00",
            "title": "Банкет",
            "place": "Банкетный зал",
            "address": "Москва, ул. Примерная, 1",
            "lat": 55.752200,
            "lon": 37.617300,
            "marker": "pm2grm",
            "color": "#98C7B4",
        },
    ],
}

def parse_date(iso: str) -> date:
    return datetime.strptime(iso, "%Y-%m-%d").date()

EVENT_DATE = parse_date(SITE["event_date_iso"])
RSVP_DEADLINE = parse_date(SITE["rsvp_deadline_iso"])

def event_started() -> bool:
    return date.today() >= EVENT_DATE

def yandex_map_src(center_lon: float, center_lat: float, zoom: int, markers: list[dict]) -> str:
    pts = "~".join([f'{m["lon"]},{m["lat"]},{m["marker"]}' for m in markers])
    return f"https://yandex.ru/map-widget/v1/?ll={center_lon}%2C{center_lat}&z={zoom}&pt={pts}"

def yandex_maps_link(center_lon: float, center_lat: float, zoom: int, marker: dict) -> str:
    return f"https://yandex.ru/maps/?ll={center_lon}%2C{center_lat}&z={zoom}&pt={marker['lon']},{marker['lat']},{marker['marker']}"

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    cur = conn.cursor()
    cur.executescript("""
    CREATE TABLE IF NOT EXISTS guests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL,
        salutation TEXT NOT NULL,
        created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rsvps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token TEXT UNIQUE NOT NULL,
        attending TEXT NOT NULL,
        diet TEXT,
        diet_other TEXT,
        alcohol TEXT,
        comment TEXT,
        no_reason TEXT,
        no_reason_other TEXT,
        updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wishes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token TEXT,
        name TEXT,
        message TEXT NOT NULL,
        sticker TEXT,
        photo_filename TEXT,
        created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS photos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token TEXT,
        filename TEXT NOT NULL,
        created_at TEXT NOT NULL
    );
    """)
    conn.commit()

    # Seed sample guests if empty
    cur.execute("SELECT COUNT(*) AS c FROM guests")
    if cur.fetchone()["c"] == 0:
        now = datetime.utcnow().isoformat()
        seeds = [
            ("katya", "Катя", "female"),
            ("ivan", "Иван", "male"),
            ("alex-mikhail", "Александра и Михаил", "plural"),
        ]
        cur.executemany(
            "INSERT INTO guests(token, display_name, salutation, created_at) VALUES(?,?,?,?)",
            [(t,n,s,now) for t,n,s in seeds]
        )
        conn.commit()
    conn.close()

def normalize_token(s: str) -> str:
    s = (s or "").strip().lower()
    s = re.sub(r"[^a-z0-9\-]+", "-", s)
    s = re.sub(r"-{2,}", "-", s).strip("-")
    return s[:60] or secrets.token_urlsafe(8).lower()

def get_guest(token: str):
    if not token:
        return None
    conn = get_db()
    cur = conn.cursor()
    cur.execute("SELECT * FROM guests WHERE token=?", (token,))
    row = cur.fetchone()
    conn.close()
    return dict(row) if row else None

def get_rsvp(token: str):
    if not token:
        return None
    conn = get_db()
    cur = conn.cursor()
    cur.execute("SELECT * FROM rsvps WHERE token=?", (token,))
    row = cur.fetchone()
    conn.close()
    return dict(row) if row else None

def list_wishes(limit=50):
    conn = get_db()
    cur = conn.cursor()
    cur.execute("SELECT * FROM wishes ORDER BY id DESC LIMIT ?", (limit,))
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows

def list_photos(limit=50):
    conn = get_db()
    cur = conn.cursor()
    cur.execute("SELECT * FROM photos ORDER BY id DESC LIMIT ?", (limit,))
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows

def upsert_rsvp(token: str, payload: dict):
    now = datetime.utcnow().isoformat()
    conn = get_db()
    cur = conn.cursor()
    cur.execute("""
        INSERT INTO rsvps(token, attending, diet, diet_other, alcohol, comment, no_reason, no_reason_other, updated_at)
        VALUES(?,?,?,?,?,?,?,?,?)
        ON CONFLICT(token) DO UPDATE SET
            attending=excluded.attending,
            diet=excluded.diet,
            diet_other=excluded.diet_other,
            alcohol=excluded.alcohol,
            comment=excluded.comment,
            no_reason=excluded.no_reason,
            no_reason_other=excluded.no_reason_other,
            updated_at=excluded.updated_at
    """, (
        token,
        payload.get("attending",""),
        payload.get("diet",""),
        payload.get("diet_other",""),
        payload.get("alcohol",""),
        payload.get("comment",""),
        payload.get("no_reason",""),
        payload.get("no_reason_other",""),
        now
    ))
    conn.commit()
    conn.close()

def add_wish(token: str|None, name: str|None, message: str, sticker: str|None, photo_filename: str|None):
    conn = get_db()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO wishes(token, name, message, sticker, photo_filename, created_at) VALUES(?,?,?,?,?,?)",
        (token, name, message, sticker, photo_filename, datetime.utcnow().isoformat())
    )
    conn.commit()
    conn.close()

def add_photo(token: str|None, filename: str):
    conn = get_db()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO photos(token, filename, created_at) VALUES(?,?,?)",
        (token, filename, datetime.utcnow().isoformat())
    )
    conn.commit()
    conn.close()

def make_ics():
    # Minimal ICS with 3 events
    def dtstamp():
        return datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")
    def dtlocal(d: date, t: str):
        hh, mm = t.split(":")
        # Use local time without timezone; safe for demo
        return f"{d.strftime('%Y%m%d')}T{hh}{mm}00"
    uid = secrets.token_hex(8)
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Wedding Invite//RU//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
    ]
    for i, ev in enumerate(SITE["schedule"], start=1):
        start = dtlocal(EVENT_DATE, ev["time"])
        # Duration guess
        end_dt = (datetime.combine(EVENT_DATE, datetime.strptime(ev["time"], "%H:%M").time()) + timedelta(minutes=60))
        end = end_dt.strftime("%Y%m%dT%H%M%S")
        lines += [
            "BEGIN:VEVENT",
            f"UID:{uid}-{i}",
            f"DTSTAMP:{dtstamp()}",
            f"DTSTART:{start}",
            f"DTEND:{end}",
            f"SUMMARY:{ev['title']}",
            f"LOCATION:{ev['address']}",
            "END:VEVENT",
        ]
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"

def find_free_port(preferred: int) -> int:
    for p in range(preferred, preferred + 25):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", p))
                return p
            except OSError:
                continue
    return preferred

app = Flask(__name__, static_folder="static", template_folder="templates")
app.config["SECRET_KEY"] = env("SECRET_KEY", secrets.token_hex(16))
app.config["ADMIN_USER"] = env("ADMIN_USER", "admin")
app.config["ADMIN_PASS"] = env("ADMIN_PASS", "admin123")

@app.before_request
def _init_once():
    # Ensure DB exists
    if not getattr(app, "_db_ready", False):
        init_db()
        app._db_ready = True

@app.get("/")
def index():
    return render_template("index.html", site=SITE)

@app.get("/offline")
def offline_redirect():
    # convenience
    return redirect(url_for("static", filename="../OFFLINE_SINGLE.html"))

@app.get("/calendar.ics")
def calendar_ics():
    ics = make_ics()
    resp = make_response(ics)
    resp.headers["Content-Type"] = "text/calendar; charset=utf-8"
    resp.headers["Content-Disposition"] = 'attachment; filename="wedding.ics"'
    return resp

@app.get("/api/bootstrap")
def api_bootstrap():
    token = request.args.get("t","").strip()
    guest = get_guest(token)
    rsvp = get_rsvp(token)
    wishes = list_wishes()
    photos = list_photos()
    markers = [{"lat": e["lat"], "lon": e["lon"], "marker": e["marker"]} for e in SITE["schedule"]]
    center = SITE["schedule"][0]
    map_src = yandex_map_src(center["lon"], center["lat"], 15, markers)
    map_link = yandex_maps_link(center["lon"], center["lat"], 15, markers[0])
    return jsonify({
        "site": SITE,
        "guest": guest,
        "token": token if guest else "",
        "rsvp": rsvp,
        "wishes": wishes,
        "photos": photos,
        "event_started": event_started(),
        "map": {"src": map_src, "link": map_link, "markers": markers},
        "admin_enabled": True
    })

@app.post("/api/rsvp")
def api_rsvp():
    data = request.get_json(force=True, silent=True) or {}
    token = (data.get("token") or "").strip()
    guest = get_guest(token)
    if not guest:
        return jsonify({"ok": False, "error": "TOKEN_REQUIRED"}), 400
    attending = (data.get("attending") or "").strip()
    if attending not in ("yes","plus1","no"):
        return jsonify({"ok": False, "error": "ATTENDING_REQUIRED"}), 400
    payload = {
        "attending": attending,
        "diet": (data.get("diet") or "").strip(),
        "diet_other": (data.get("diet_other") or "").strip(),
        "alcohol": (data.get("alcohol") or "").strip(),
        "comment": (data.get("comment") or "").strip(),
        "no_reason": (data.get("no_reason") or "").strip(),
        "no_reason_other": (data.get("no_reason_other") or "").strip(),
    }
    if attending == "no" and payload["no_reason"] == "other" and not payload["no_reason_other"]:
        return jsonify({"ok": False, "error": "NO_REASON_OTHER_REQUIRED"}), 400
    upsert_rsvp(token, payload)
    return jsonify({"ok": True})

def _secure_filename(name: str) -> str:
    name = name.strip().replace(" ", "_")
    name = re.sub(r"[^a-zA-Z0-9_\-\.]+", "", name)
    if not name:
        name = secrets.token_hex(8) + ".jpg"
    return name

@app.post("/api/wish")
def api_wish():
    token = (request.form.get("token") or "").strip() or None
    name = (request.form.get("name") or "").strip() or None
    message = (request.form.get("message") or "").strip()
    sticker = (request.form.get("sticker") or "").strip() or None
    if not message:
        return jsonify({"ok": False, "error": "MESSAGE_REQUIRED"}), 400

    photo_filename = None
    if "photo" in request.files:
        f = request.files["photo"]
        if f and f.filename:
            fname = _secure_filename(f.filename)
            # prefix to avoid collisions
            fname = f"wish_{secrets.token_hex(6)}_{fname}"
            f.save(UPLOAD_WISHES_DIR / fname)
            photo_filename = fname

    add_wish(token, name, message, sticker, photo_filename)
    return jsonify({"ok": True})

@app.get("/uploads/wishes/<path:filename>")
def serve_wish_upload(filename):
    return send_from_directory(UPLOAD_WISHES_DIR, filename)

@app.get("/uploads/photos/<path:filename>")
def serve_photo_upload(filename):
    return send_from_directory(UPLOAD_PHOTOS_DIR, filename)

@app.post("/api/photo")
def api_photo():
    if not event_started():
        return jsonify({"ok": False, "error": "NOT_OPEN_YET"}), 403
    token = (request.form.get("token") or "").strip() or None
    if "photo" not in request.files:
        return jsonify({"ok": False, "error": "FILE_REQUIRED"}), 400
    f = request.files["photo"]
    if not f or not f.filename:
        return jsonify({"ok": False, "error": "FILE_REQUIRED"}), 400
    fname = _secure_filename(f.filename)
    fname = f"photo_{secrets.token_hex(6)}_{fname}"
    f.save(UPLOAD_PHOTOS_DIR / fname)
    add_photo(token, fname)
    return jsonify({"ok": True})

@app.get("/api/wishes")
def api_wishes():
    return jsonify({"ok": True, "wishes": list_wishes()})

@app.get("/api/photos")
def api_photos():
    return jsonify({"ok": True, "photos": list_photos(), "event_started": event_started()})

# ----------------- Admin -----------------

def admin_required(fn):
    def wrapper(*args, **kwargs):
        if not session.get("admin"):
            return redirect(url_for("admin_login"))
        return fn(*args, **kwargs)
    wrapper.__name__ = fn.__name__
    return wrapper

@app.get("/admin/login")
def admin_login():
    return render_template("admin_login.html", site=SITE)

@app.post("/admin/login")
def admin_login_post():
    u = (request.form.get("username") or "").strip()
    p = (request.form.get("password") or "").strip()
    if u == app.config["ADMIN_USER"] and p == app.config["ADMIN_PASS"]:
        session["admin"] = True
        return redirect(url_for("admin_home"))
    return render_template("admin_login.html", site=SITE, error="Неверный логин или пароль.")

@app.get("/admin/logout")
@admin_required
def admin_logout():
    session.clear()
    return redirect(url_for("admin_login"))

@app.get("/admin")
@admin_required
def admin_home():
    conn = get_db()
    cur = conn.cursor()
    cur.execute("SELECT * FROM guests ORDER BY id DESC")
    guests = [dict(r) for r in cur.fetchall()]
    cur.execute("SELECT r.*, g.display_name AS guest_name, g.salutation AS guest_salutation FROM rsvps r LEFT JOIN guests g ON g.token=r.token ORDER BY r.updated_at DESC")
    rsvps = [dict(r) for r in cur.fetchall()]
    cur.execute("SELECT * FROM wishes ORDER BY id DESC LIMIT 200")
    wishes = [dict(r) for r in cur.fetchall()]
    conn.close()
    return render_template("admin.html", site=SITE, guests=guests, rsvps=rsvps, wishes=wishes)

@app.post("/admin/guest/add")
@admin_required
def admin_add_guest():
    name = (request.form.get("display_name") or "").strip()
    salutation = (request.form.get("salutation") or "plural").strip()
    if not name:
        return redirect(url_for("admin_home"))
    token = normalize_token(request.form.get("token") or name)
    now = datetime.utcnow().isoformat()
    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute("INSERT INTO guests(token, display_name, salutation, created_at) VALUES(?,?,?,?)",
                    (token, name, salutation, now))
        conn.commit()
    except sqlite3.IntegrityError:
        pass
    finally:
        conn.close()
    return redirect(url_for("admin_home"))

@app.get("/admin/export/rsvps.csv")
@admin_required
def admin_export_rsvps():
    conn = get_db()
    cur = conn.cursor()
    cur.execute("SELECT g.display_name, g.salutation, r.attending, r.diet, r.diet_other, r.alcohol, r.comment, r.no_reason, r.no_reason_other, r.updated_at FROM rsvps r LEFT JOIN guests g ON g.token=r.token ORDER BY r.updated_at DESC")
    rows = cur.fetchall()
    conn.close()
    si = []
    header = ["Гость","Обращение","Присутствие","Питание","Питание (другое)","Алкоголь","Комментарий","Причина (нет)","Причина (другое)","Обновлено"]
    si.append(",".join(header))
    for r in rows:
        si.append(",".join([str(r[k] or "").replace("\n"," ").replace(",",";") for k in r.keys()]))
    out = "\n".join(si)
    resp = make_response(out)
    resp.headers["Content-Type"] = "text/csv; charset=utf-8"
    resp.headers["Content-Disposition"] = 'attachment; filename="rsvps.csv"'
    return resp

@app.get("/admin/export/wishes.csv")
@admin_required
def admin_export_wishes():
    conn = get_db()
    cur = conn.cursor()
    cur.execute("SELECT name, message, sticker, photo_filename, created_at FROM wishes ORDER BY id DESC")
    rows = cur.fetchall()
    conn.close()
    si = []
    header = ["Имя","Пожелание","Стикер","Фото","Создано"]
    si.append(",".join(header))
    for r in rows:
        si.append(",".join([str(r[k] or "").replace("\n"," ").replace(",",";") for k in r.keys()]))
    out = "\n".join(si)
    resp = make_response(out)
    resp.headers["Content-Type"] = "text/csv; charset=utf-8"
    resp.headers["Content-Disposition"] = 'attachment; filename="wishes.csv"'
    return resp

def main():
    preferred = int(env("PORT", "5000") or "5000")
    port = find_free_port(preferred)
    host = env("HOST", "127.0.0.1")
    print(f"[wedding] starting on http://{host}:{port}  (event date {SITE['event_date_iso']})")
    try:
        webbrowser.open(f"http://{host}:{port}/")
    except Exception:
        pass
    app.run(host=host, port=port, debug=False)

if __name__ == "__main__":
    main()
