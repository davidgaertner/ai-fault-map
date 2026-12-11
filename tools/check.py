#!/usr/bin/env python3
"""Pre-publish checks for AI Fault Map. Runs on GitHub Actions (needs open internet).

Reads data/staging.json (what the daily run proposes) and data/events.json (what is live).
For every new or changed entry it checks:
  1. required fields, allowed values, dates, and that the coordinates fall inside the country
  2. every quoted AI claim (ai_claim.quote, and quoted passages in claim-trail items)
     appears verbatim in the text at its URL, or in a Wayback Machine copy of it
  3. every source URL has an archived copy (Wayback Machine), stored in entry["archives"]
Entries that pass are published to data/events.json. A failing new entry stays out; a
failing changed entry keeps its last published version. Failures go to data/held.json
with reasons. Results are kept in data/checks.json so unchanged entries are not re-fetched.

The first run (no data/checks.json yet) is an audit: entries already live stay live even
if they fail, and their failures are reported in data/held.json.
"""
import datetime, hashlib, html, json, os, re, sys, time, urllib.parse, urllib.request

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36 ai-fault-map-checks"
TODAY = datetime.date.today().isoformat()
CA_REGIONS = {"AB","BC","MB","NB","NL","NS","NT","NU","ON","PE","QC","SK","YT"}
US_REGIONS = {"AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","PR"}
BOUNDS = {"CA": (41.6, 83.2, -141.1, -52.5), "US": (17.8, 71.5, -179.2, -65.0)}
LEVELS = {"confirmed","reported","suspected"}
TRAIL_LEVELS = LEVELS | {"withdrawn"}
KINDS = {"tool","actor","unspecified"}
SECTORS = {"health","government","schools","banks","telecom","retail","other"}
REACH = {"local","regional","national"}
REQUIRED = ["id","title","victim","country","region","place","lat","lng","kind","confidence","first_reported","sectors","reach","disruption","ai_claim","sources","trail"]
DATE = re.compile(r"^\d{4}-\d{2}(-\d{2})?$")

def load(p, default):
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else default

def norm(s):
    s = html.unescape(s)
    s = s.replace("’","'").replace("‘","'").replace("“",'"').replace("”",'"')
    s = s.replace("—","-").replace("–","-").replace(" "," ")
    s = re.sub(r"\s+", " ", s).strip().lower()
    return s

def page_text(raw):
    raw = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", raw)
    raw = re.sub(r"(?s)<[^>]+>", " ", raw)
    return norm(raw)

_cache = {}
def fetch(url, timeout=30):
    if url in _cache: return _cache[url]
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            body = r.read(4_000_000).decode(r.headers.get_content_charset() or "utf-8", "replace")
            _cache[url] = (r.status, body, r.geturl())
    except Exception as e:
        _cache[url] = (getattr(e, "code", 0) or 0, "", str(e)[:120])
    return _cache[url]

def wayback_latest(url):
    st, body, _ = fetch("https://archive.org/wayback/available?url=" + urllib.parse.quote(url, safe=""))
    try:
        snap = json.loads(body)["archived_snapshots"]["closest"]
        if snap.get("available"): return snap["url"].replace("http://", "https://", 1)
    except Exception:
        pass
    return None

def wayback_save(url):
    for attempt in range(3):
        a = _save_once(url)
        if a: return a
        time.sleep(20 * (attempt + 1))
    return None

def _save_once(url):
    try:
        req = urllib.request.Request("https://web.archive.org/save/" + url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=90) as r:
            loc = r.headers.get("Content-Location") or ""
            if loc.startswith("/web/"): return "https://web.archive.org" + loc
            if "/web/" in r.geturl(): return r.geturl()
    except Exception:
        pass
    time.sleep(8)
    return wayback_latest(url)

def quoted_bits(text):
    """Passages inside double quotes, long enough to be a real quotation."""
    return [m for m in re.findall(r'["“]([^"“”]{8,})["”]', text or "") if len(m.split()) >= 2]

def claims_of(e):
    out = []
    c = e.get("ai_claim") or {}
    if c.get("quote"): out.append((c["quote"], c.get("url", ""), "AI claim"))
    for t in e.get("trail", []):
        for q in quoted_bits(t.get("said", "")):
            out.append((q, t.get("url", ""), "claim trail " + t.get("date", "")))
    return out

def found(quote, text):
    parts = [norm(p).strip(" .,;:") for p in re.split(r"\.\.\.|…", quote)]
    return all(p and p in text for p in parts)

