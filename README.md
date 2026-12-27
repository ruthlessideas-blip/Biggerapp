# NoWait Eats for Claude

Open this folder in Claude Code. CLAUDE.md contains the engineering brief. START HERE.txt explains how to run the app.

## Suggested first message

> Read CLAUDE.md and README.md, inspect the working app and my living spec, then implement the first milestone. Start with freshness, holiday hours and honest wait statuses. Preserve both offline and live modes. Add regression tests, verify the exported build and return one complete updated folder. Explain anything that still needs an external data agreement.

## Source map

| File | Purpose |
|---|---|
| index.html | Editable interface, CSS, search, profiles, approximate coordinates, schedules, live client, notes and voting |
| catalog.py | Source for 36 branch records, links and recurring schedules. Sunday comes first, x is closed, commas split shifts and hours above 24 cross midnight. |
| data.js and Portland.csv | Generated directory and human-readable snapshot |
| build.py and NoWait-Eats.html | Bundles data and imagery into an offline browser file. Live.py reads this same generated file when starting. |
| Live.py | Python standard library loopback server. Reads 19 restaurant websites and three extra menu pages. No hosted backend or queue feed. |
| register.js, sw.js, manifest.webmanifest, icons | Static PWA edition served from index.html. The bundled HTML omits registration. |
| research/ | Original PDF, extracted text, prior research and desktop/mobile screenshots of the baseline |
| scratch/current.json | Prior live check fixture with 36 schedules and 12 example dish prices. Keep separate from fresh observations. |

## Reproduce from the project root

Use Python 3.9+ and Node.js 18+. Substitute python3 for python where necessary.

```sh
node check.js
python verify.py
python catalog.py
python build.py
node check.js
python verify.py
```

After any source change, rebuild before running Live.py and restart the server. The Python check compares against a historical fixture. When updating the catalog, preserve a dated baseline and test the new records independently. check.js runs mocked DOM and schedule checks. It does not verify physical openings.

### Browser checks

These require Playwright for Node and Chromium. The original environment used Playwright 1.62.1 and /usr/bin/chromium. Adapt the executable path and Python command for your machine. The existing scripts launch Chromium with --no-sandbox. Prefer normal browser sandboxing where supported and run these local tests in an isolated environment.

- Run `node ui.cjs` to exercise the standalone build, location, voting and favorites. Writes screenshots under scratch.
- Run `node offline.cjs` to test the static PWA, denied GPS and offline reload.
- Run `node scratch/livecheck.cjs` with internet access and port 8765 free. It requests real restaurant pages, then simulates changed values and a network outage. Stop Live.py first.
- Review whether a test measures what its name claims. The live browser check logs coverage. Assert parsed branch counts separately.

Do not run a public server from the whole project directory. For static hosting include only the browser assets and review the service worker asset list. The prior scripts used to assemble earlier designs are obsolete. Edit index.html directly.
