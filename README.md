# NoWait Eats, Portland

A restaurant finder that matches mood, budget and time, and says plainly what it does not know. `START HERE.txt` explains how to run it. `INTEGRATIONS.md` lists what still needs an outside agreement.

## Files

| File | Purpose |
|---|---|
| `catalog.py` | Source for the 55 checked branches: hours, holiday closures, menus by meal, vibes with evidence, positions. Writes `data/restaurants.json`, `data.js`, `Portland.csv` |
| `tools/places.py` | Builds `data/places.json` (2,197 places, with neighborhoods) from OpenStreetMap and the name-suggestion-index chain list. Queries are at the top of the file |
| `core.js` | All decision rules: dates, holidays, hours, freshness, meal-aware prices, reading a request, matching, waits, votes |
| `app.js`, `index.html`, `styles.css` | The page |
| `Live.py` | Live server, standard library only. Reads restaurants' pages, remembers the last good facts in `state/` |
| `host.html` | Page where a participating restaurant posts its wait |
| `build.py` | Writes `NoWait-Eats.html` (one offline file) and `site/` (safe to host) |
| `tests/` | Automated checks. `research/` holds the original spec and before/after screenshots |

Hours format: Sunday first, `x` closed, commas split shifts, numbers above 24 run past midnight.

## After any change

```sh
python3 catalog.py        # when restaurant data changed
python3 build.py
node --test tests/core.test.js
python3 tests/test_data.py
python3 tests/test_live.py
node tests/ui.cjs         # these four need Playwright and Chromium. BROWSER=webkit uses Safari's engine
node tests/offline.cjs
node tests/live.cjs
node tests/link.cjs
python3 Live.py --check   # reads the real sites once and reports what changed
```

GitHub runs these same tests on every push, in Chromium and in WebKit (`.github/workflows/test.yml`).

Restart `Live.py` after a build. Node 18+ is needed for tests only. Set `CHROME` to use a specific browser.

## Rules the app keeps

- A failed read never replaces good data. The last good value stays, with its age and the reason.
- An unreadable page flags the branch as "Check hours" until a later read succeeds. An outage does not clear the flag.
- "Open now" contains only checked branches with a readable schedule. Map hours need an extra tap and stay labeled.
- On holidays, listed closures are applied. Otherwise the card says the holiday hours are not confirmed.
- Prices belong to a meal. Lunch prices are not used at dinner. "Semi-cheap" means the middle listed main is $20 or less for that meal.
- Requests understand days, times, prices and neighborhoods. Words we have no data for, such as "kid friendly", are named as unused.
- A shared link holds the search only. It never includes location, hearts or notes.
- Waits come only from your note or a restaurant's post, and expire within 30 minutes.

## Restaurant-posted waits

`python3 Live.py --add-host BRANCH_ID` prints a private key once. The restaurant opens `/host` on your server and posts a range, party size and expiry. Branch IDs are in `Portland.csv`.

## Hosting

Static: upload the contents of `site/` to any HTTPS host. Live: run `Live.py` behind HTTPS with `PORT`, `NOWAIT_BIND`, `NOWAIT_HOSTS` and a persistent `NOWAIT_STATE`. Never serve this whole folder.
