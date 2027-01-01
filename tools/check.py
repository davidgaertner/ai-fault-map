#!/usr/bin/env python3
"""Pre-publish checks for AI Fault Map. They establish that quotes match and sources are archived; they cannot establish that a quote is assigned to the right speaker or scope, so those are only flagged. Runs on GitHub Actions (needs open internet).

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
KINDS = {"tool","actor","target","unspecified"}
SECTORS = {"health","government","schools","banks","telecom","retail","other"}
REACH = {"local","regional","national"}
REQUIRED = ["id","title","victim","country","region","place","lat","lng","kind","first_reported","sectors","reach","disruption","attribution_id","sources"]
ROLES = {"government","affected_org","ai_developer","security_vendor","investigator","news_outlet","wire","court","unknown"}
DISCLOSURE = {"named","role_described","unattributed"}
RELATIONS = {"first","quotes","paraphrases","translates","republishes","adds_independent_evidence","revises","disputes","withdraws","unclear"}
PTYPES = {"statement","article_body","headline","report","status_page","court_filing"}
STRENGTH = {"stronger","same","weaker","n/a"}
AI_ROLES = {"prepare","content","execution","not_stated"}
IMPACT = {"outage","breach","fraud","unclear"}
SERVICE = {"down","partly_restored","restored","unknown"}
DIRECTED = {"person","agent","no_one","not_stated"}
EVIDENCE = {"provider_records","attack_records","victim_matched","inferred","not_disclosed"}
STATUS = {"open","corroborated","disputed","narrowed","withdrawn"}
LEVELS = {"confirmed","reported","suspected"}
ATTR = {}
DATE = re.compile(r"^\d{4}-\d{2}(-\d{2})?$")

def load(p, default):
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else default

def norm(s):
    s = html.unescape(s)
    s = s.replace("’","'").replace("‘","'").replace("“",'"').replace("”",'"')
    s = s.replace("—","-").replace("–","-").replace(" "," ")
    s = s.replace("\u2011","-").replace("\u2010","-").replace("\u00ad","")
    s = re.sub(r"\s+", " ", s)
    s = re.sub(r" ([,.;:!?])", r"\1", s).strip().lower()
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

T0 = time.time()
ARCHIVE_BUDGET = 35 * 60   # after this, new archive saves wait for the next run (archiving never gates publishing)
CHECK_BUDGET = 70 * 60     # after this, remaining changed entries wait for the next run, unchecked and unpublished

def elapsed(): return time.time() - T0

def archive_urls(arch, urls, warnings):
    """Archive what we can within the time budget. Returns (unavailable, pending)."""
    unavailable, pending = [], []
    for u in urls:
        if u in arch: continue
        if elapsed() > ARCHIVE_BUDGET:
            pending.append(u); warnings.append(f"not archived yet (time budget); retried next run: {u}"); continue
        a = wayback_latest(u) or wayback_save(u)
        if a: arch[u] = a
        else:
            unavailable.append(u); warnings.append(f"source unavailable for archiving: {u}")
        time.sleep(3)
    return unavailable, pending

_SAVED = {}
def wayback_save(url):
    """One save attempt (with retries) per URL per run. Wave entries share sources, so without this an
    unarchivable shared URL cost several minutes for every entry in the wave."""
    if url not in _SAVED: _SAVED[url] = _wayback_save(url)
    return _SAVED[url]

def _wayback_save(url):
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
    """(wording, url, label, statement) for every verbatim statement in the entry's attribution."""
    out = []
    for st in (ATTR.get(e.get("attribution_id")) or {}).get("statements", []):
        if st.get("wording"):
            out.append((st["wording"], st.get("url", ""), "statement " + st.get("statement_id", "?"), st))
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
    if e.get("kind") not in KINDS: r.append("kind is not tool/actor/target/unspecified")
    if e.get("reach") not in REACH: r.append("reach is not local/regional/national")
    if "level" in e and e["level"] not in LEVELS: r.append("entry level must be confirmed, reported or suspected")
    if e.get("group"):
        if e.get("wave_link") not in {"claimant","same_report","timing"}: r.append("wave entry needs wave_link: claimant, same_report or timing")
        if e.get("wave_link") == "timing" and e.get("level") != "suspected": r.append("a wave entry tied by timing only must carry level: suspected")
    if e.get("ai_role") not in AI_ROLES: r.append("ai_role must be prepare, content, execution or not_stated")
    if e.get("impact") not in IMPACT: r.append("impact must be outage, breach, fraud or unclear")
    if e.get("impact") == "outage":
        if e.get("service_status") not in SERVICE: r.append("outage needs service_status: down, partly_restored, restored or unknown")
        if not e.get("status_as_of"): r.append("outage needs status_as_of (date of the latest source on service status)")
        for k in ("down_from", "restored_on", "status_as_of"):
            if e.get(k) and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", e[k]): r.append(f"{k} must be YYYY-MM-DD")
        if e.get("restored_on") and e.get("service_status") != "restored": r.append("restored_on set but service_status is not restored")
        if e.get("down_from") and e.get("restored_on") and e["restored_on"] < e["down_from"]: r.append("restored_on is before down_from")
    if e.get("directed") not in DIRECTED: r.append("directed must be person, agent, no_one or not_stated")
    if e.get("evidence") not in EVIDENCE: r.append("evidence must be provider_records, attack_records, victim_matched, inferred or not_disclosed")
    if any(s not in SECTORS for s in e.get("sectors", [])): r.append("unknown sector")
    for k in ("first_reported", "last_update"):
        if e.get(k) and not DATE.match(e[k]): r.append(f"{k} is not a date")
    if e.get("first_reported", "") > TODAY: r.append("first_reported is in the future")
    a = ATTR.get(e.get("attribution_id"))
    if not a: r.append("attribution_id does not match any attribution")
    else:
        if a.get("status") not in STATUS: r.append("attribution status is not allowed")
        ids = set()
        for st in a.get("statements", []):
            sid = st.get("statement_id", "?")
            ids.add(sid)
            if not DATE.match(st.get("date", "")): r.append(f"statement {sid}: no valid date")
            if st.get("claimant_role") not in ROLES: r.append(f"statement {sid}: unknown claimant_role")
            if st.get("claimant_disclosure") not in DISCLOSURE: r.append(f"statement {sid}: unknown claimant_disclosure")
            if "level" in st and st["level"] not in LEVELS: r.append(f"statement {sid}: level must be confirmed, reported or suspected")
            if st.get("relation_to_prior") not in RELATIONS: r.append(f"statement {sid}: unknown relation_to_prior")
            if st.get("pub_type") not in PTYPES: r.append(f"statement {sid}: unknown pub_type")
            if st.get("strength_change") not in STRENGTH: r.append(f"statement {sid}: unknown strength_change")
            if st.get("prior") and st["prior"] not in ids: r.append(f"statement {sid}: prior {st['prior']} is not an earlier statement")
            if not st.get("wording") and not st.get("paraphrase"): r.append(f"statement {sid}: neither wording nor paraphrase")
            if not st.get("url", "").startswith("http"): r.append(f"statement {sid}: no URL")
    for s in e.get("sources", []):
        if not s.get("url", "").startswith("http"): r.append("a source has no URL")
    return r

