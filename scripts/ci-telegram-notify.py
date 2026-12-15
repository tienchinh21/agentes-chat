#!/usr/bin/env python3
"""Send clean GitLab CI/CD card notifications to Telegram with inline action buttons."""

import html
import json
import os
import sys
import time
import urllib.error
import urllib.request


def format_duration(raw_seconds: str) -> str:
    try:
        secs = max(0, int(float(raw_seconds)))
    except (TypeError, ValueError):
        return ""
    if secs < 60:
        return f"{secs}s"
    mins, rem = divmod(secs, 60)
    hours, mins = divmod(mins, 60)
    if hours:
        return f"{hours}h {mins}m"
    return f"{mins}m {rem}s"


def read_elapsed(stamp_file: str) -> str:
    if not stamp_file or not os.path.exists(stamp_file):
        return ""
    try:
        with open(stamp_file, "r", encoding="utf-8") as fh:
            started = float(fh.read().strip())
        return format_duration(str(time.time() - started))
    except (OSError, ValueError):
        return ""


def truncate(text: str, limit: int = 160) -> str:
    clean = " ".join(text.split())
    if len(clean) <= limit:
        return clean
    return clean[: limit - 1].rstrip() + "…"


def project_label(ci_path: str) -> str:
    known = {
        "incomsms/internal-chat-agent": "Incom Internal Chat",
    }
    if ci_path in known:
        return known[ci_path]
    tail = ci_path.rsplit("/", 1)[-1]
    return tail.replace("-", " ").replace("_", " ").title() or "CI/CD Project"


def main() -> int:
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    chat_id = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
    if not token or not chat_id:
        print("ci-telegram-notify: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID missing, skipping.")
        return 0

    event = sys.argv[1] if len(sys.argv) > 1 else "info"
    detail = sys.argv[2].strip() if len(sys.argv) > 2 else ""
    stamp_file = sys.argv[3].strip() if len(sys.argv) > 3 else ""

    esc = html.escape
    project_path = os.environ.get("CI_PROJECT_PATH", "")
    project_name = esc(project_label(project_path))
    branch = esc(os.environ.get("CI_COMMIT_REF_NAME", "main"))
    short_sha = esc(os.environ.get("CI_COMMIT_SHORT_SHA", ""))
    commit_sha = os.environ.get("CI_COMMIT_SHA", "")
    commit_title = esc(truncate(os.environ.get("CI_COMMIT_TITLE", "")))
    user_name = esc(os.environ.get("GITLAB_USER_NAME", ""))
    pipeline_iid = esc(os.environ.get("CI_PIPELINE_IID", ""))

    pipeline_url = os.environ.get("CI_PIPELINE_URL", "").strip()
    job_url = os.environ.get("CI_JOB_URL", "").strip()
    project_url = os.environ.get("CI_PROJECT_URL", "").strip()
    commit_url = f"{project_url}/-/commit/{commit_sha}" if project_url and commit_sha else ""
    app_url = os.environ.get("DEPLOY_PUBLIC_URL", "https://aiplatform.incom.vn").strip()

    elapsed = read_elapsed(stamp_file)

    headers = {
        "build_start": ("🔨", "Đang build Docker image"),
        "build_success": ("✅", "Build hoàn tất — Sẵn sàng Deploy"),
        "build_failed": ("❌", "Build thất bại"),
        "deploy_start": ("🚀", "Đang Deploy lên Production"),
        "deploy_success": ("🎉", "Production đã lên phiên bản mới"),
        "deploy_failed": ("🔥", "Deploy Production thất bại"),
    }
    icon, title = headers.get(event, ("ℹ️", "Cập nhật CI/CD"))

    lines = [
        f"{icon} <b>{esc(title)}</b>  ·  <code>#{pipeline_iid}</code>",
        f"<i>{project_name}</i>  (<code>{branch}</code>)",
        "",
        f"<blockquote><b>{user_name}</b> · <code>{short_sha}</code>\n{commit_title}</blockquote>",
    ]

    meta_parts: list[str] = []
    if elapsed:
        label = "Dừng sau" if event.endswith("_failed") else "Thời gian"
        meta_parts.append(f"⏱ {label}: <code>{esc(elapsed)}</code>")

    if event == "build_start":
        lines.append("⚙️ Đang build Docker image trực tiếp trên VPS…")
    elif event == "build_success":
        if meta_parts:
            lines.append("  ·  ".join(meta_parts))
        if detail:
            lines.append(f"🐳 Image: <code>{esc(detail)}</code>")
        lines.append("👉 Vào GitLab bấm <b>Play (▶)</b> tại <code>deploy_production</code> để cập nhật live.")
    elif event == "build_failed":
        lines.append(("  ·  ".join(meta_parts) + "  ·  " if meta_parts else "") + "Kiểm tra log build bên dưới.")
    elif event == "deploy_start":
        lines.append("⚙️ Đang cập nhật container &amp; kiểm tra healthcheck…")
    elif event == "deploy_success":
        health = "💚 Healthcheck: <code>HTTP 200 OK</code>"
        lines.append(f"{health}  ·  {meta_parts[0]}" if meta_parts else health)
        if detail:
            lines.append(f"💽 Ổ đĩa VPS: <code>{esc(detail)}</code>")
    elif event == "deploy_failed":
        lines.append(("  ·  ".join(meta_parts) + "  ·  " if meta_parts else "") + "Kiểm tra log deploy bên dưới.")
    elif detail:
        lines.append(esc(detail))

    keyboard: list[list[dict[str, str]]] = []
    if event == "build_success":
        if pipeline_url:
            keyboard.append([{"text": "🚀 Mở GitLab để Deploy (Play ▶)", "url": pipeline_url}])
        row2 = []
        if job_url:
            row2.append({"text": "📋 Xem Log Build", "url": job_url})
        if commit_url:
            row2.append({"text": "📦 Xem Commit", "url": commit_url})
        if row2:
            keyboard.append(row2)
    elif event == "deploy_success":
        if app_url:
            keyboard.append([{"text": "🌐 Mở AI Platform Live", "url": app_url}])
        row2 = []
        if job_url:
            row2.append({"text": "📋 Log Deploy", "url": job_url})
        if commit_url:
            row2.append({"text": "📦 Xem Commit", "url": commit_url})
        if row2:
            keyboard.append(row2)
    else:
        row = []
        if job_url:
            btn_text = "🛠 Xem Lỗi" if event.endswith("_failed") else "📋 Theo dõi Log"
            row.append({"text": btn_text, "url": job_url})
        if pipeline_url:
            row.append({"text": f"🔗 Pipeline #{pipeline_iid}", "url": pipeline_url})
        if row:
            keyboard.append(row)

    body: dict[str, object] = {
        "chat_id": chat_id,
        "text": "\n".join(lines),
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    if keyboard:
        body["reply_markup"] = {"inline_keyboard": keyboard}

    req = urllib.request.Request(
        f"https://api.telegram.org/bot{token}/sendMessage",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            print(f"Telegram notify sent: HTTP {resp.status}")
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")[:300]
        print(f"ci-telegram-notify warning: HTTP {exc.code}: {err_body}", file=sys.stderr)
    except Exception as exc:  # noqa: BLE001
        print(f"ci-telegram-notify warning: {exc}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
