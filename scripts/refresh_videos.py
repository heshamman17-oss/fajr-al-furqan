#!/usr/bin/env python3
"""يحدّث قسمي التلاوات والشورتس في index.html من خلاصة يوتيوب (RSS)."""
import re
import sys
import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

CHANNEL_ID = "UC1V2W1fYPuqj0itmMJLGsQA"
FEED = f"https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL_ID}"
ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
UA = "Mozilla/5.0 (compatible; FajrSiteBot/1.0)"
NS = {
    "a": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
    "m": "http://search.yahoo.com/mrss/",
}
MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
          "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
AR_DIGITS = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
MAX_LONG = 6
MAX_SHORTS = 7


def fetch(url, method="GET"):
    req = urllib.request.Request(url, headers={"User-Agent": UA}, method=method)
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read() if method == "GET" else b""


def is_short(vid):
    """الشورتس لها صورة رأسية oar2.jpg، الفيديوهات العادية لا."""
    try:
        fetch(f"https://i.ytimg.com/vi/{vid}/oar2.jpg", method="HEAD")
        return True
    except urllib.error.HTTPError:
        return False
    except Exception:
        return False


def ar_num(n):
    return str(n).translate(AR_DIGITS)


def ar_date(iso):
    d = datetime.strptime(iso[:10], "%Y-%m-%d")
    return f"{ar_num(d.day)} {MONTHS[d.month - 1]} {ar_num(d.year)}"


def esc(t):
    return (t.replace("&", "&amp;").replace("<", "&lt;")
             .replace(">", "&gt;").replace('"', "&quot;"))


def card(v, vertical):
    thumb = (f"https://i.ytimg.com/vi/{v['id']}/oar2.jpg" if vertical
             else f"https://i.ytimg.com/vi/{v['id']}/hq720.jpg")
    return (
        f'      <a class="video reveal" href="https://www.youtube.com/watch?v={v["id"]}" '
        f'target="_blank" rel="noopener">\n'
        f'        <div class="thumb"><img src="{thumb}" alt="{esc(v["title"])}" loading="lazy" width="640" height="360">'
        f'<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span></div>\n'
        f'        <div class="vbody"><h3>{esc(v["title"])}</h3>'
        f'<div class="vmeta"><span>{v["date"]}</span><span>{v["views"]}</span></div></div>\n'
        f'      </a>'
    )


def main():
    root = ET.fromstring(fetch(FEED))
    entries = []
    for e in root.findall("a:entry", NS):
        st = e.find(".//m:statistics", NS)
        views = int(st.get("views")) if st is not None and st.get("views") else 0
        entries.append({
            "id": e.find("yt:videoId", NS).text,
            "title": e.find("a:title", NS).text.strip(),
            "date": ar_date(e.find("a:published", NS).text),
            "views": f"{ar_num(views)} مشاهدة",
        })
    if len(entries) < 5:
        sys.exit("feed returned too few entries; leaving page unchanged")

    longs, shorts = [], []
    for v in entries[:20]:
        if len(longs) >= MAX_LONG and len(shorts) >= MAX_SHORTS:
            break
        if is_short(v["id"]):
            if len(shorts) < MAX_SHORTS:
                shorts.append(v)
        elif len(longs) < MAX_LONG:
            longs.append(v)

    html = INDEX.read_text(encoding="utf-8")
    blocks = {
        "LONG": "\n".join(card(v, False) for v in longs),
        "SHORTS": "\n".join(card(v, True) for v in shorts),
    }
    for name, body in blocks.items():
        pattern = re.compile(
            rf"(<!--{name}:START-->)(.*?)(<!--{name}:END-->)", re.S)
        if not pattern.search(html):
            sys.exit(f"markers for {name} not found in index.html")
        html = pattern.sub(lambda m: f"{m.group(1)}\n{body}\n    {m.group(3)}", html)

    INDEX.write_text(html, encoding="utf-8")
    print(f"ok: {len(longs)} long, {len(shorts)} shorts")


if __name__ == "__main__":
    main()
