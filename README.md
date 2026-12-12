# AI Fault Map

A public map of AI-linked attacks that shut down or disrupt public services and private businesses in Canada and the United States. The record starts with the Hugging Face incident (May 2026).

Each attack is marked **confirmed** (an official or the victim says AI), **reported** (a credible outlet) or **suspected** (floated). For each attack, the entry also shows **who said AI was involved, in their words**, what each statement drew on, and how the claim held up.

Statements that rest on the same claim are grouped into one attribution, so the map counts attributions, not articles.

Marker shape shows whether AI was the **tool** (people using AI), the **actor** (agents causing harm), or **unspecified**. Markers pulse when **new** (7 days), are solid while **ongoing**, hollow when **resolved**, and dashed after **90 days with no public update**. Nationwide harms sit in a tray above the map.

- `index.html`, `app.js`, `style.css`: the map (Leaflet + markercluster, vendored in `vendor/`).
- `data/events.json`: the record.
- `reports/latest.md`: the latest weekly report; `reports/YYYY-MM-DD.md` keeps older ones.
- `RUNBOOK.md`: how the daily update works.

Basemap © OpenStreetMap contributors (standard tiles, used under the OSMF tile usage policy).
