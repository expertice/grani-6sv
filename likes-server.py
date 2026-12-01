import argparse
import json
import os
import re
import sqlite3
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parent
PORTRAIT = "teacher-profile.png"
PUBLIC_FILES = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/likes.js": ("likes.js", "text/javascript; charset=utf-8"),
    "/experience.js": ("experience.js", "text/javascript; charset=utf-8"),
    "/likes-count.json": ("likes-count.json", "application/json; charset=utf-8"),
    "/teacher-profile.jpg": ("teacher-profile.jpg", "image/jpeg"),
    "/" + PORTRAIT: (PORTRAIT, "image/png"),
    "/demo.mp4": ("demo.mp4", "video/mp4"),
}
VOTER = re.compile(r"[0-9a-f]{32}")


class VoteStore:
    def __init__(self, path):
        self.path = path
        with closing(sqlite3.connect(path)) as connection, connection:
            connection.execute("CREATE TABLE IF NOT EXISTS likes (voter TEXT PRIMARY KEY NOT NULL)")

    def read(self, voter, vote=False):
        with closing(sqlite3.connect(self.path, timeout=5)) as connection, connection:
            if vote:
                connection.execute("INSERT OR IGNORE INTO likes (voter) VALUES (?)", (voter,))
            total, liked = connection.execute(
                "SELECT COUNT(*), EXISTS(SELECT 1 FROM likes WHERE voter = ?) FROM likes", (voter,)
            ).fetchone()
            return {"total": total, "liked": bool(liked)}


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, body=b"", content_type="application/json; charset=utf-8", origin=None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        if origin:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Headers", "X-Voter-Id")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def respond_json(self, status, value, origin=None):
        self.reply(status, json.dumps(value).encode("utf-8"), origin=origin)

    def allowed_origin(self, origin):
        if not origin or origin == self.server.allowed_origin:
            return True
        parsed = urlsplit(origin)
        return parsed.scheme in {"http", "https"} and parsed.netloc == self.headers.get("Host")

    def likes_action(self):
        if urlsplit(self.path).path != "/api/likes":
            self.respond_json(404, {"error": "not found"})
            return
        origin = self.headers.get("Origin")
        if not self.allowed_origin(origin):
            self.respond_json(403, {"error": "origin forbidden"})
            return
        if self.command == "OPTIONS":
            self.reply(204, origin=origin)
            return
        voter = self.headers.get("X-Voter-Id", "")
        if not VOTER.fullmatch(voter):
            self.respond_json(400, {"error": "invalid voter"}, origin)
            return
        try:
            tally = self.server.votes.read(voter, vote=self.command == "POST")
        except sqlite3.Error:
            self.respond_json(503, {"error": "temporarily unavailable"}, origin)
            return
        self.respond_json(200, tally, origin)

    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        if path == "/api/likes":
            self.likes_action()
            return
        asset = PUBLIC_FILES.get(path)
        if asset:
            filename, content_type = asset
            try:
                body = (ROOT / filename).read_bytes()
            except FileNotFoundError:
                pass
            else:
                self.reply(200, body, content_type)
                return
        self.respond_json(404, {"error": "not found"})

    do_HEAD = do_GET
    do_POST = likes_action
    do_OPTIONS = likes_action


def main():
    parser = argparse.ArgumentParser(description="Грани 6сВ")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8786)
    parser.add_argument("--db", type=Path, default=Path(os.environ.get("LIKES_DB", "likes.sqlite3")))
    args = parser.parse_args()
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        server.votes = VoteStore(args.db)
        server.allowed_origin = os.environ.get("LIKES_ORIGIN", "").strip()
        print(f"Грани 6сВ — http://{args.host}:{args.port}/", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
