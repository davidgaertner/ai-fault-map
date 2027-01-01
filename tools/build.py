#!/usr/bin/env python3
"""Regenerate data/ai-fault-map.csv and feed.xml from data/events.json. Run from the repo root."""
import csv, json, datetime
from xml.sax.saxutils import escape

SITE = "https://davidgaertner.github.io/ai-fault-map/"
d = json.load(open("data/events.json"))
inc = d["incidents"]
A = d.get("attributions", {})
def stl(e): return [s for s in (A.get(e.get("attribution_id")) or {}).get("statements", []) if not s.get("only_for") or e["id"] in s["only_for"]]
RANK = {"suspected": 1, "reported": 2, "confirmed": 3}
def level(e):
    best = None
    for s in stl(e):
        l = s.get("level")
        if l and (best is None or RANK[l] > RANK[best]): best = l
    if best and e.get("level") and RANK[e["level"]] < RANK[best]: best = e["level"]
    return best or ""

with open("data/ai-fault-map.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["id", "title", "victim", "country", "region", "place", "lat", "lng", "sectors", "kind",
                "reach", "level", "ai_role", "directed", "evidence", "first_reported", "last_update", "resolved", "impact", "down_from", "service_status", "restored_on", "status_as_of", "attribution_id", "attribution_status",
                "first_claimant", "first_claimant_role", "first_wording", "statements", "disruption", "our_note",
                "unchecked", "sources", "archives", "group"])
    for e in inc:
        ss = stl(e); f0 = ss[0] if ss else {}
        trail = " || ".join(f'{t["statement_id"]} {t["date"]} {t["claimant"]} [{t["claimant_role"]}, {t["claimant_disclosure"]}] {t["pub_type"]}{(' ' + t['level']) if t.get('level') else ''} in {t["publication"]}: ' + (f'"{t["wording"]}"' if t.get("wording") else "paraphrase: " + t.get("paraphrase","")) + f' ({t["relation_to_prior"]}' + (f' {t["prior"]}' if t.get("prior") else "") + f'; strength {t["strength_change"]}) <{t["url"]}>' for t in ss)
        srcs = " || ".join(f'{s["outlet"]}: {s["title"]} ({s.get("date","")}) <{s["url"]}>' + (" [paywalled]" if s.get("paywalled") else "") for s in e.get("sources", []))
        w.writerow([e["id"], e["title"], e["victim"], e["country"], e["region"], e["place"], e["lat"], e["lng"],
                    ";".join(e.get("sectors", [])), e["kind"], e.get("reach",""), level(e), e.get("ai_role",""), e.get("directed",""), e.get("evidence",""), e["first_reported"],
                    e.get("last_update", ""), e.get("resolved", False), e.get("impact",""), e.get("down_from",""), e.get("service_status",""), e.get("restored_on",""), e.get("status_as_of",""), e.get("attribution_id",""),
                    (A.get(e.get("attribution_id")) or {}).get("status",""), f0.get("claimant",""), f0.get("claimant_role",""),
                    f0.get("wording","") or f0.get("paraphrase",""), trail, e.get("disruption", ""), e.get("note", ""),
                    " | ".join(e.get("unchecked", [])), srcs, " | ".join(f"{k} -> {v}" for k, v in (e.get("archives") or {}).items()), e.get("group", "")])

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
    ss = stl(e); f0 = ss[0] if ss else {}
    desc = f'{e["place"]}. {e["disruption"]} First AI claim: {f0.get("claimant","")}' + (f' — "{f0["wording"]}"' if f0.get("wording") else "")
    out += ["<item>", f"<title>{escape(e['title'])}</title>", f"<link>{SITE}#{e['id']}</link>",
            f'<guid isPermaLink="false">{e["id"]}</guid>', f"<pubDate>{rfc822(e['first_reported'])}</pubDate>",
            f"<description>{escape(desc)}</description>", "</item>"]
out.append("</channel></rss>")
open("feed.xml", "w", encoding="utf-8").write("\n".join(out) + "\n")
print(f"{len(inc)} entries -> data/ai-fault-map.csv, feed.xml")
