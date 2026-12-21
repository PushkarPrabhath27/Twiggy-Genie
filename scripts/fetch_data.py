from __future__ import annotations

import hashlib
import sys
import urllib.request
from pathlib import Path

URL = "https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip"
NAME = "1797832421911-twiggy_genie_v1.zip"
SHA256 = "c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f"
MAX_BYTES = 20 * 1024 * 1024

def main() -> None:
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(NAME)
    if target.exists() and hashlib.sha256(target.read_bytes()).hexdigest() == SHA256:
        print(f"verified existing {target}")
        return
    request = urllib.request.Request(URL, headers={"User-Agent": "Twiggy-Genie-dataset-fetch/1"})
    with urllib.request.urlopen(request, timeout=20) as response:
        size = int(response.headers.get("Content-Length", "0"))
        if size > MAX_BYTES:
            raise SystemExit(f"archive too large: {size} bytes")
        chunks = []
        count = 0
        while True:
            block = response.read(min(65536, MAX_BYTES + 1 - count))
            if not block:
                break
            count += len(block)
            if count > MAX_BYTES:
                raise SystemExit("archive exceeds maximum size")
            chunks.append(block)
    data = b"".join(chunks)
    digest = hashlib.sha256(data).hexdigest()
    if digest != SHA256:
        raise SystemExit(f"unexpected SHA-256 {digest}; audit the source before use")
    target.write_bytes(data)
    print(f"downloaded and verified {target} ({len(data)} bytes)")

if __name__ == "__main__":
    main()
