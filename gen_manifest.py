#!/usr/bin/env python3
import hashlib, json, os, sys
files = {}
for root, dirs, names in os.walk('dist'):
    for n in names:
        p = os.path.join(root, n)
        rel = os.path.relpath(p, 'dist')
        files[rel] = hashlib.sha256(open(p, 'rb').read()).hexdigest()
m = {'generated': os.environ.get('NOW', ''), 'files': files}
json.dump(m, open('dist/shell-manifest.json', 'w'), indent=1, ensure_ascii=False)
print('shell-manifest', len(files), 'files')
