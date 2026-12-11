# Daily update runbook

Runs each morning before 6:30 AM Eastern. Everything publishes without approval.

## 1. Search
Look for new or updated incidents since the last `updated` date in `data/events.json`:
- Government: Canadian Centre for Cyber Security, Government of Canada news, CISA, privacy commissioners, provincial and state breach notices, HHS breach portal.
- Canadian news: CBC, The Globe and Mail, The Logic, BNN Bloomberg, BleepingComputer, The Record.
- French-language (search in French, e.g. "cyberattaque", "intelligence artificielle", "incident de confidentialité"): Radio-Canada, La Presse, Le Devoir, La Presse Canadienne, Le Journal de Montréal, regional Quebec outlets, and the Commission d'accès à l'information du Québec. Tag French sources `lang: "fr"`; quote them in French.
- US national: AP, Reuters, NYT, Washington Post, NPR, CNN, NBC, Bloomberg, WIRED.
- Sector press: StateScoop, GovTech, Cybersecurity Dive, Healthcare Dive, K-12 Dive, The Register.
- Local news via search (cities, hospitals, school districts, utilities).
- Security-firm reports: tag source `type: "security-firm"`.

## 2. What qualifies
- An attack (or harm caused by AI agents acting on their own, even with no intent to attack) that disrupts or breaches a public service, institution or business in Canada or the US, on or after 12 May 2026.
- Someone (news or government) must link it to AI. Never attribute AI ourselves.
- `confidence`: `confirmed` (official or victim says AI), `reported` (credible outlet, citing investigators or security firms), `suspected` (AI floated).
- `kind`: `tool`, `actor`, or `unspecified` when the role of AI is not said.
- Quote the AI claim verbatim in `ai_claim.quote` with `who` and `url`. Put interpretation only in `note`. List open questions in `unchecked`.
- One incident = one entry; merge duplicate stories into its `sources`. A multi-site wave gets one entry per site sharing a `group` id. Entries in a group that rest on the same attribution must carry the identical `ai_claim` (who and quote) and `confidence`: the map counts them as one claim. If a site in the wave gets its own, different attribution, give it its own `ai_claim`, and it counts separately.
- Place markers at the victim's headquarters unless a better location is reported; say so in `unchecked` if unsure.
- Paywalled: log from headline and free coverage, set `paywalled: true`, add to the weekly report's check list.
- Update `last_update` when a story develops; set `resolved: true` when service is restored and the story has closed.
- Things looked at and rejected go in `excluded` with a reason.
- `reach`: `local` (one site or city), `regional` (a province or state), or `national` (harm across the country). National entries are shown in the nationwide tray, not as a pin; `lat`/`lng` still give headquarters. Optional `short`: a short label for the tray chip.
- `sectors`: one or more of `health`, `government` (cities and governments), `schools`, `banks` (banks and payments), `telecom`, `retail`, `other`.
- `trail`: dated list of `{date, who, said, level, url}`. Add a new trail item whenever a source states, firms up, softens, or walks back the AI link. Use level `withdrawn` when the AI claim is retracted. Keep `confidence` and `ai_claim` matching the latest trail item. Never delete old trail items.
- Corrections from GitHub issues: check them against sources, fix the entry, add a trail item if the AI claim changed, and close the issue with a note.

## 3. Publish (through the automatic checks)
- Write the full proposed record to `data/staging.json`, never to `data/events.json` directly. Set `updated` to today. Commit to `main` and push.
- The push starts the GitHub Action "Check and publish" (`tools/check.py`). For each new or changed entry it checks required fields and allowed values, that coordinates fall inside the country, that every quoted AI claim (and every quoted passage in the claim trail) appears verbatim at its URL or in a Wayback copy, and that every source has an archived copy. Passing entries go to `data/events.json` with their archive links. A failing new entry stays out; a failing change keeps the last published version. Failures are written to `data/held.json` with reasons. No human approval is involved.
- Quote exactly. Put only words that appear on the page inside quotation marks; paraphrase outside them. A paywalled page is checked against whatever text it serves, and the check notes that.
- The Action also runs `tools/build.py` (CSV and RSS).
- `data/baseline.json` holds the "For scale" counts. Update it only when a newer public count is published (CSE annual report, FBI IC3 report, OPC or CAI annual reports), with period, caveat and link. Never compute an AI share from counts that do not cover the same period.
- If you change `app.js` or `style.css`, bump the `?v=` number on them in `index.html` and `method.html`.

## 4. Fridays: weekly report
- Write `reports/YYYY-MM-DD.md` and copy it to `reports/latest.md`:
  - Map link: https://davidgaertner.github.io/ai-fault-map/
  - Biggest stories this week (3 to 5, one line each, with confidence level).
  - Everything added or updated this week.
  - Claim level changes this week (from the trails): firmed up, softened, walked back.
  - Paywalled stories to check (with links).
  - Open GitHub issues (corrections).
  - Held entries from `data/held.json`, with reasons.
  - Tally: distinct claims (confirmed / reported / suspected, a wave on one attribution counts once) and places, Canada vs US.
- Post the same report in the project thread.
