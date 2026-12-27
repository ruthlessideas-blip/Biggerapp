# Changes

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
