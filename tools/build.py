#!/usr/bin/env python3
"""Regenerate data/ai-fault-map.csv and feed.xml from data/events.json. Run from the repo root."""
import csv, json, datetime
from xml.sax.saxutils import escape

SITE = "https://davidgaertner.github.io/ai-fault-map/"
d = json.load(open("data/events.json"))
inc = d["incidents"]

with open("data/ai-fault-map.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["id", "title", "victim", "country", "region", "place", "lat", "lng", "sectors", "kind",
                "confidence", "first_reported", "last_update", "resolved", "ai_claim_who", "ai_claim_quote",
                "ai_claim_url", "claim_trail", "disruption", "our_note", "unchecked", "sources", "group"])
    for e in inc:
        c = e.get("ai_claim") or {}
        trail = " || ".join(f'{t["date"]} [{t["level"]}] {t["who"]}: {t["said"]} <{t.get("url","")}>' for t in e.get("trail", []))
        srcs = " || ".join(f'{s["outlet"]}: {s["title"]} ({s.get("date","")}) <{s["url"]}>' + (" [paywalled]" if s.get("paywalled") else "") for s in e.get("sources", []))
        w.writerow([e["id"], e["title"], e["victim"], e["country"], e["region"], e["place"], e["lat"], e["lng"],
                    ";".join(e.get("sectors", [])), e["kind"], e["confidence"], e["first_reported"],
                    e.get("last_update", ""), e.get("resolved", False), c.get("who", ""), c.get("quote", ""),
                    c.get("url", ""), trail, e.get("disruption", ""), e.get("note", ""),
                    " | ".join(e.get("unchecked", [])), srcs, e.get("group", "")])

def rfc822(s):
    parts = (s + "-01-01").split("-")[:3]
    dt = datetime.datetime(int(parts[0]), int(parts[1]), int(parts[2]), 11, 0, tzinfo=datetime.timezone.utc)
    return dt.strftime("%a, %d %b %Y %H:%M:%S +0000")

items = sorted(inc, key=lambda e: e["first_reported"], reverse=True)[:50]
out = ['<?xml version="1.0" encoding="UTF-8"?>', '<rss version="2.0"><channel>',
       "<title>AI Fault Map</title>", f"<link>{SITE}</link>",
       "<description>New entries: AI-linked attacks on public and private services in Canada and the United States, as reported.</description>",
       f"<lastBuildDate>{rfc822(d['updated'])}</lastBuildDate>"]
for e in items:
    c = e.get("ai_claim") or {}
    desc = f'{e["place"]}. {e["disruption"]} AI claim ({e["confidence"]}): {c.get("who","")}' + (f' — "{c["quote"]}"' if c.get("quote") else "")
    out += ["<item>", f"<title>{escape(e['title'])}</title>", f"<link>{SITE}#{e['id']}</link>",
            f'<guid isPermaLink="false">{e["id"]}</guid>', f"<pubDate>{rfc822(e['first_reported'])}</pubDate>",
            f"<description>{escape(desc)}</description>", "</item>"]
out.append("</channel></rss>")
open("feed.xml", "w", encoding="utf-8").write("\n".join(out) + "\n")
print(f"{len(inc)} entries -> data/ai-fault-map.csv, feed.xml")
