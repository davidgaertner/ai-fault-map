# Daily update runbook

Runs each morning before 6:30 AM Eastern. Everything publishes without approval.

## 1. Search
Look for new or updated incidents since the last `updated` date in `data/events.json`:
- Government: Canadian Centre for Cyber Security, Government of Canada news, CISA, privacy commissioners, provincial and state breach notices, HHS breach portal.
- Canadian news: CBC, The Globe and Mail, La Presse, The Logic, BNN Bloomberg, BleepingComputer, The Record.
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
- `sectors`: one or more of `health`, `government` (cities and governments), `schools`, `banks` (banks and payments), `telecom`, `retail`, `other`.
- `trail`: dated list of `{date, who, said, level, url}`. Add a new trail item whenever a source states, firms up, softens, or walks back the AI link. Use level `withdrawn` when the AI claim is retracted. Keep `confidence` and `ai_claim` matching the latest trail item. Never delete old trail items.
- Corrections from GitHub issues: check them against sources, fix the entry, add a trail item if the AI claim changed, and close the issue with a note.

## 3. Publish
- Set `updated` to today. Validate the JSON. Run `python3 tools/build.py` to regenerate `data/ai-fault-map.csv` and `feed.xml`. Commit to `main` and push.
- If you change `app.js` or `style.css`, bump the `?v=` number on them in `index.html` and `method.html`.

## 4. Fridays: weekly report
- Write `reports/YYYY-MM-DD.md` and copy it to `reports/latest.md`:
  - Map link: https://davidgaertner.github.io/ai-fault-map/
  - Biggest stories this week (3 to 5, one line each, with confidence level).
  - Everything added or updated this week.
  - Claim level changes this week (from the trails): firmed up, softened, walked back.
  - Paywalled stories to check (with links).
  - Open GitHub issues (corrections).
  - Tally: distinct claims (confirmed / reported / suspected, a wave on one attribution counts once) and places, Canada vs US.
- Post the same report in the project thread.
