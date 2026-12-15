#!/usr/bin/env python3
"""Send GitLab CI/CD status notifications to Telegram using HTML formatting."""

import html
import json
import os
import sys
import urllib.error
import urllib.request


def main() -> int:
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    chat_id = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
    if not token or not chat_id:
        print("ci-telegram-notify: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID missing, skipping.")
        return 0

    status_icon = sys.argv[1] if len(sys.argv) > 1 else "ℹ️"
    status_text = sys.argv[2] if len(sys.argv) > 2 else "CI/CD Update"
    extra_line = sys.argv[3].strip() if len(sys.argv) > 3 else ""

    esc = html.escape
    project = esc(os.environ.get("CI_PROJECT_PATH", ""))
    branch = esc(os.environ.get("CI_COMMIT_REF_NAME", ""))
    short_sha = esc(os.environ.get("CI_COMMIT_SHORT_SHA", ""))
    commit_title = esc(os.environ.get("CI_COMMIT_TITLE", ""))
    user_name = esc(os.environ.get("GITLAB_USER_NAME", ""))
    pipeline_iid = esc(os.environ.get("CI_PIPELINE_IID", ""))
    pipeline_url = html.escape(os.environ.get("CI_PIPELINE_URL", ""), quote=True)

    lines = [
        f"{esc(status_icon)} <b>{esc(status_text)}</b>",
        f"<b>Project:</b> {project}",
        f"<b>Branch:</b> {branch}",
        f"<b>Commit:</b> <code>{short_sha}</code>",
        f"<b>Commit message:</b> {commit_title}",
        f"<b>Triggered by:</b> {user_name}",
        f"<b>Pipeline:</b> #{pipeline_iid}",
    ]
    if extra_line:
        lines.append(esc(extra_line))
    if pipeline_url:
        lines.append(f'<a href="{pipeline_url}">Xem pipeline trên GitLab</a>')

    payload = json.dumps(
        {
            "chat_id": chat_id,
            "text": "\n".join(lines),
            "parse_mode": "HTML",
            "disable_web_page_preview": True,
        }
    ).encode("utf-8")

    req = urllib.request.Request(
        f"https://api.telegram.org/bot{token}/sendMessage",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            print(f"Telegram notify sent: HTTP {resp.status}")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")[:300]
        print(f"ci-telegram-notify warning: HTTP {exc.code}: {body}", file=sys.stderr)
    except Exception as exc:  # noqa: BLE001
        print(f"ci-telegram-notify warning: {exc}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
