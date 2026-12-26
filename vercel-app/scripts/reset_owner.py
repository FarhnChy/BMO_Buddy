"""Reset BMO website access from a locally linked Vercel project."""
import getpass
import hashlib
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def make_hash(password):
    salt = secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode(), salt=salt.encode(), n=16384,
                            r=8, p=1, dklen=64)
    return salt + ":" + digest.hex()


def main():
    project = json.loads((ROOT / ".vercel/project.json").read_text(encoding="utf-8"))
    if project["projectName"] != "bmo-fridge-buddy" or not sys.stdin.isatty():
        raise SystemExit("Use an interactive terminal in the linked BMO project.")
    password = getpass.getpass("New website owner password (12-128 characters): ")
    if not 12 <= len(password) <= 128 or password != getpass.getpass("Confirm password: "):
        raise SystemExit("Length or confirmation failed. Nothing changed.")
    value = make_hash(password)
    cache = Path(os.environ["LOCALAPPDATA"]) / "npm-cache/_npx"
    cli = ["npx.cmd", "--yes", "vercel@65.16.0"]
    for package in cache.glob("*/node_modules/vercel/package.json"):
        if json.loads(package.read_text(encoding="utf-8"))["version"] == "65.16.0":
            cli = [str(package.parents[1] / ".bin/vercel.cmd")]
            break
    subprocess.run(cli + ["env", "update", "BMO_OWNER_PASSWORD_HASH",
                          "--environment", "production", "--yes"],
                   cwd=ROOT, input=value.encode(), check=True)
    print("Password hash updated. Redeploying the live site.")
    subprocess.run(cli + ["redeploy", "bmo.farhan.fyi", "--environment", "production"],
                   cwd=ROOT, check=True)
    print("Try the new password at https://bmo.farhan.fyi")


if __name__ == "__main__":
    main()
