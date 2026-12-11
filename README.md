# AI Fault Map

A public map of AI-linked attacks that shut down or disrupt public services and private businesses in Canada and the United States. The record starts with the Hugging Face incident (May 2026).

Each entry records **who says AI was involved, in their words**, and marks how strong that claim is:

- **Confirmed**: an official or the victim says AI was used.
- **Reported**: a credible outlet says so, citing investigators or security firms.
- **Suspected**: AI has been floated, not established.

Marker shape shows whether AI was the **tool** (people using AI), the **actor** (agents causing harm), or **unspecified**. Markers pulse when **new** (7 days), are solid while **ongoing**, and fade to rings when **historical** (resolved, or 90 days quiet).

- `index.html`, `app.js`, `style.css`: the map (Leaflet + markercluster, vendored in `vendor/`).
- `data/events.json`: the record.
- `reports/latest.md`: the latest weekly report; `reports/YYYY-MM-DD.md` keeps older ones.
- `RUNBOOK.md`: how the daily update works.

Basemap © OpenStreetMap contributors (standard tiles, used under the OSMF tile usage policy).
