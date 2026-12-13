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

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any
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


def has_linked_supabase_cli() -> bool:
    """Return True when this workspace is linked to Supabase Cloud via Supabase CLI."""
    return (REPO_ROOT / "supabase" / ".temp" / "project-ref").exists()


def sql_literal(value: Any) -> str:
    """Format a Python scalar/dict safely as a PostgreSQL SQL literal."""
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, (dict, list)):
        text = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    else:
        text = str(value)
    return "'" + text.replace("'", "''") + "'"


def exec_linked_sql_file(sql_path: Path, *, read_only: bool = False, output_json: bool = False) -> str:
    """Execute a SQL file against the linked Supabase Cloud project via official Supabase CLI."""
    if not has_linked_supabase_cli():
        raise RuntimeError("Dự án chưa được link với Supabase CLI (thiếu supabase/.temp/project-ref).")
    cmd = [*_npx_command(), *SUPABASE_CLI[1:], "db", "query", "--remote"]
    cmd.append("--read-only" if read_only else "--yes")
    if output_json:
        cmd.extend(["--output", "json"])
    cmd.extend(["--file", str(sql_path)])
    completed = subprocess.run(cmd, cwd=REPO_ROOT, capture_output=True, text=True, encoding="utf-8")
    if completed.returncode != 0:
        detail = (completed.stderr or completed.stdout or "").strip()
        raise RuntimeError(f"Supabase CLI db query thất bại (exit {completed.returncode}): {detail[:1000]}")
    return completed.stdout


def query_linked_rows(sql: str) -> list[dict[str, Any]]:
    """Run a read-only SQL query via linked Supabase CLI and parse returned JSON rows."""
    cache_dir = SERVICE_ROOT / ".cache"
    cache_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".sql", prefix="_cli_q_", dir=cache_dir, encoding="utf-8", delete=False
    ) as tmp:
        tmp.write(sql)
        tmp_path = Path(tmp.name)
    try:
        stdout = exec_linked_sql_file(tmp_path, read_only=True, output_json=True)
    finally:
        tmp_path.unlink(missing_ok=True)

    # CLI output may contain target/update lines before/after the JSON payload; extract the JSON object cleanly.
    start = stdout.find("{")
    end = stdout.rfind("}")
    if start < 0 or end < start:
        raise RuntimeError(f"Không đọc được JSON từ Supabase CLI: {stdout[:400]}")
    payload = json.loads(stdout[start : end + 1])
    rows = payload.get("rows")
    return rows if isinstance(rows, list) else []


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