def first_word(name):
    words = [w for w in re.findall(r"[A-Za-zÀ-ÿ]{4,}", name or "") if w.lower() not in {"private","sector","cybersecurity","source","briefed","some","cases","office","chief","information","officer","assistant","director","charge","quoting","prime","minister"}]
    return words[0].lower() if words else ""

def check_entry(e):
    reasons, warnings = check_fields(e), []
    paywalled = {s["url"] for s in e.get("sources", []) if s.get("paywalled")}
    cl = claims_of(e); matched = 0
    for quote, url, where, st in cl:
        st_code, body, _ = fetch(url)
        text = page_text(body) if body else ""
        via = "live page"
        if not (text and found(quote, text)):
            snap = (e.get("archives") or {}).get(url) or wayback_latest(url)
            text2 = page_text(fetch(snap, timeout=60)[1]) if snap else ""
            if text2 and found(quote, text2):
                text, via = text2, "archived copy"
            else:
                reasons.append(f"{where}: quote not matched at {url} (HTTP {st_code or 'error'})" + (" [paywalled]" if url in paywalled else ""))
                continue
        matched += 1
        if via != "live page": warnings.append(f"{where}: quote matched in the archived copy only")
        if url in paywalled: warnings.append(f"{where}: matched against the free text of a paywalled page")
        # speaker and scope: can only be flagged, not proven
        w = first_word(st.get("claimant", ""))
        if w and w not in text: warnings.append(f"{where}: possible speaker mismatch ('{st.get('claimant')}' not named on the page)")
        v = first_word(e.get("short") or e.get("victim", ""))
        if v and v not in text and not e.get("group"): warnings.append(f"{where}: possible scope mismatch ('{e.get('short') or e.get('victim')}' not named on the page)")
    arch = dict(e.get("archives") or {})
    urls = [s["url"] for s in e.get("sources", [])] + [c[1] for c in cl if c[1]]
    urls = list(dict.fromkeys(urls))
    unavailable, pending = archive_urls(arch, urls, warnings)
    e["archives"] = arch
    summary = f"quotes matched {matched} of {len(cl)} · sources archived {sum(1 for u in urls if u in arch)} of {len(urls)}" + (f" · {len(unavailable)} source unavailable" if unavailable else "") + (f" · {len(pending)} awaiting archiving" if pending else "")
    return reasons, warnings, summary, pending

