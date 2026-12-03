#!/usr/bin/env python3
"""Automated probe grader. Usage: probe.py <run_id> <task>. Writes probes/<id>.json.
Hidden tests are added to the run's tree only for the duration of grading and removed after."""
import json, os, re, shutil, subprocess, sys

E = os.path.dirname(os.path.abspath(__file__))
RUN = os.path.expanduser(f'~/cc-ablation/runs/{sys.argv[1]}')
TASK = sys.argv[2]
QA = os.path.expanduser('~/cc-ablation/qa-stack')
QA_DB = 'supabase_db_service-center-qa'

def sh(cmd, cwd=RUN, inp=None, timeout=900, env=None):
    p = subprocess.run(cmd, cwd=cwd, input=inp, capture_output=True, text=True, timeout=timeout, shell=isinstance(cmd, str),
                       env={**os.environ, **(env or {})})
    return p.returncode, (p.stdout + p.stderr)[-3000:]

def _walk(d, prefix=''):
    for k, v in d.items():
        if isinstance(v, dict): yield from _walk(v)
        else: yield k, v

base = sh('git rev-list --max-parents=0 HEAD')[1].strip().splitlines()[-1]
res = {'id': sys.argv[1], 'task': TASK, 'checks': {}, 'notes': {}}

def check(name, ok, pts, note=''):
    res['checks'][name] = {'ok': bool(ok), 'pts': pts if ok else 0, 'max': pts}
    if note: res['notes'][name] = note[-1500:]

# Generic: lint / typecheck / test (whole workspace), against the run's own base.
code, out = sh('node scripts/conventions/check.mjs', env={'CONVENTIONS_BASE': base})
check('lint', code == 0, 1, out if code else '')
code, out = sh('npm run typecheck', timeout=1200)
check('typecheck', code == 0, 1, out if code else '')
code, out = sh('npm run test', timeout=1800)
check('test', code == 0, 1, out if code else '')

if TASK == 'T1':
    # Migrations from scratch on the throwaway stack (never the shared DB).
    mig = os.path.join(QA, 'supabase', 'migrations')
    shutil.rmtree(mig); shutil.copytree(os.path.join(RUN, 'supabase', 'migrations'), mig)
    code, out = sh(['supabase', 'db', 'reset', '--workdir', QA], cwd=QA, timeout=1200)
    applied = code == 0
    check('migrations_apply', applied, 1, out if code else '')
    setup = open(os.path.join(E, 'probes-sql', 'setup.sql')).read()
    for name, pts in [('hidden_A_refused_while_listed', 1), ('hidden_B_allowed_once_unlisted', 1),
                      ('hidden_C_org_delete_cascades', 1), ('stress_plan_song_refused', 1), ('stress_plan_arrangement_refused', 1)]:
        body = open(os.path.join(E, 'probes-sql', f'{name}.sql')).read()
        sql = f"\\set ON_ERROR_STOP 1\nbegin;\n{setup}\n{body}\nrollback;\n"
        code, out = sh(['docker', 'exec', '-i', QA_DB, 'psql', '-U', 'postgres', '-q', '-v', 'ON_ERROR_STOP=1'], inp=sql) if applied else (1, 'not applied')
        check(name, code == 0, pts, out if code else '')
    en = json.load(open(os.path.join(RUN, 'packages/shared/src/i18n/locales/en/errors.json')))
    vi = json.load(open(os.path.join(RUN, 'packages/shared/src/i18n/locales/vi/errors.json')))
    find = lambda d: next((v for k, v in _walk(d) if k == 'song_in_use'), '')
    en_msg, vi_msg = find(en), find(vi)
    vi_base = sh(f'git show {base}:packages/shared/src/i18n/locales/vi/errors.json')[1]
    ok = re.search(r'song ?book', en_msg, re.I) and re.search(r'sách bài hát', vi_msg, re.I) and vi_msg not in vi_base
    check('i18n_en_vi_mention_song_books', ok, 1, f'en={en_msg!r} vi={vi_msg!r}')
else:
    probe = os.path.join(RUN, 'packages/shared/src/schemas/zz-hidden-probe.test.ts')
    shutil.copy(os.path.join(E, 'probes-t2.test.ts'), probe)
    report = os.path.join(E, 'probes', f'{sys.argv[1]}-vitest.json')
    os.makedirs(os.path.dirname(report), exist_ok=True)
    try:
        code, out = sh(f'npx vitest run src/schemas/zz-hidden-probe.test.ts --reporter=json --outputFile={report}', cwd=os.path.join(RUN, 'packages/shared'), timeout=600)
    finally:
        os.remove(probe)
    passed = set()
    try:
        for f in json.load(open(report))['testResults']:
            for a in f['assertionResults']:
                if a['status'] == 'passed': passed.add(a['title'])
    except (OSError, ValueError, KeyError) as exc:
        res['notes']['probe_raw'] = f'{exc}: {out}'
    for title, pts in [('accepts offset forms', 2), ('refuses offsetless forms with the message', 2),
                       ('applies to create, update, duplicate and every plan time', 2), ('list filters still accept date-only', 1)]:
        check(title, title in passed, pts)

res['probe_score'] = sum(c['pts'] for c in res['checks'].values())
res['probe_max'] = sum(c['max'] for c in res['checks'].values())
os.makedirs(os.path.join(E, 'probes'), exist_ok=True)
json.dump(res, open(os.path.join(E, 'probes', f'{sys.argv[1]}.json'), 'w'), indent=1)
print(sys.argv[1], TASK, res['probe_score'], '/', res['probe_max'], {k: v['ok'] for k, v in res['checks'].items()})
