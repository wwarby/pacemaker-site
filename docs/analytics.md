# Usage analytics

The site sends anonymous, cookie-free usage events to William's usage-analytics Worker
(`wwarby/usage-analytics`, source `pacemaker-site`, origin `https://pacemaker.wwarby.com`). The script is
`https://i.wwarby.com/s.js`, added to every page by `_includes/usage.html` in production builds only. It sends nothing on
localhost, to automation, with Global Privacy Control on, or after the visitor chooses "Don't count my visits" in the
footer privacy note (`_includes/privacy-note.html`, toggled by `assets/site/pacemaker.js`; one localStorage flag). The
Worker adds country, browser, OS, device class, referrer host and UTM tags from the request; nothing identifying is sent
or stored.

| Event | When it fires | Properties |
|---|---|---|
| `page_view` | Every page load | path, title, width class `w`, referrer host, UTM |
| `page_leave` | The page is hidden or closed | visible time (ms), scroll depth bucket |
| `store_click` | A Connect IQ Store link (nav button, hero badge, rating, closing badge, help install step) or the Connect IQ app's App Store or Play link on `/code/` | `store` (`garmin`, `appstore`, `play`), `placement` (`nav`, `hero`, `rating`, `cta`, `help_install`, `code_companion`) |
| `outbound_click` | Any other external link | host |
| `support_click` | A `mailto:` link | via, placement |
| `form_submit` | The contact form on `/help/` is submitted | `form=contact`, `outcome=submitted` |
| `not_found` | The 404 page | path |

Store links point at Garmin's Connect IQ Store, which has no campaign tags. The `/code/` page's App Store and Play
links open Garmin's Connect IQ companion app, not ours, so Apple `ct=`/`pt=` and Play `utm_` tags would only reach
Garmin's store reports and are left off.

Query: `node scripts/query.mjs recent pacemaker-site 20` in `wwarby/usage-analytics`, or the same SQL through the
Cloudflare connector (its README, Querying).
