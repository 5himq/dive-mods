# dive-mods

Updateable reflex modules for the Dive browser extension.

The extension loads `manifest.json` from this repository at a pinned commit, verifies
every file's SHA-256, and injects the verified code into pages it matches. Logic
updates land here; the extension itself is installed once.

- `host.js` - page-level runtime shared by all modules (rAF loop, input helpers, status chip)
- `module-ss.js` - first module: a Sausage Smash (sausagesmash.com) rally player

To update a module: change the file, recompute its `sha256`, bump `ver`, update
`updated`, commit, and point the extension's pinned manifest URL at the new commit.

No secrets, tokens or credentials ever live in this repository.
