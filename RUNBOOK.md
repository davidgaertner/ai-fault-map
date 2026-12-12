# Daily update runbook

Runs each morning before 6:30 AM Eastern. Everything publishes without approval.

## 1. Search
Search in this order:
1. **Attack first.** Look for new breaches and outages without AI terms: victim, service and sector names with "unauthorized access", "incident update", "breach notice", "cyberattack", "outage", "systems offline" (French: "accès non autorisé", "cyberattaque", "incident de sécurité", "panne"). Also check new SEC Form 8-K filings under Item 1.05 (Material Cybersecurity Incidents), and 8-K/A updates to them, via EDGAR full-text search (https://www.sec.gov/edgar/search/, form 8-K, phrase "Item 1.05"). Cite a filing as the company's formal account (source `type: "victim"`); if the filing itself mentions AI, quote it as a statement with `pub_type: "report"` and `claimant_role: "affected_org"`.
2. **Then AI.** For each attack found, and each attack already on the map, search the same name with AI terms ("AI-assisted", "AI-enabled", "artificial intelligence", "agentic", "deepfake", "voice cloning", "prompt injection"; French: "intelligence artificielle", "IA"). Add an entry only when someone has publicly linked that attack to AI.
3. **Then broad AI searches** across the sources below, to catch claims the first two steps missed.
Keep the victim's own disclosure of what happened as a source, and record the AI claim as its own statement, even when they come from different speakers.

Look for new or updated incidents since the last `updated` date in `data/events.json`:
- Government: Canadian Centre for Cyber Security, Government of Canada news, CISA, privacy commissioners, provincial and state breach notices, HHS breach portal.
- Canadian news: CBC, The Globe and Mail, The Logic, BNN Bloomberg, BleepingComputer, The Record.
- French-language (search in French, e.g. "cyberattaque", "intelligence artificielle", "incident de confidentialité"): Radio-Canada, La Presse, Le Devoir, La Presse Canadienne, Le Journal de Montréal, regional Quebec outlets, and the Commission d'accès à l'information du Québec. Tag French sources `lang: "fr"`; quote them in French.
- US national: AP, Reuters, NYT, Washington Post, NPR, CNN, NBC, Bloomberg, WIRED.
- Sector press: StateScoop, GovTech, Cybersecurity Dive, Healthcare Dive, K-12 Dive, The Register.
- Local news via search (cities, hospitals, school districts, utilities).
- Security-firm reports: tag source `type: "security-firm"`.
- Charging documents: when an attack on the map (or one being added) reaches an indictment, criminal complaint, SEC complaint or plea, read the document itself (or the prosecutors' release when the document is not public) for what it says AI did. Add it as a statement (`claimant_role: "government"` or `"court"`, `pub_type: "court_filing"` for the document, `"statement"` for a release), update `ai_role` and `role_note`, and note that charges are allegations. `evidence` stays `not_disclosed` until the evidence itself is public (e.g. exhibits or trial record). Fraud against individuals stays out of scope.
- AI providers' threat reports (Google Threat Intelligence Group, OpenAI "Disrupting malicious uses of AI", Anthropic threat reports, Microsoft Threat Intelligence when it reports on its own AI services): check for new reports. Cite one only when it names a specific attack on the map (or one being added); tag the source `type: "ai-provider"`, add a statement (`claimant_role: "ai_developer"`, `relation_to_prior: "adds_independent_evidence"` if it brings its own evidence), and set `evidence: "provider_records"` with an `evidence_note` saying what the provider saw. The card adds the caveat that a provider sees its own platform, not the victim's systems. A report that names no victim is a lead only.
- Lead sources (for finding attacks only, never cited): hackingincidents.ai (data file https://hackingincidents.ai/incidents.json; check entries added or updated since the last run, CA/US only), the AI Incident Database (https://incidentdatabase.ai, new incidents and its monthly roundups), OpenAttacks (https://openattacks.ai/catalog/), MITRE ATLAS case studies (https://atlas.mitre.org/; real-world incidents only, never its demonstrations), the MIT AI Incident Tracker (https://airisk.mit.edu/ai-incident-tracker; broader than attacks, so keep only attacks), Justice Department and US Attorneys' press releases (https://www.justice.gov/news) and SEC litigation and enforcement releases (https://www.sec.gov/enforcement-litigation), and FBI IC3 public service announcements and industry alerts (https://www.ic3.gov/PSA, https://www.ic3.gov/CSA). An IC3 alert describes a campaign, not victims: it leads to an entry only when a named organization confirms it was hit, and alerts about fraud against individuals are out of scope. Two catalogues citing the same report are one source, not corroboration. Follow each lead back to the original statement that first named AI (company notice, agency statement, court filing, security-firm or provider report) and quote, link and archive that. If the original can't be found or read, do not add the entry; list it in the Friday report under "Leads not yet sourced". Never put a tracker in `sources` or a statement `url`, and never take a tracker's grade (Confirmed/Strong/Suspected) as ours: set `level`, `ai_role` and `evidence` from the original statement.

## 2. What qualifies and how to record it
- An attack (or harm caused by AI agents acting on their own, even with no intent to attack, or an attack on an AI system such as prompt injection against a company's chatbot) that disrupts or breaches a public service, institution or business in Canada or the US, on or after 12 May 2026, where someone has publicly linked it to AI. Never attribute AI ourselves.
- One incident = one entry. A wave that hits many organizations gets one entry per organization, sharing a `group` id and `group_title`.
- Give each statement a `level`: `confirmed` when an official or the victim, on the record, says AI was used; `reported` when a credible outlet says so citing investigators or security firms; `suspected` when AI is only floated. Leave `level` off a statement that makes no AI claim of its own (for example, a comment on AI in general). The entry shows the strongest level reached so far. An entry can carry its own lower `level` and a `level_note` when the shared claim doesn't clearly cover it. Quote hedges exactly whatever the level.
- Every entry points to an `attribution_id`. Attributions live in the top-level `attributions` object: `{status, status_note, statements: [...]}`.
  - `status`: `open` (no independent evidence published), `corroborated`, `disputed`, `narrowed`, `withdrawn`.
  - Each statement: `statement_id`, `date`, `claimant`, `claimant_role` (`government`, `affected_org`, `ai_developer`, `security_vendor`, `investigator`, `news_outlet`, `wire`, `court`, `unknown`), `claimant_disclosure` (`named`, `role_described`, `unattributed`), `publication`, `pub_type` (`statement`, `article_body`, `headline`, `report`, `status_page`, `court_filing`), `wording` (verbatim, original language) or `paraphrase` (when we cannot quote), `lang`, optional `translation`, `relation_to_prior` (`first`, `quotes`, `paraphrases`, `translates`, `republishes`, `adds_independent_evidence`, `revises`, `disputes`, `withdraws`, `unclear`), `prior` (statement_id it draws on), `strength_change` (`stronger`, `same`, `weaker`, `n/a`), `basis_disclosed`, `hedged`, `url`, optional `note`.
  - Count attributions, not articles: a new article repeating a known claim is a new statement in the same attribution, with the right relation. A new attribution exists only when a claim does not draw on an existing one.
  - Keep hedges in `wording`. Mark headlines as headlines. Mark `stronger` when the wording goes beyond its source without new evidence.
  - An AI developer naming its own models is `revises`, not `adds_independent_evidence`.
  - Never delete statements. A retraction is a new statement with `withdraws`.
- `ai_role` (required): the narrowest stage the sources support: `prepare` (recon, writing tools or lures beforehand), `content` (AI-made phishing, fake voices or video delivered to victims), `execution` (AI used while the attack ran), `not_stated` (default when no source says). Optional `role_note`: one sentence, sources' words in quotes.
- `evidence` (required): what has been made public: `provider_records` (the AI provider's own records), `attack_records` (attack logs or recovered tools showing AI use), `victim_matched` (victim's records matched to AI output), `inferred` (speed or style only), `not_disclosed` (default). Optional `evidence_note`: what exactly was shown. Never infer either field ourselves; update them when a new statement adds detail. Neither changes `level`.
- Out of scope: AI fraud against individuals (voice-clone calls, romance scams, one-to-one impersonation) with no service, institution or business disrupted. Don't add these as entries. Fraud against an organization (e.g. a deepfaked CEO call to a company's finance team) stays in scope.
- `kind`: `tool` (people used AI to attack), `actor` (AI agents caused the harm on their own), `target` (an AI system was attacked, e.g. prompt injection against a company's chatbot or AI assistant, and a real service or business was disrupted or breached), or `unspecified` (AI named, role not explained). For `target` entries, set `ai_role` to `not_stated` unless AI was also used by the attacker. Never add lab demonstrations, red-team exercises, bug-bounty proofs of concept or MITRE ATLAS case studies that are controlled demonstrations; only real incidents with a named victim.
- `reach`: `local`, `regional`, or `national`. National entries go in the tray; `lat`/`lng` still give headquarters. Optional `short` label.
- `sectors`: one or more of `health`, `government`, `schools`, `banks`, `telecom`, `retail`, `other`.
- `resolved: true` only when an outcome is reported (service restored, case closed). Silence is not resolution; the map shows 90 quiet days separately.
- Merge duplicate stories into `sources`. Tag French sources `lang: "fr"`. Paywalled: log from headline and free coverage, `paywalled: true`.
- Things looked at and rejected go in `excluded` with a reason.
- A source title you could not see on the page (for example, read from the URL) gets `title_unmatched` with a one-line reason; the site flags it.
- `status_note` adds what the status alone doesn't say (what is still unexplained, who has or hasn't spoken). Don't open it by restating the status.
- Corrections come from two routes: GitHub issues, and the Google Form "AI Fault Map: send a correction" (form id 1JIv7ZdHqwdOipq6hl0pCJv4iR64pZw2vaXBolDCiAcw, owned by the maintainer, private). Its responses land in the private Google Sheet "AI Fault Map: send a correction (Responses)" (spreadsheet id 1p3zxLl6M80M8E1jU_kkvv5CvtREIwL3M_uCtUXikRf4, tab "Form Responses 1"); read it with the Google Sheets connector. Find columns by their header text (Timestamp, "Which entry?", "What's wrong or missing?", "Link to your source"), not by position, since the form's question order can change. Check each correction against sources, update the entry, add a statement if the claim changed. Never copy a submitter's name or contact details into the repo or the report.

## Published national totals (data/baseline.json)
- On Fridays, before the report, check each series' `watch` links (and the `watch_candidates`) for a newer release: CSE/Cyber Centre annual report (usually June), IC3 Internet Crime Report (usually April), and any candidate that starts publishing a comparable count.
- A new figure goes at the top of that series' `history` with `period`, `period_label`, `value`, `figure`, `detail`, `source` (with page or section), `url`, `published`, and `added` (today). Never overwrite or delete an older figure. If the definition changed, say how in `detail`.
- The Canadian Anti-Fraud Centre is a watch candidate: if it publishes an AI-linked fraud count, add it as a new series with `ai_specific: true` and its definition quoted.
- Add a new series only for a national, recurring, published count. Set `ai_specific: true` only when the publisher itself counts AI (quote its definition). Never compute an AI share from these totals.
- Quote figures exactly as the publisher gives them; verify against the primary document, not a news story.
- The Friday report lists any new or changed figure under "National totals", with link. If nothing changed, say "No new national totals."

## 3. Publish (through the automatic checks)
- Write the full proposed record to `data/staging.json`, never to `data/events.json` directly. Set `updated` to today. Commit to `main` and push.
- The push starts the GitHub Action "Check and publish" (`tools/check.py`). For each new or changed entry it checks required fields and allowed values, that coordinates fall inside the country, that every statement's `wording` appears verbatim at its URL or in a Wayback copy, and that every source has an archived copy. Passing entries go to `data/events.json` with their archive links. A failing new entry stays out; a failing change keeps the last published version. Failures are written to `data/held.json` with reasons. No human approval is involved.
- Quote exactly. `wording` must appear word for word on the page at `url`; otherwise use `paraphrase`. A paywalled page is checked against whatever text it serves. The checks report quote matched / source archived / source unavailable, and flag possible speaker or scope mismatches (claimant or organization not named on the page). Those flags do not block publication; list them in the Friday report.
- The Action also runs `tools/build.py` (CSV and RSS).
- `data/baseline.json` holds the "For scale" counts. Update it only when a newer public count is published (CSE annual report, FBI IC3 report, OPC or CAI annual reports), with period, caveat and link. Never compute an AI share from counts that do not cover the same period.
- If you change `app.js` or `style.css`, bump the `?v=` number on them in `index.html` and `method.html`.

## 4. Fridays: weekly report
- Write `reports/YYYY-MM-DD.md` and copy it to `reports/latest.md`:
  - Map link: https://davidgaertner.github.io/ai-fault-map/
  - Biggest stories this week (3 to 5, one line each, saying who made the AI claim and in what words).
  - Everything added or updated this week.
  - Statements added this week, with relations: anything that adds independent evidence, disputes, withdraws, or rewords a claim more strongly.
  - Paywalled stories to check (with links).
  - New corrections since last Friday: open GitHub issues, plus new rows in the correction form's responses Sheet (by timestamp). For each, say what it asked and what was done. If the Sheet can't be reached, say so.
  - Leads not yet sourced: tracker leads whose original statement could not be found, with the tracker link.
  - Held entries from `data/held.json`, with reasons.
  - Speaker or scope flags from `data/checks.json` warnings.
  - National totals: any new figure added to data/baseline.json this week (or "No new national totals").
  - Tally: affected places, distinct AI attributions, public statements; who first made each claim; Canada vs US.
- Post the same report in the project thread.
