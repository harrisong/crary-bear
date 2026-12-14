# Browser dependencies

`three-0.160.0/` contains unmodified files from the **Three.js 0.160.0** npm
release: its minified ES-module runtime, the addons this game imports and their
transitive dependencies, and the upstream MIT `LICENSE`.

The game and character-rig viewer resolve Three.js here, on the same origin as
the game, so starting a game does not depend on access to a third-party CDN.

Regenerate the files with Python's standard library:

```sh
python3 tools/vendor_three.py
```

The script verifies the pinned npm SHA-512 integrity hash before copying files.
Source: https://registry.npmjs.org/three/-/three-0.160.0.tgz
