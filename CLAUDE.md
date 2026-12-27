# NoWait Eats | Engineering handoff

Help someone choose a restaurant that fits their mood, budget, time and patience. Preserve the working Portland experience while improving trust and speed. Start with the first milestone below. Implement and verify changes in the files. A written review alone is insufficient.

## Status, December 26, 2026

The first milestone below is implemented, with a regression test for every required scenario. From the next milestones: branch IDs, geocoded positions, a citywide directory, a dated chain list and a wait-posting page are done. Still open: hosting, participating restaurants, authentic photos, licensed place data and ownership evidence. See CHANGELOG.md and INTEGRATIONS.md. File names below that mention index.html functions now live in core.js and app.js.

## Start here

1. Read README.md, research/Living-spec.txt and research/Research.md. The PDF is the original product proposal. Treat its prices, service terms, model accuracy, response times and claims about provider fields as hypotheses to verify against current primary documentation. The current code is the baseline.
2. Run the offline checks in README.md before editing. Reproduce one issue in the UI or in a failing test. Keep a baseline copy of the generated app for comparison.
3. Make small, reviewable changes. Preserve the offline edition, direct links, area fallback, private notes and group voting. Do not commit secrets, upload private data, publish the app or incur fees without owner approval. If a provider is unavailable, finish all local improvements and use clearly labeled fixtures only in tests.

## First milestone — can I trust this pick?

Complete as much of this milestone as possible in the first pass. Prioritize data correctness before visual refinements.

- **Distinguish facts on every card.** Show scheduled hours for the selected Portland day and time, how recently the source was read, and a separate wait status. Use “Wait unknown” with Call, Reserve or Pickup where available. A successful fetch says when a page was read. It cannot establish when the business last updated it. Keep personal notes private and expire them after 30 minutes. Never treat foot traffic, an opening schedule or a booking link as a zero-minute wait.
- **Make freshness durable.** Inspect Live.py refresh and Handler, then updateHours and evidence in index.html. Track the last good hours and prices separately by stable branch ID with source URL, checked time, last success and failure reason. A timeout currently reverts to the original snapshot even after a more recent successful change. Preserve newer valid data with an age warning. For a changed format, temporary closure or contradictory schedule, flag for confirmation and exclude from strict open-only results until resolved. Keep a bounded retry policy. Explain when a check used the 15-minute cache. Show an actionable message for a failed refresh.
- **Fix service exceptions.** Huber’s lists holiday closures in its tip. The recurring schedule can still show it open then. Apply known exceptions to the correct Portland calendar date, including overnight shifts. Show the date when searching by weekday. Keep unknown holiday and kitchen cutoffs explicit. Check seasonal Harlow hours, meal-specific prices and split shifts. Never silently apply a lunch price to dinner.
- **Prevent misleading matches.** In intent and profile, distinguish explicit requirements from preferences. The current Non-chain filter is a curated shortlist. Rename it accurately until ownership is supported. “Good menu” currently tests for three dishes. Label it accordingly. “Semi-cheap” uses one example at or below $20. Expose the threshold and meal context. When there are no exact matches, offer one clearly labeled relaxation with its result count. Keep all other constraints. Show which words were understood.
- **Improve mobile decisions.** Put the reason for the match, price evidence, wait status and the best available action together. Preserve the warm palette and burger illustration. Keep filters reachable at 320 px, provide visible focus and keyboard controls, and announce changes without replacing focused elements on the 30-second timer. Verify saved items survive a reload and a denied location request leaves area search usable.

### Required regression scenarios

| Scenario | Expected result |
|---|---|
| Sunday 2:30 AM and 3 AM Pacific at Voodoo Old Town | Overnight shift ends exactly at 3 |
| Screen Door at 3 PM and 4:30 PM | Brunch gap respected, dinner begins at 4:30 |
| Huber’s on Christmas and New Year’s Day | No open claim during the listed closure |
| A changed closing time followed by a timeout and then malformed hours | Preserve last successful time with age, flag uncertainty and avoid an unverified open claim |
| Menu reader fails while schedule succeeds | Distinct statuses for price and hours |
| “cute, semi-cheap, good menu, non-chain” | Explain Tiny’s Coffee using its art and documented dishes, avoid claiming a verified interior or current wait |
| “ramen under $19” with the shortlist enabled | Offer to include other locations, preserving budget and query |
| Wait note at 29 and 31 minutes, then future search | Only the fresh note is visible for now |
| Two voters disagree or both pass | Tie or no positive votes, no invented winner |

## Next milestones

1. **Broaden reliable coverage.** Separate data from presentation. Replace address strings as identifiers and migrate existing likes. Use validated branch coordinates with precision metadata. Track coverage for hours, holiday exceptions, menus, accessibility, dietary information and ownership evidence separately. Add official source links and observation dates. Verify photo rights and use representative illustrations until authentic branch photos are licensed.
2. **Make live mode easy on phones.** Provide a deployable HTTPS backend with a same-origin JSON endpoint, timeouts, request limits and an allowlist of approved sources. Keep keys server-side. Preserve the no-key static edition. Exclude live responses from service worker caching, version static assets and test upgrades. Review the terms of each source before expanding automated collection. Keep precise GPS on the device unless the user explicitly opts into a network lookup.
3. **Pilot real waits.** Start with consenting hosts or a licensed provider. Store venue ID, party size, quoted range, source, observation time and expiry. Separate time to seat from pickup lead time. Suppress stale estimates. Measure coverage, actual seating error and the fraction of “no wait” claims exceeding five minutes before promoting this capability.
4. **Improve discovery.** Check current Google Places fields, costs, display and retention terms. Use a versioned chain dataset and local exceptions. Distinguish regional groups from national brands. For vibe scoring, use only permitted evidence, show a short reason and allow unknown results. Compare ranking quality on labeled queries before adopting a paid model. Benchmark time to first useful result and mobile bundle size. Delay accounts and shared voting infrastructure until the core flow is reliable.

## Return to the owner

Deliver one updated folder with source, regenerated standalone HTML, live runner, tests, launch guide and change log. Include exact tests run, failures or skipped checks, before/after screenshots, remaining uncertainties and any real credentials or permissions needed. Identify which improvements work offline, which fetch public pages and which remain proposals. Report actual results without claiming deployment or real-time seat availability.
