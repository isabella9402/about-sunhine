#!/usr/bin/env python3
"""Check: every choice in stage7 missions and events has a non-empty text_vi
(and better_vi when better exists), containing Vietnamese letters unless the
English is a pure code/emoji answer."""
import glob, json, re, sys, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'content')
FILES = sorted(glob.glob(os.path.join(ROOT, 'missions', 'stage7', '*.json')) +
               glob.glob(os.path.join(ROOT, 'events', '*.json')))
VI = re.compile(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]', re.I)
LETTERS = re.compile(r'[A-Za-z]{3,}')

def pure_code_or_emoji(s):
    return not LETTERS.search(s) or bool(re.fullmatch(r'\s*`[^`]*`\s*', s))

errors, n_text, n_better = [], 0, 0
for f in FILES:
    d = json.load(open(f, encoding='utf-8'))
    name = os.path.basename(f)
    for nd in d.get('nodes', []):
        for i, c in enumerate(nd.get('choices', []) or []):
            where = f'{name}:{nd["id"]}[{i}]'
            for k, vk in (('text', 'text_vi'), ('better', 'better_vi')):
                if k not in c:
                    continue
                v = c.get(vk)
                if not isinstance(v, str) or not v.strip():
                    errors.append(f'{where}: missing {vk}')
                    continue
                if k == 'text': n_text += 1
                else: n_better += 1
                if not pure_code_or_emoji(c[k]) and not VI.search(v):
                    errors.append(f'{where}: {vk} has no Vietnamese letters')
                if v.strip() == c[k].strip() and not pure_code_or_emoji(c[k]):
                    errors.append(f'{where}: {vk} identical to English')
print(f'{len(FILES)} files, {n_text} text_vi, {n_better} better_vi')
for e in errors: print('ERROR', e)
sys.exit(1 if errors else 0)
