import importlib.util
import json
import os
import tempfile
import threading
import unittest
from urllib.request import Request, urlopen
from urllib.error import HTTPError


class AuthTests(unittest.TestCase):
    def test_persistent_accounts_and_revocable_sessions(self):
        with tempfile.TemporaryDirectory() as folder:
            os.environ['AUTH_DB'] = os.path.join(folder, 'auth.sqlite')
            spec = importlib.util.spec_from_file_location('auth', os.path.join(os.path.dirname(__file__), 'auth.py'))
            auth = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(auth)
            auth.init_db()
            server = auth.Server(('127.0.0.1', 0), auth.Handler)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            base = 'http://127.0.0.1:' + str(server.server_port)

            def call(path, data=None, cookie=None, origin='https://kavirotrading.com'):
                headers = {'Content-Type': 'application/json', 'Origin': origin}
                if cookie:
                    headers['Cookie'] = cookie
                request = Request(base + path, data=json.dumps(data).encode() if data is not None else None, headers=headers)
                try:
                    response = urlopen(request)
                except HTTPError as error:
                    response = error
                return response.status, json.loads(response.read()), response.headers.get('Set-Cookie')

            try:
                account = {'email': 'test@example.com', 'password': 'correct-password-123', 'firstName': 'Test', 'lastName': 'Account'}
                self.assertEqual(call('/api/auth/register', account, origin='https://evil.example')[0], 403)
                self.assertEqual(call('/api/auth/register', dict(account, password='short'))[0], 400)
                status, user, cookie = call('/api/auth/register', account)
                self.assertEqual(status, 201)
                self.assertIn('HttpOnly', cookie)
                self.assertIn('Secure', cookie)
                self.assertNotIn('password', str(user))
                self.assertEqual(call('/api/auth/me', cookie=cookie)[1]['email'], account['email'])
                self.assertEqual(call('/api/auth/register', account)[0], 409)
                self.assertEqual(call('/api/auth/login', dict(account, password='incorrect-password'))[0], 401)
                self.assertEqual(call('/api/auth/logout', {}, cookie)[0], 200)
                self.assertEqual(call('/api/auth/me', cookie=cookie)[0], 401)
                auth.init_db()
                self.assertEqual(call('/api/auth/login', account)[0], 200)
                with open(os.environ['AUTH_DB'], 'rb') as file:
                    self.assertNotIn(account['password'].encode(), file.read())
            finally:
                server.shutdown()
                server.server_close()


if __name__ == '__main__':
    unittest.main()
