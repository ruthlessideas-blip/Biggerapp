# Changes

## Version 2.1, December 27, 2026 (Pacific)

**Search**
- Understands days, times, prices, neighborhoods and sides of town: "dinner tonight", "brunch Sunday", "open at 9pm", "$15", "not too expensive", "Pearl District".
- Says so when it has no information, such as "kid friendly" or "happy hour". Before, those searches returned nothing.
- "Pho" no longer matches "phone". A "Thai bowl" no longer counts as Thai food.
- When only prices or vibes are unknown, offers the matching map places, labeled.

**Phone**
- The first restaurant starts about halfway down the first screen, not 80% down. When only map places match, they appear on the first screen.

**Default**
- Nothing is filtered at the start. "Small & local" used to hide 22 of the 36 checked branches. Small places still win ties.

**Data**
- 86 menu prices from 9 restaurants, up from 72 from 7. Added Lardo (PDF snapshot) and Tusk (live).
- Vibes for 11 restaurants, up from 7. Every quote was checked against the restaurant's own page.
- Map list went from 2,413 to 2,218: 8 double entries merged, and 187 dropped that had no phone, website or hours and no edit since 2022. Neighborhoods added.

**Links and tests**
- Share a search or a place by link. Reloading keeps the search. GPS is never in the link.
- Tests run on GitHub on every push, in Chromium and in WebKit, the engine behind Safari.

**Fixed**
- A page over 3.5 MB was cut off and then reported as changed. Cut-off pages are now retried and never treated as a change.

## Version 2, December 26, 2026 (Pacific)

**Trust**
- Live hours and prices are remembered separately for each branch, across restarts, with source, last success and failure reason. Before, one timeout went back to the original snapshot.
- Rate limits, bot checks, moved pages and outages are reported separately. Before, all were "offline".
- Huber's holiday closures apply on the right dates. Other holidays are flagged as unconfirmed. Days in the picker now show dates.
- Winter-only hours stop counting as current in April.

**Discovery**
- 2,413 more Portland places with search, cuisine, area, distance and chain detection.
- Map hours matched restaurants' own sites for only 8 of 25 branches compared, so they never count as open.

**Matching and prices**
- 72 menu prices from 7 restaurants (14 branches), up from 12 prices from 4 restaurants, grouped by meal and re-read live except Grassa's PDF.
- Each vibe shows the restaurant's own words or is marked "our read". Screen Door's "cozy" tag was removed for lack of evidence.
- The app shows how it read each word, separates "must" from "ideally", understands "not", and offers one relaxation with its count.
- "Non-chain" is now "Small & local" (1 or 2 locations). "Good menu" is now "3+ dishes on file".

**Phone and accessibility**
- Reason, price, wait and best action sit together. No sideways scroll at 320 px. Keyboard, focus, contrast and labels are tested.
- The 30-second refresh no longer rebuilds the page or moves focus.

**Waits**
- Party size on private notes, plus a private page where restaurants can post their own wait.

**Kept**
- Offline file, installable static edition, Portland areas, near me, saved places (moved automatically), private notes, group vote, all direct links, CSV.

**Removed**
- `features.js` (an unused copy of code in the page). `check.js` and `verify.py` became the suites in `tests/`.
