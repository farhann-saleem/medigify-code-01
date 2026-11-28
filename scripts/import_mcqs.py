#!/usr/bin/env python3
"""Parse the tagged MCQ .docx files and load them into Supabase.

Source layout (kept out of git):
  updated-database/Organized/{Year}/{Block}/{Module}/{Subject}/{Subject} - {Topic}.docx
  updated-database/Organized/_index.csv              one row per MCQ (source file, Q#)
  updated-database/Medigify_1st_Year_Course_Breakdown.csv   the taxonomy

Usage:
  python3 scripts/import_mcqs.py                      parse + check, write updated-database/mcqs.json
  python3 scripts/import_mcqs.py --env frontend/.env.local   ...and upsert into that Supabase project

Each MCQ gets a permanent number (qno) and id q00001, q00002, ... in taxonomy
order (module, subject, topic, number in file). Re-running upserts by id, so
the same files always produce the same ids. Standard library only.
"""

import argparse
import csv
import json
import re
import sys
import urllib.request
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'updated-database'
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'

TAG_FIELDS = {
    'Main Subject': 'subject',
    'Alternate Subject': 'alternate_subject',
    'Topic': 'topic',
    'Sub Topic': 'sub_topic',
    'Module': 'module',
    'Block': 'block',
    'Year': 'year',
    'Difficulty': 'difficulty',
    'Content Review Flag': 'review_flag',
}

Q_START = re.compile(r'^(\d+)\.\s*(?:\d+\.\s*)?(.*)$')
OPTION = re.compile(r'^\(([A-Ea-e])\)\s*(.*)$')
ANSWER = re.compile(r'^Answer:\s*\(?([A-Ea-e])\)?\s*(.*)$')
WHY = re.compile(r'^-?\s*Option\s*\(?([A-Ea-e])\)?\s*[:\-–]?\s*(.*)$', re.I)


def docx_lines(path: Path) -> list[str]:
    """Paragraph text of a .docx, one entry per paragraph or line break."""
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read('word/document.xml'))
    lines: list[str] = []
    for p in root.iter(f'{W}p'):
        buf = ''
        for el in p.iter():
            if el.tag == f'{W}t':
                buf += el.text or ''
            elif el.tag in (f'{W}br', f'{W}cr'):
                lines.append(buf)
                buf = ''
            elif el.tag == f'{W}tab':
                buf += ' '
        lines.append(buf)
    return [re.sub(r'\s+', ' ', l).strip() for l in lines]


def clean_why(text: str) -> str:
    text = re.sub(r'^(is\s+)?incorrect\s*(because|as|since)?\s*[:,\-–]?\s*', '', text, flags=re.I).strip()
    return text[:1].upper() + text[1:] if text else text


def parse_file(path: Path) -> tuple[list[dict], list[str]]:
    lines = docx_lines(path)
    out: list[dict] = []
    problems: list[str] = []
    cur: dict | None = None
    section = None  # statement | explanation | why | tags

    def finish():
        nonlocal cur
        if cur is None:
            return
        q = cur
        cur = None
        where = f'{path.name} Q{q["num"]}'
        opts = q['options']
        if len(opts) < 4:
            problems.append(f'{where}: only {len(opts)} options')
            return
        if q.get('answer') not in opts:
            problems.append(f'{where}: answer {q.get("answer")!r} not among options')
            return
        for f in ('subject', 'topic', 'module', 'block', 'year', 'difficulty'):
            if not q['tags'].get(f):
                problems.append(f'{where}: missing tag {f}')
                return
        if not q['explanation'].strip():
            problems.append(f'{where}: empty explanation')
        out.append(q)

    for line in lines:
        if not line:
            continue
        m = Q_START.match(line)
        if m and (cur is None or section == 'tags'):
            finish()
            cur = {'num': int(m.group(1)), 'statement': m.group(2), 'options': {}, 'explanation': '', 'why': {}, 'tags': {}}
            section = 'statement'
            continue
        if cur is None:
            continue
        if section in ('statement', 'options'):
            m = OPTION.match(line)
            if m:
                cur['options'][m.group(1).lower()] = m.group(2).strip()
                section = 'options'
                continue
            m = ANSWER.match(line)
            if m:
                cur['answer'] = m.group(1).lower()
                section = 'answer'
                continue
            if section == 'statement':
                cur['statement'] += '\n' + line
            else:  # wrapped option text
                last = sorted(cur['options'])[-1]
                cur['options'][last] += ' ' + line
            continue
        if line.startswith('Explanation:'):
            cur['explanation'] = line[len('Explanation:'):].strip()
            section = 'explanation'
            continue
        if line.lower().startswith('why the other options'):
            section = 'why'
            continue
        if line == 'Tags:' or line.startswith('Tags:'):
            section = 'tags'
            continue
        if section == 'tags':
            key, _, val = line.partition(':')
            field = TAG_FIELDS.get(key.strip())
            if field:
                cur['tags'][field] = val.strip()
            continue
        if section == 'why':
            m = WHY.match(line)
            if m:
                cur['why'][m.group(1).lower()] = clean_why(m.group(2))
            elif cur['why']:
                last = sorted(cur['why'])[-1]
                cur['why'][last] += ' ' + line
            continue
        if section in ('answer', 'explanation'):
            cur['explanation'] = (cur['explanation'] + '\n' + line).strip()
            section = 'explanation'
    finish()
    return out, problems


