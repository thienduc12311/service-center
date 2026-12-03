#!/usr/bin/env python3
"""Transcript audit: which instruction/doc files each run actually opened, skills invoked, cost/turns."""
import json, os, re, glob

E = os.path.dirname(os.path.abspath(__file__))
TEXT = re.compile(r'(CLAUDE\.md|CONTEXT\.md|(?<![\w/])SKILL\.md|README\.md|\.agents/skills/[^\s"\'`;|)]+|\.claude/skills/[^\s"\'`;|)]+|docs/[^\s"\'`;|)]+)')

def audit(path):
    opened, skills, cmds = set(), [], 0
    stats = {}
    for line in open(path):
        try: d = json.loads(line)
        except ValueError: continue
        if d.get('type') == 'assistant':
            for c in d['message'].get('content', []):
                if c.get('type') != 'tool_use': continue
                cmds += 1
                inp = c.get('input', {})
                if c['name'] == 'Skill': skills.append(inp.get('skill'))
                blob = ' '.join(str(inp.get(k, '')) for k in ('file_path', 'path', 'pattern', 'glob', 'command', 'skill'))
                for m in TEXT.findall(blob):
                    if c['name'] in ('Read', 'Bash', 'Grep', 'Glob'):
                        opened.add(m.split('/references/')[0] if 'skills/' in m else m)
        if d.get('type') == 'result':
            stats = {'cost_usd': d.get('total_cost_usd'), 'turns': d.get('num_turns'), 'duration_s': round((d.get('duration_ms') or 0) / 1000),
                     'is_error': d.get('is_error'), 'subtype': d.get('subtype')}
    return {'opened': sorted(opened), 'skills': skills, 'tool_calls': cmds, **stats}

if __name__ == '__main__':
    out = {os.path.basename(p)[:-6]: audit(p) for p in sorted(glob.glob(os.path.join(E, 'transcripts', '*.jsonl')))}
    json.dump(out, open(os.path.join(E, 'audit.json'), 'w'), indent=1)
    for k, v in out.items(): print(k, v.get('cost_usd'), v.get('turns'), v['skills'], v['opened'][:8])
