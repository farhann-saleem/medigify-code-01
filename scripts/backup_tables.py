#!/usr/bin/env python3
"""Download a JSON copy of the main tables and the auth users list.

  python3 scripts/backup_tables.py --env frontend/.env.prod.backup

Writes backups/<project ref>-<timestamp>/<table>.json (backups/ is gitignored).
Read-only: it changes nothing in the database. Standard library only.
"""

import argparse
import json
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TABLES = ['profiles', 'purchases', 'question_attempts', 'flashcards', 'test_results', 'notifications', 'notification_seen', 'questions']
PAGE = 1000


def read_env(path: Path) -> dict:
    env = {}
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith('#') and '=' in line:
            k, _, v = line.partition('=')
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def get(url: str, key: str, extra: dict | None = None):
    req = urllib.request.Request(url, headers={'apikey': key, 'Authorization': f'Bearer {key}', **(extra or {})})
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--env', type=Path, required=True)
    args = ap.parse_args()
    env = read_env(args.env)
    url, key = env['NEXT_PUBLIC_SUPABASE_URL'], env['SUPABASE_SERVICE_ROLE_KEY']
    ref = re.sub(r'^https://([^.]+).*$', r'\1', url)
    out = ROOT / 'backups' / f'{ref}-{time.strftime("%Y%m%d-%H%M")}'
    out.mkdir(parents=True, exist_ok=True)
    print(f'Backing up {url} to {out}')

    for table in TABLES:
        rows, start = [], 0
        while True:
            batch = get(f'{url}/rest/v1/{table}?select=*', key, {'Range': f'{start}-{start + PAGE - 1}'})
            rows += batch
            if len(batch) < PAGE:
                break
            start += PAGE
        (out / f'{table}.json').write_text(json.dumps(rows, ensure_ascii=False))
        print(f'  {table}: {len(rows)}')

    users, page = [], 1
    while True:
        batch = get(f'{url}/auth/v1/admin/users?page={page}&per_page={PAGE}', key)['users']
        users += batch
        if len(batch) < PAGE:
            break
        page += 1
    (out / 'auth_users.json').write_text(json.dumps(users, ensure_ascii=False))
    print(f'  auth users: {len(users)}')

    owners = [p for p in json.loads((out / 'profiles.json').read_text()) if p.get('purchased_modules')]
    print(f'Module owners right now: {len(owners)}')


if __name__ == '__main__':
    main()
