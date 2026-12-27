# NoWait Eats | Portland field guide

This snapshot covers 36 addresses in Portland, Oregon. The directory is a selection of places with publicly posted hours, not a census. Each row in Portland.csv includes the source for its hours. The app includes 32 phone numbers, 28 links to pickup or ordering options and 7 routes to reservation information. Some links lead to a restaurant page where you select a location or booking service. No test orders, calls or bookings were made.

## Where to start

| If you need | What the restaurant publishes | What to check |
|---|---|---|
| Food at 4 AM | [Denny’s](https://locations.dennys.com/OR/PORTLAND/) lists 425 NE Hassalo, 11950 N Center and 10428 SE Stark as open 24 hours. | Call the branch before making a long trip. |
| A late snack | [Voodoo Doughnut](https://www.voodoodoughnut.com/locations/) lists Old Town until 3 AM. Davis closes at 11 PM Monday through Thursday and midnight Friday through Sunday. | Check the branch and day. |
| Late-night comfort food | [My Father’s Place](https://www.myfathersplacepdx.com/location) lists 7 AM to 2:30 AM. | Confirm kitchen cutoff and age restrictions. |
| A quieter brunch | [Screen Door](https://www.screendoorrestaurant.com/) suggests Tuesday to Thursday. Both branches list brunch until 2 PM and resume at 4:30 PM. | Limited reservations. Ask about the walk-in list. |
| A walk-in meal | [Pambiche](https://www.pambiche.com/) lists first-come seating Wednesday to Sunday. | Call about the current line. |
| An advance plan | [AFURI](https://www.afuri.us/reservations) links to Toast Tables. [Kann](https://www.kannrestaurant.com/) and [Tusk](https://www.tuskpdx.com/) link to Resy. | Select your actual party size and confirm the booking with the provider. |

## How to read the data

Hours use Pacific time. A shift that ends after midnight belongs to its starting day. The finder also checks the previous day's shift. Weekly schedules repeat, so holiday changes, sold-out items, private events and early kitchen closures require confirmation. Harlow publishes seasonal hours. Bamboo Sushi's location pages showed a holiday week during research, so those hours were excluded. No ratings, prices or distances from the original mock listings were retained.

The app starts with open locations first and rotates through different businesses before repeating branches. Use Open now for a strict filter. My waits includes only notes entered on your device within the last 30 minutes. It cannot confirm a table. Pickup links let you check the restaurant’s own ordering options. Pickup lead time may differ from the seating wait.

## Building reliable live coverage

1. **Maintain the directory.** [Google Places fields](https://developers.google.com/maps/documentation/places/web-service/data-fields) include business status, regular and current hours and reservability. The published field list does not expose a live seating delay. Check pricing, attribution and storage terms before integrating. Keep the restaurant source and last successful verification for each location.
2. **Get wait estimates at the source.** [Google Actions Center Waitlists](https://developers.google.com/actions-center/verticals/reservations/waitlists/overview) describes an eligibility and integration process. It does not offer an open feed of all restaurants. Start with consenting venues or authorized booking partners. Ask for a venue ID, party size, estimated range, queue status, update time and expiry. Display unknown when the data expires.
3. **Keep crowd patterns separate.** [BestTime](https://www.besttime.app/) describes foot traffic forecasts. These may help identify quieter hours. Busy foot traffic can reflect counter orders, deliveries or a busy bar. Avoid converting it to minutes without actual seating observations.
4. **Test before advertising no wait.** Collect host estimates and actual arrival-to-seating times with consent. Track error in minutes, the share of zero-wait claims that took over five minutes, and the fraction of searches covered by fresh data. Break results down by branch, party size and meal period. Use pickup-ready timestamps for takeaway. Avoid collecting names or phone numbers for this analysis.

The code checks exercised all 36 schedules at half-hour intervals across a week. Specific assertions covered overnight service, split shifts, closed days, 24-hour filtering, midnight and expiring notes. These tests check software behavior. They cannot verify physical openings or seating availability.
