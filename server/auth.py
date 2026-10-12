"""Same-origin account service. Run behind nginx, never expose this port."""
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import contextmanager
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn

DB = os.environ.get('AUTH_DB', '/var/lib/kaviro/auth.sqlite')
ORIGIN = 'https://kavirotrading.com'
TTL = 60 * 60 * 24 * 14


@contextmanager
def connect():
    db = sqlite3.connect(DB, timeout=15)
    db.row_factory = sqlite3.Row
    try:
        with db:
            yield db
    finally:
        db.close()


def init_db():
    os.makedirs(os.path.dirname(os.path.abspath(DB)), exist_ok=True)
    with connect() as db:
        db.executescript('''
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, first_name TEXT NOT NULL,
          last_name TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL,
          created INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions (
          hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS attempts (
          key TEXT PRIMARY KEY, count INTEGER NOT NULL, started INTEGER NOT NULL);
        ''')


def digest(password, salt):
    return hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), 600000).hex()


def public_user(row):
    return {'id': row['id'], 'email': row['email'], 'firstName': row['first_name'], 'lastName': row['last_name']}


class Server(ThreadingMixIn, HTTPServer):
    daemon_threads = True


class Handler(BaseHTTPRequestHandler):
    server_version = 'Kaviro'

    def log_message(self, format, *args):
        # Never log passwords, bodies, cookies, or email addresses.
        pass

    def reply(self, status, body, cookie=None):
        encoded = json.dumps(body).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(encoded)))
        if cookie:
            self.send_header('Set-Cookie', cookie)
        self.end_headers()
        self.wfile.write(encoded)

    def session_hash(self):
        try:
            cookies = SimpleCookie(self.headers.get('Cookie', ''))
            token = cookies['kaviro_session'].value
        except (KeyError, ValueError):
            token = ''
        return hashlib.sha256(token.encode()).hexdigest()

    def do_GET(self):
        if self.path != '/api/auth/me':
            return self.reply(404, {'message': 'Not found'})
        with connect() as db:
            row = db.execute('SELECT users.* FROM users JOIN sessions ON users.id=sessions.user_id WHERE sessions.hash=? AND sessions.expires>?', (self.session_hash(), int(time.time()))).fetchone()
        if row is None:
            return self.reply(401, {'message': 'Please sign in'})
        self.reply(200, public_user(row))

    def do_POST(self):
        if self.headers.get('Origin') != ORIGIN:
            return self.reply(403, {'message': 'Invalid request origin'})
        if self.headers.get('Content-Type', '').split(';')[0] != 'application/json':
            return self.reply(415, {'message': 'JSON required'})
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if length < 1 or length > 8192:
                raise ValueError()
            data = json.loads(self.rfile.read(length))
            if not isinstance(data, dict):
                raise ValueError()
        except (ValueError, UnicodeDecodeError):
            return self.reply(400, {'message': 'Invalid request'})
        if self.path == '/api/auth/logout':
            with connect() as db:
                db.execute('DELETE FROM sessions WHERE hash=?', (self.session_hash(),))
            return self.reply(200, {'success': True}, 'kaviro_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax')
        if self.path not in ('/api/auth/register', '/api/auth/login'):
            return self.reply(404, {'message': 'Not found'})
        email = data.get('email', '')
        password = data.get('password', '')
        if not isinstance(email, str) or not isinstance(password, str):
            return self.reply(400, {'message': 'Invalid email or password'})
        email = email.strip().lower()
        if len(email) > 254 or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email) or not 1 <= len(password) <= 256:
            return self.reply(400, {'message': 'Enter a valid email and password'})
        now = int(time.time())
        key = hashlib.sha256((self.path + email).encode()).hexdigest()
        with connect() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('DELETE FROM attempts WHERE started < ?', (now - 900,))
            db.execute('DELETE FROM sessions WHERE expires < ?', (now,))
            attempt = db.execute('SELECT count FROM attempts WHERE key=?', (key,)).fetchone()
            if attempt and attempt['count'] >= 15:
                return self.reply(429, {'message': 'Too many attempts. Try again in 15 minutes.'})
            db.execute('INSERT OR IGNORE INTO attempts VALUES (?,0,?)', (key, now))
            db.execute('UPDATE attempts SET count=count+1 WHERE key=?', (key,))
        if self.path == '/api/auth/register':
            first, last = data.get('firstName', ''), data.get('lastName', '')
            if len(password) < 12 or not all(isinstance(value, str) and 1 <= len(value.strip()) <= 100 for value in (first, last)):
                return self.reply(400, {'message': 'Enter your name and a password of at least 12 characters'})
            salt = secrets.token_hex(16)
            hashed = digest(password, salt)
            try:
                with connect() as db:
                    db.execute('INSERT INTO users VALUES (?,?,?,?,?,?,?)', (secrets.token_hex(16), email, first.strip(), last.strip(), salt, hashed, now))
            except sqlite3.IntegrityError:
                return self.reply(409, {'message': 'An account with this email already exists. Please sign in.'})
        with connect() as db:
            user = db.execute('SELECT * FROM users WHERE email=?', (email,)).fetchone()
        expected = digest(password, user['salt'] if user else '0' * 32)
        if user is None or not hmac.compare_digest(expected, user['password_hash']):
            return self.reply(401, {'message': 'Email or password is incorrect'})
        token = secrets.token_urlsafe(32)
        with connect() as db:
            db.execute('INSERT INTO sessions VALUES (?,?,?)', (hashlib.sha256(token.encode()).hexdigest(), user['id'], now + TTL))
            db.execute('DELETE FROM attempts WHERE key=?', (key,))
        self.reply(201 if self.path.endswith('register') else 200, {'user': public_user(user), 'token': 'cookie-session'}, 'kaviro_session=' + token + '; Path=/; Max-Age=' + str(TTL) + '; HttpOnly; Secure; SameSite=Lax')


if __name__ == '__main__':
    os.umask(0o077)
    init_db()
    Server(('127.0.0.1', int(os.environ.get('PORT', '8091'))), Handler).serve_forever()
