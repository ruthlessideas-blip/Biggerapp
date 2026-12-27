# What still needs someone outside this folder

Nothing here needs a key or a paid account today. These gaps cannot be closed with code alone.

| Goal | What works now | What is still required |
|---|---|---|
| Real wait times | "Wait unknown", private 30-minute notes, and a tested page (`/host`) where a restaurant posts its own estimate | Restaurants that agree to post, or a contract with a waitlist provider. No open feed of restaurant waits was found in the research. Google's Actions Center waitlists are a partner integration, not a data feed |
| Live hours on a phone anywhere | Live mode on a computer or the same Wi-Fi. The static edition works on any host, with saved hours | A host that runs Python behind HTTPS, a domain, and your approval to publish. Set `PORT`, `NOWAIT_BIND`, `NOWAIT_HOSTS` and a persistent `NOWAIT_STATE` folder |
| Confirmed hours for the 2,218 map places | Unconfirmed map hours, clearly labeled | Google Places or a similar licensed source: an account, billing, and a review of display and storage terms. Your spec's "$200 a month credit" and per-search costs were not verified and should not be relied on |
| Real photos of each restaurant | Cuisine photos, labeled as such | Permission from each restaurant, or a licensed source. The rights to the bundled cuisine photos are not documented in the original files, so confirm them before publishing |
| Vibe scoring from photos | Vibes quoted from the restaurant's own words, or marked "our read" | Photos you are allowed to analyze, a paid vision model, and a labeled test set to show it is accurate |
| Kid friendly, dogs, happy hour, noise, group size, ratings | The app says it has no information | A licensed source, or asking each restaurant. OpenStreetMap has almost none of it for Portland |
| Local ownership | "Small & local": 1 or 2 locations and no known chain match | A source for ownership. Location counts do not prove it |
| Group voting across phones | Pass one phone around | A hosted database and shareable links |

## Restaurants the live reader cannot fully read
- **Little Big Burger** (3 branches) sometimes shows a browser check to automated readers. The app does not work around it. It keeps the last good hours and says so.
- **Grassa** and **Lardo** publish menus as PDFs, so their prices are dated snapshots. Hours are live.
- **Sizzle Pie, Screen Door, Bollywood Theater, My Father's Place, Denny's and Pambiche** publish no prices we can read. They use images, ordering apps or nothing. **Kann, Little Big Burger, Pine State and Voodoo** list dishes without prices.
- Some sites limit how often they can be read. The reader waits as asked, retries once, then keeps the last good hours.

Each site's automated-access rules (robots.txt) allowed these pages where we could read them. Harlow, Kann and AFURI returned "too many requests" for that file, and the My Father's Place, Screen Door and Bollywood Theater files were not checked. Review each site's terms before running a public service.

## Map data license
The directory is © OpenStreetMap contributors under the ODbL. Keep the credit visible, and share changes to the database itself under the same license if you publish them.
