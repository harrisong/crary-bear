#!/usr/bin/env python3
"""Copy the pinned Three.js runtime and transitive addons into the static site."""
import base64
import hashlib
import io
import posixpath
import re
import tarfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION = "0.160.0"
URL = f"https://registry.npmjs.org/three/-/three-{VERSION}.tgz"
INTEGRITY = "DLU8lc0zNIPkM7rH5/e1Ks1Z8tWCGRq6g8mPowdDJpw1CFBJMU7UoJjC6PefXW7z//SSl0b2+GCw14LB+uDhng=="
DESTINATION = ROOT / "vendor" / f"three-{VERSION}"
IMPORTS = re.compile(r"^\s*(?:import|export)\s+(?:[^;'\"`]*?\s+from\s+)?['\"]([^'\"]+)['\"]", re.MULTILINE)


def main():
    with urllib.request.urlopen(URL, timeout=60) as response:
        archive = response.read()
    digest = base64.b64encode(hashlib.sha512(archive).digest()).decode()
    if digest != INTEGRITY:
        raise ValueError("Three.js archive does not match the pinned npm integrity hash")
    pending = {"LICENSE", "build/three.module.min.js"}
    for source in [*ROOT.glob("*.js"), *(ROOT / "tests").glob("*.js")]:
        for specifier in IMPORTS.findall(source.read_text()):
            if specifier.startswith("three/addons/"):
                pending.add(specifier.replace("three/addons/", "examples/jsm/", 1))
    files = {}
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as package:
        while pending:
            name = pending.pop()
            if name in files:
                continue
            content = package.extractfile(f"package/{name}").read()
            files[name] = content
            if name.endswith(".js"):
                for specifier in IMPORTS.findall(content.decode()):
                    if specifier == "three":
                        continue
                    if not specifier.startswith("."):
                        raise ValueError(f"Unexpected external dependency in {name}: {specifier}")
                    dependency = posixpath.normpath(posixpath.join(posixpath.dirname(name), specifier))
                    if dependency.startswith("../"):
                        raise ValueError(f"Dependency outside package: {dependency}")
                    pending.add(dependency)
    for name, content in sorted(files.items()):
        target = DESTINATION / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
    print(f"Vendored {len(files)} verified files ({sum(map(len, files.values())):,} bytes) to {DESTINATION}")


if __name__ == "__main__":
    main()
