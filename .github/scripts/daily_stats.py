"""Daily Sangyana visitor report.

Reads yesterday's numbers (India time) from Cloudflare Web Analytics and
emails them through Gmail. Runs from .github/workflows/daily-stats.yml.

Needs these environment variables (GitHub secrets):
  CF_API_TOKEN        Cloudflare API token with Account Analytics: Read
  CF_ACCOUNT_ID       Cloudflare account ID
  GMAIL_ADDRESS       Gmail address that sends and receives the report
  GMAIL_APP_PASSWORD  Gmail app password (not the normal password)
Optional:
  REPORT_TO           Send to a different address (comma-separated allowed)
  DRY_RUN=1           Print the email instead of sending it
"""
import datetime as dt
import html
import json
import os
import smtplib
import sys
import urllib.error
import urllib.request
from email.message import EmailMessage

HOST = "sangyana.com"
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
API = "https://api.cloudflare.com/client/v4/graphql"

QUERY = """
query ($acc: String!, $host: String!, $s: Time!, $e: Time!, $w: Time!) {
  viewer { accounts(filter: {accountTag: $acc}) {
    total: rumPageloadEventsAdaptiveGroups(limit: 1, filter: {datetime_geq: $s, datetime_lt: $e, requestHost: $host}) { count sum { visits } }
    week: rumPageloadEventsAdaptiveGroups(limit: 1, filter: {datetime_geq: $w, datetime_lt: $e, requestHost: $host}) { count sum { visits } }
    pages: rumPageloadEventsAdaptiveGroups(limit: 10, orderBy: [count_DESC], filter: {datetime_geq: $s, datetime_lt: $e, requestHost: $host}) { count dimensions { metric: requestPath } }
    countries: rumPageloadEventsAdaptiveGroups(limit: 8, orderBy: [count_DESC], filter: {datetime_geq: $s, datetime_lt: $e, requestHost: $host}) { count dimensions { metric: countryName } }
    referrers: rumPageloadEventsAdaptiveGroups(limit: 8, orderBy: [count_DESC], filter: {datetime_geq: $s, datetime_lt: $e, requestHost: $host}) { count dimensions { metric: refererHost } }
    devices: rumPageloadEventsAdaptiveGroups(limit: 5, orderBy: [count_DESC], filter: {datetime_geq: $s, datetime_lt: $e, requestHost: $host}) { count dimensions { metric: deviceType } }
  } }
}
"""

PAGE_NAMES = {"/": "Home", "/index.html": "Home", "/about.html": "About us",
              "/journeys/sri-lanka.html": "Sri Lanka journey"}


def fetch(token, account, start, end, week_start):
    body = json.dumps({"query": QUERY, "variables": {
        "acc": account, "host": HOST,
        "s": start.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "e": end.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "w": week_start.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }}).encode()
    req = urllib.request.Request(API, data=body, headers={
        "Authorization": f"Bearer {token.strip()}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Cloudflare API HTTP {e.code}: {e.read().decode()[:800]} (token length {len(token.strip())})")
    if data.get("errors"):
        sys.exit("Cloudflare API error: " + json.dumps(data["errors"]))
    return data["data"]["viewer"]["accounts"][0]


def totals(rows):
    if not rows:
        return 0, 0
    return rows[0]["count"], rows[0]["sum"]["visits"]


def table(title, rows, rename=None):
    if not rows:
        return f"<h3>{title}</h3><p style='color:#857a6e'>Nothing yet.</p>"
    out = [f"<h3>{title}</h3><table cellpadding='6' style='border-collapse:collapse;width:100%'>"]
    for r in rows:
        name = r["dimensions"]["metric"] or "Direct / unknown"
        if rename:
            name = rename.get(name, name)
        out.append("<tr style='border-bottom:1px solid #e5dccd'>"
                   f"<td>{html.escape(name)}</td><td align='right'><b>{r['count']}</b></td></tr>")
    out.append("</table>")
    return "".join(out)


def main():
    env = os.environ
    addr = env.get("GMAIL_ADDRESS", "").strip()
    print("Gmail address looks valid:", "@" in addr and "." in addr.split("@")[-1], f"({len(addr)} characters)")
    today = dt.datetime.now(IST).replace(hour=0, minute=0, second=0, microsecond=0)
    start, end = today - dt.timedelta(days=1), today
    week_start = today - dt.timedelta(days=7)
    d = fetch(env["CF_API_TOKEN"], env["CF_ACCOUNT_ID"].strip(), start, end, week_start)

    views, visits = totals(d["total"])
    wviews, wvisits = totals(d["week"])
    day = start.strftime("%A, %-d %B %Y")

    body = f"""<div style="font-family:Georgia,serif;color:#1b1714;max-width:560px;margin:auto">
<p style="letter-spacing:.3em;font-size:11px;color:#b48a4c;font-family:Arial,sans-serif">SANGYANA · DAILY VISITORS</p>
<h2 style="font-weight:normal;margin:0 0 4px">{day}</h2>
<table cellpadding="10" style="width:100%;margin:18px 0;background:#f6f1e8">
<tr><td><div style="font-size:30px">{visits}</div><div style="color:#857a6e">visits</div></td>
<td><div style="font-size:30px">{views}</div><div style="color:#857a6e">page views</div></td>
<td><div style="font-size:30px">{wvisits}</div><div style="color:#857a6e">visits, last 7 days</div></td></tr></table>
{table("Pages read", d["pages"], PAGE_NAMES)}
{table("Where visitors came from", d["referrers"])}
{table("Countries", d["countries"])}
{table("Devices", d["devices"])}
<p style="color:#857a6e;font-size:12px;margin-top:28px;font-family:Arial,sans-serif">
Times are India time. Full dashboard: dash.cloudflare.com → Web Analytics → sangyana.com</p></div>"""

    msg = EmailMessage()
    msg["Subject"] = f"Sangyana: {visits} visits, {views} page views ({start.strftime('%-d %b')})"
    msg["From"] = f"Sangyana stats <{env['GMAIL_ADDRESS']}>"
    msg["To"] = env.get("REPORT_TO") or env["GMAIL_ADDRESS"]
    msg.set_content(f"{day}: {visits} visits, {views} page views. Last 7 days: {wvisits} visits, {wviews} page views.")
    msg.add_alternative(body, subtype="html")

    if env.get("DRY_RUN") == "1":
        print(msg["Subject"]); print(body); return
    with smtplib.SMTP_SSL("smtp.gmail.com", 465) as s:
        s.login(env["GMAIL_ADDRESS"], env["GMAIL_APP_PASSWORD"])
        s.send_message(msg)
    print("Sent:", msg["Subject"])


if __name__ == "__main__":
    main()
