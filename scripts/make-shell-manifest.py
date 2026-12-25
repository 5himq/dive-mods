#!/usr/bin/env python3
"""Regenerates dist/shell-manifest.json in the canonical reader format.

The shell reader (src/game/shell-update.ts ShellManifest) requires:
  {"schema": 1, "version": "<manifest.json version>", "files": [{"path": "...", "sha256": "..."}, ...]}
files MUST be an ARRAY of objects with path+sha256 keys. Never write a {path: sha} dict
or drop the schema field: every installed shell fails its boot check with
"[dive-shell] manifest schema" and self-update dies for everyone.
Usage: python3 scripts/make-shell-manifest.py   (run from the repo root)
"""
import hashlib, json, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
dist = os.path.join(root, 'dist')
manifest = json.load(open(os.path.join(dist, 'manifest.json')))
files = []
for dirpath, _dirs, names in os.walk(dist):
    for n in names:
        p = os.path.join(dirpath, n)
        rel = os.path.relpath(p, dist).replace(os.sep, '/')
        if rel == 'shell-manifest.json':
            continue
        files.append({'path': rel, 'sha256': hashlib.sha256(open(p, 'rb').read()).hexdigest()})
files.sort(key=lambda f: f['path'])
out = {'schema': 1, 'version': manifest.get('version'), 'files': files}
json.dump(out, open(os.path.join(dist, 'shell-manifest.json'), 'w'), indent=1)
print(f'shell-manifest.json: schema 1 / version {out["version"]} / {len(files)} files (array format)')