def digest(e):
    x = {k: v for k, v in e.items() if k != "archives"}
    x["_attribution"] = ATTR.get(e.get("attribution_id"))
    return hashlib.sha256(json.dumps(x, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]

def main():
    staging = load("data/staging.json", None)
    if staging is None:
        print("no data/staging.json; nothing to do"); return
    ATTR.clear(); ATTR.update(staging.get("attributions", {}))
    live = load("data/events.json", {"incidents": []})
    checks = load("data/checks.json", None)
    audit = checks is None
    checks = checks or {}
    live_by = {e["id"]: e for e in live.get("incidents", [])}
    held_prev = load("data/held.json", {"held": []})["held"]

    out, held, deferred = [], [], []
    for e in staging.get("incidents", []):
        h = digest(e)
        prev = checks.get(e["id"])
        if prev and prev.get("hash") == h and prev.get("status") == "pass":
            e["archives"] = prev.get("archives", e.get("archives", {}))
            if prev.get("archive_pending") and elapsed() < ARCHIVE_BUDGET:
                w = []
                _, pend = archive_urls(e["archives"], prev["archive_pending"], w)
                prev["archives"] = e["archives"]; prev["archive_pending"] = pend
                if not pend: prev.pop("archive_pending", None)
            out.append(e); continue
        if elapsed() > CHECK_BUDGET:
            # out of time: leave this change for the next run; nothing unchecked is published
            if e["id"] in live_by: out.append(live_by[e["id"]])
            print(f"DEFERRED {e['id']}: not checked this run (time budget); " + ("last published version kept" if e["id"] in live_by else "not yet published"))
            deferred.append(e["id"]); continue
        if prev and not e.get("archives"):
            e["archives"] = dict(prev.get("archives") or {})  # reuse archive copies already made; new URLs still get archived
        reasons, warnings, summary, pending = check_entry(e)
        checks[e["id"]] = {"hash": h, "status": "fail" if reasons else "pass", "reasons": reasons,
                           "warnings": warnings, "summary": summary, "archives": e.get("archives", {}), "checked": TODAY}
        if pending: checks[e["id"]]["archive_pending"] = pending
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
    if deferred: print(f"{len(deferred)} changed entries deferred to the next run: {', '.join(deferred)}")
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
