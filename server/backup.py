import os
import sqlite3
from datetime import datetime
os.umask(0o077)
folder = '/var/lib/kaviro/backups'
os.makedirs(folder, exist_ok=True)
path = os.path.join(folder, 'auth-' + datetime.utcnow().strftime('%Y%m%d') + '.sql')
db = sqlite3.connect('/var/lib/kaviro/auth.sqlite')
try:
    db.execute('BEGIN')
    with open(path + '.tmp', 'w') as target:
        for line in db.iterdump():
            target.write(line + '\n')
    os.replace(path + '.tmp', path)
finally:
    db.close()
