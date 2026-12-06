"""Database connection helpers shared by the ETL scripts and the Supabase CLI wrapper.

The connection string is read from the ``DATABASE_URL`` environment variable, falling back to
``python-services/.env`` (gitignored by the ``**/.env*`` rule). It is never printed.

Usage of the CLI wrapper (from python-services/):
    .venv/Scripts/python -m etl.db_env list        # migration list against the remote database
    .venv/Scripts/python -m etl.db_env dry-run     # db push --dry-run
    .venv/Scripts/python -m etl.db_env push        # db push (apply new migrations)
    .venv/Scripts/python -m etl.db_env types       # regenerate frontend/src/lib/supabase/database.types.ts
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import quote, unquote

SERVICE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = SERVICE_ROOT.parent
ENV_FILE = SERVICE_ROOT / ".env"
SUPABASE_CLI = ["npx", "--yes", "supabase@3.4.0"]


_URL_RE = re.compile(r"^(postgres(?:ql)?://)([^:/@]+):(.*)@([^@]+)$", re.DOTALL)


def _encode_password(url: str) -> str:
    """Percent-encode the password so characters such as & $ * @ # survive URL parsing."""
    match = _URL_RE.match(url)
    if not match:
        return url
    scheme, user, password, rest = match.groups()
    return f"{scheme}{user}:{quote(unquote(password), safe='')}@{rest}"


def load_database_url() -> str | None:
    value = os.environ.get("DATABASE_URL", "").strip()
    if not value and ENV_FILE.exists():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            if line.startswith("DATABASE_URL="):
                value = line.split("=", 1)[1].strip().strip('"').strip("'")
                break
    return _encode_password(value) if value else None


def redact(text: str, secret: str) -> str:
    match = _URL_RE.match(secret)
    if match:
        encoded = match.group(3)
        for piece in {encoded, unquote(encoded)}:
            if piece:
                text = text.replace(piece, "***")
    text = text.replace(secret, "postgresql://***")
    return re.sub(r"(postgres(?:ql)?://[^:/\s]+:)[^@\s]+@", r"\1***@", text)


def _npx_command() -> list[str]:
    """Run npx through node directly: npx.cmd goes through cmd.exe, which mangles & and % in arguments."""
    node = shutil.which("node")
    if node:
        npx_cli = Path(node).parent / "node_modules" / "npm" / "bin" / "npx-cli.js"
        if npx_cli.exists():
            return [node, str(npx_cli)]
    return [shutil.which(SUPABASE_CLI[0]) or SUPABASE_CLI[0]]


def run_cli(args: list[str], secret: str, *, capture_to: Path | None = None) -> int:
    command = [*_npx_command(), *SUPABASE_CLI[1:], *args, "--db-url", secret]
    completed = subprocess.run(command, cwd=REPO_ROOT, capture_output=True, text=True, encoding="utf-8")
    if capture_to is not None and completed.returncode == 0:
        capture_to.write_text(completed.stdout, encoding="utf-8")
        print(f"Đã ghi {capture_to.relative_to(REPO_ROOT)}")
    else:
        print(redact(completed.stdout, secret))
    if completed.stderr.strip():
        print(redact(completed.stderr, secret), file=sys.stderr)
    return completed.returncode


def main() -> int:
    actions = {
        "list": ["migration", "list"],
        "dry-run": ["db", "push", "--dry-run"],
        "push": ["db", "push"],
        "types": ["gen", "types", "--lang", "typescript", "--schema", "public"],
    }
    extra = sys.argv[2:]
    if len(sys.argv) < 2 or sys.argv[1] not in actions or any(arg != "--yes" for arg in extra):
        print(f"Dùng: python -m etl.db_env {{{'|'.join(actions)}}} [--yes]", file=sys.stderr)
        return 2
    secret = load_database_url()
    if not secret:
        print(f"Thiếu DATABASE_URL (biến môi trường hoặc {ENV_FILE}).", file=sys.stderr)
        return 2
    action = sys.argv[1]
    capture = REPO_ROOT / "frontend" / "src" / "lib" / "supabase" / "database.types.ts" if action == "types" else None
    return run_cli([*actions[action], *extra], secret, capture_to=capture)


if __name__ == "__main__":
    raise SystemExit(main())