def check_fields(e):
    r = []
    for k in REQUIRED:
        if k not in e or e[k] in ("", None, []): r.append(f"missing field: {k}")
    if e.get("country") not in BOUNDS: r.append("country must be CA or US")
    else:
        regions = CA_REGIONS if e["country"] == "CA" else US_REGIONS
        if e.get("region") not in regions: r.append(f"region {e.get('region')} is not in {e['country']}")
        try:
            lat, lng = float(e["lat"]), float(e["lng"])
            a, b, c, d = BOUNDS[e["country"]]
            if not (a <= lat <= b and c <= lng <= d): r.append("coordinates fall outside the country")
        except Exception:
            r.append("coordinates are not numbers")
    if e.get("kind") not in KINDS: r.append("kind is not tool/actor/unspecified")
    if e.get("confidence") not in LEVELS: r.append("confidence is not confirmed/reported/suspected")
    if e.get("reach") not in REACH: r.append("reach is not local/regional/national")
    if any(s not in SECTORS for s in e.get("sectors", [])): r.append("unknown sector")
    for k in ("first_reported", "last_update"):
        if e.get(k) and not DATE.match(e[k]): r.append(f"{k} is not a date")
    if e.get("first_reported", "") > TODAY: r.append("first_reported is in the future")
    for t in e.get("trail", []):
        if t.get("level") not in TRAIL_LEVELS: r.append("trail item has an unknown level")
        if not DATE.match(t.get("date", "")): r.append("trail item has no valid date")
    if e.get("trail") and e["trail"][-1].get("level") not in (e.get("confidence"), "withdrawn"):
        r.append("confidence does not match the latest claim-trail level")
    for s in e.get("sources", []):
        if not s.get("url", "").startswith("http"): r.append("a source has no URL")
    return r

def check_entry(e):
    reasons, warnings = check_fields(e), []
    paywalled = {s["url"] for s in e.get("sources", []) if s.get("paywalled")}
    # 1. verbatim claims
    for quote, url, where in claims_of(e):
        if not url:
            reasons.append(f"{where}: quote has no URL"); continue
        st, body, _ = fetch(url)
        if body and found(quote, page_text(body)):
            if url in paywalled: warnings.append(f"{where}: verified against the free text of a paywalled page")
            continue
        snap = (e.get("archives") or {}).get(url) or wayback_latest(url)
        if snap:
            st2, body2, _ = fetch(snap, timeout=60)
            if body2 and found(quote, page_text(body2)):
                warnings.append(f"{where}: verified against the archived copy (live page HTTP {st or 'error'})")
                continue
        reasons.append(f"{where}: quote not found verbatim at {url} (HTTP {st or 'error'})" + (" [paywalled]" if url in paywalled else ""))
    # 2. archives
    arch = dict(e.get("archives") or {})
    urls = [s["url"] for s in e.get("sources", [])] + [c[1] for c in claims_of(e) if c[1]]
    for u in dict.fromkeys(urls):
        if u in arch: continue
        a = wayback_latest(u) or wayback_save(u)
        if a: arch[u] = a
        else: reasons.append(f"no archived copy could be made of {u}")
        time.sleep(3)
    e["archives"] = arch
    return reasons, warnings

def digest(e):
    x = {k: v for k, v in e.items() if k != "archives"}
    return hashlib.sha256(json.dumps(x, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]

def main():
    staging = load("data/staging.json", None)
    if staging is None:
        print("no data/staging.json; nothing to do"); return
    live = load("data/events.json", {"incidents": []})
    checks = load("data/checks.json", None)
    audit = checks is None
    checks = checks or {}
    live_by = {e["id"]: e for e in live.get("incidents", [])}
    held_prev = load("data/held.json", {"held": []})["held"]

    out, held = [], []
    for e in staging.get("incidents", []):
        h = digest(e)
        prev = checks.get(e["id"])
        if prev and prev.get("hash") == h and prev.get("status") == "pass":
            e["archives"] = prev.get("archives", e.get("archives", {}))
            out.append(e); continue
        reasons, warnings = check_entry(e)
        checks[e["id"]] = {"hash": h, "status": "fail" if reasons else "pass", "reasons": reasons,
                           "warnings": warnings, "archives": e.get("archives", {}), "checked": TODAY}
        if not reasons:
            out.append(e); continue
        was_live = e["id"] in live_by
        if audit and was_live:
            out.append(e); action = "kept live (first audit)"
        elif was_live:
            out.append(live_by[e["id"]]); action = "change held; last published version kept"
        else:
            action = "new entry held"
        held.append({"id": e["id"], "title": e.get("title", ""), "date": TODAY, "action": action, "reasons": reasons})
        print(f"FAIL {e['id']}: {action}\n  - " + "\n  - ".join(reasons))

    ids = {e["id"] for e in staging.get("incidents", [])}
    for k in list(checks):
        if k not in ids: checks.pop(k)
    # keep earlier holds that are still unresolved, replacing any for re-checked ids
    held_ids = {x["id"] for x in held}
    held += [x for x in held_prev if x["id"] in ids and x["id"] not in held_ids and checks.get(x["id"], {}).get("status") == "fail"]

    pub = dict(staging); pub["incidents"] = out
    json.dump(pub, open("data/events.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    json.dump(checks, open("data/checks.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    json.dump({"updated": TODAY, "held": held}, open("data/held.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    n_pass = sum(1 for v in checks.values() if v["status"] == "pass")
    print(f"{n_pass} pass, {len(checks) - n_pass} fail, {len(held)} held; published {len(out)} entries" + (" (audit run)" if audit else ""))

if __name__ == "__main__":
    main()