def load_taxonomy():
    rows = list(csv.DictReader(open(SRC / 'Medigify_1st_Year_Course_Breakdown.csv', encoding='utf-8-sig')))
    paths = set()
    order: dict[tuple, int] = {}
    for i, r in enumerate(rows):
        key = (r['Module'], r['Subject'], r['Topic'])
        order.setdefault(key, i)
        paths.add((r['Module'], r['Subject'], r['Topic'], r['Sub Topic'].strip()))
    return paths, order


def load_index():
    rows = list(csv.DictReader(open(SRC / 'Organized' / '_index.csv', encoding='utf-8-sig')))
    src = {}
    for r in rows:
        src[(r['Module'], r['Subject'], r['Topic'], int(r['New Q#']))] = f'{r["Source file (Final)"]} #{r["Source Q#"]}'
    return rows, src


def build() -> list[dict]:
    paths, order = load_taxonomy()
    index_rows, sources = load_index()
    parsed, problems = [], []
    files = sorted((SRC / 'Organized').rglob('*.docx'))
    for f in files:
        qs, probs = parse_file(f)
        parsed += qs
        problems += probs

    for q in parsed:
        t = q['tags']
        sub = t.get('sub_topic', '')
        # A blank Sub-Topic is fine ("General"): the MCQ is tagged to the Topic only.
        known = (t['module'], t['subject'], t['topic']) in order if not sub else (t['module'], t['subject'], t['topic'], sub) in paths
        if not known:
            problems.append(f'{q["num"]} {t["subject"]} / {t["topic"]} / {t.get("sub_topic")!r}: not in taxonomy')
        if t['difficulty'].lower() not in ('easy', 'moderate', 'hard'):
            problems.append(f'{t["topic"]} Q{q["num"]}: difficulty {t["difficulty"]!r}')

    # Same count per (module, subject, topic) as the index.
    want = Counter((r['Module'], r['Subject'], r['Topic']) for r in index_rows)
    got = Counter((q['tags']['module'], q['tags']['subject'], q['tags']['topic']) for q in parsed)
    for key in set(want) | set(got):
        if want[key] != got[key]:
            problems.append(f'count {key}: index {want[key]}, parsed {got[key]}')

    seen = defaultdict(int)
    for q in parsed:
        t = q['tags']
        seen[(t['module'], t['subject'], t['topic'], q['num'])] += 1
    dupes = [k for k, n in seen.items() if n > 1]
    if dupes:
        problems.append(f'{len(dupes)} duplicate question numbers, e.g. {dupes[0]}')

    print(f'{len(files)} files, {len(parsed)} MCQs parsed, index has {len(index_rows)}')
    if problems:
        print(f'{len(problems)} problems:')
        for p in problems[:40]:
            print('  ' + p)
        sys.exit(1)

    parsed.sort(key=lambda q: (order[(q['tags']['module'], q['tags']['subject'], q['tags']['topic'])], q['num']))
    rows = []
    for n, q in enumerate(parsed, 1):
        t = q['tags']
        explanation = {k: q['why'].get(k, '') for k in q['options']}
        explanation[q['answer']] = q['explanation']
        rows.append({
            'id': f'q{n:05d}',
            'qno': n,
            'statement': q['statement'].strip(),
            'options': q['options'],
            'correct_option': q['answer'],
            'explanation': explanation,
            'subject': t['subject'],
            'alternate_subject': t.get('alternate_subject') or None,
            'topic': t['topic'],
            'sub_topic': t.get('sub_topic') or None,
            'module': t['module'],
            'block': t['block'],
            'academic_year': int(t['year'][0]),
            'difficulty': t['difficulty'].lower(),
            'review_flag': t.get('review_flag') or None,
            'tags': [x for x in (t['topic'], t.get('sub_topic')) if x],
            'source': sources.get((t['module'], t['subject'], t['topic'], q['num'])),
        })
    return rows


def read_env(path: Path) -> dict:
    env = {}
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith('#') and '=' in line:
            k, _, v = line.partition('=')
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def upload(rows: list[dict], env_file: Path):
    env = read_env(env_file)
    url, key = env['NEXT_PUBLIC_SUPABASE_URL'], env['SUPABASE_SERVICE_ROLE_KEY']
    print(f'Uploading {len(rows)} MCQs to {url}')
    for i in range(0, len(rows), 500):
        batch = rows[i:i + 500]
        req = urllib.request.Request(
            f'{url}/rest/v1/questions?on_conflict=id',
            data=json.dumps(batch).encode(),
            method='POST',
            headers={
                'apikey': key,
                'Authorization': f'Bearer {key}',
                'Content-Type': 'application/json',
                'Prefer': 'resolution=merge-duplicates,return=minimal',
            },
        )
        with urllib.request.urlopen(req) as r:
            r.read()
        print(f'  {i + len(batch)}/{len(rows)}')
    print('Done. If this was the first load, run migration 008 next.')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--env', type=Path, help='env file with NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
    ap.add_argument('--out', type=Path, default=SRC / 'mcqs.json')
    args = ap.parse_args()
    rows = build()
    args.out.write_text(json.dumps(rows, ensure_ascii=False, indent=1))
    print(f'Wrote {args.out}')
    by = Counter(r['module'] for r in rows)
    for m in sorted(by):
        print(f'  {m}: {by[m]}')
    if args.env:
        upload(rows, args.env)


if __name__ == '__main__':
    main()
