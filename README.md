# Pacemaker

Pacemaker is a Garmin Connect IQ data field for runners with a goal time. Pick your race and a finish time or pace,
and it predicts your finish as you run, counts down the distance left and turns green or red so you know at a glance
whether you're on pace. Every number is drawn as large as your screen allows, so you can read it mid-stride.

This README is also the website at [pacemaker.wwarby.com](https://pacemaker.wwarby.com): the setup guide, FAQ,
supported devices, languages and changelog on the page are read from the sections below. Keep the
`<a name="..."></a>` markers in place. See [Maintaining the website](#website) at the end.

<a name="download"></a>
## Download
Pacemaker is coming soon to the [Connect IQ Store](https://apps.garmin.com).

<a name="features"></a>
## Features
Two to seven fields in up to three rows (top, middle, bottom), and every number is drawn as large as the space allows,
from small round watches to big AMOLED screens. Choose from 65 metrics:

- **Goal:** predicted finish time (from your speed now, or from your average so far), the time of day you'll finish,
  predicted finish +/- your goal time, pace +/- the pace you need, pace needed to hit your goal, how far ahead of or
  behind your goal you are in time or in distance, this lap against your goal, time to the finish and distance to go
- **Pace and speed:** current, average, lap, last lap, best, average moving, rolling (the last kilometre or mile) and
  grade adjusted pace; current, average, lap and top speed
- **Time and distance:** elapsed, moving, stopped and total time, distance, lap and last lap time and distance, lap
  number and time of day
- **Heart:** heart rate, zone, time in zone, average, lap, highest, % of maximum and % of reserve
- **Running form and power:** cadence and power (including Stryd) with average, lap and highest, step length, watts per
  kilogram, calories and training effect
- **Terrain:** gradient, climbing speed, altitude, ascent and descent, for the run or the lap
- **Race plan:** distance to the next water or food stop, and time or distance to the next gel
- **Watch:** battery

Set your goal in seconds: pick a race (1 mile, 5K, 5 miles, 10K, 15K, 10 miles, half marathon, marathon, 50K) or type
any distance in kilometres or miles, then enter a finish time or an average pace. Before you press start, Pacemaker
shows your goal: the finish time, the pace to aim for and the distance ahead.

Pace, heart rate, cadence and power can each show the current value, the average for the whole run, or a rolling
average over the last 3, 5, 10, 30 or 60 seconds, chosen field by field, and each field picks its icon, label or both and its text colour. Pacemaker follows your watch's distance units (or choose kilometres
or miles), 12 or 24-hour clock and light or dark data screen setting. On and off target show in vivid green and red, or
in your own shades of green to aqua and red to orange, on the number or filling the field's whole box. Turn on the lap button option and each press at a kilometre or mile marker corrects the
distance, and with it the predicted finish.

Plan the race too, before you go:

- **Up to five screens** that change by themselves, after as many seconds as you choose
- **Water and food stops** where they are on your course, with a warning before each one and a countdown field
- **Gel and drink reminders**, and up to six **notes to yourself** at the distances you choose
- **Alerts** that fill the screen for a few seconds with a buzz: splits, race quarters, halfway, the last stretch with
  the pace you need, started too fast, dropping off your pace, heart rate and more. You pick which ones

<a name="help"></a>
<a name="installation"></a>
## Installation
Pacemaker is a **Data Field** (not a standalone app or watch face). After downloading it, you set your goal and assign
it to a **1-field** data screen inside your **Run** activity (or any other activity such as Treadmill or Trail Run).

### Step 1: Download & Sync
1. Open the **Connect IQ Store** app on your phone, find **Pacemaker**, select your watch, and tap **Install**.
2. Open the **Garmin Connect** app and sync your watch.

### Step 2: Design Your Race
On the [setup page](https://pacemaker.wwarby.com/setup/), choose your watch, your race and goal, your screens and, if you
like, stops, gels, notes and alerts. Play the race back to check it. The page gives you a short setup code. In the **Connect IQ Store** app, open **My Device** →
**Pacemaker** → **Settings**, paste the code into the setup code setting (the only one) in place of the code already
there, and tap **Save**.

### Step 3: Add Pacemaker to Your Run Activity
Give your **Run** activity a **1-field** data screen and choose **Pacemaker** from the Connect IQ fields. The
[help page](https://pacemaker.wwarby.com/help/#add) has the exact steps for every supported watch, checked against
Garmin's owner's manuals.

<a name="faq"></a>
## FAQ
- **How is the finish time predicted?**
  - Pacemaker adds the time you've run so far to the time the remaining distance will take at your current speed. So it reflects both how the race has gone and how you're running right now, and it reacts quickly when you speed up or fade.
- **What makes a value green or red?**
  - Each goal field is judged on its own. Pace and pace +/- are green when you're running at least as fast as you need to, predicted finish and finish +/- are green when you're on course to beat your goal time, and time ahead/behind is green when you're ahead of an even goal pace. On the setup page you can pick other shades (green to aqua for ahead, red to orange for behind), colour the number or fill the whole box, or give any field a plain colour instead.
- **Can I change how each field looks?**
  - Yes. Tap a field on the setup page and choose its icon, its label or both, and its colour. Pace, heart rate, cadence and power fields also let you choose what they average over: the value right now, a few seconds up to a minute, or the whole run.
- **Can I use it without a goal time?**
  - Yes. With just a race distance you still get the predicted finish time and the distance to go. With just a goal pace (race distance set to **No distance goal**) you get the pace you need and how far ahead or behind you are. Fields that need a goal you haven't set show **NO GOAL**.
- **What does the heart rate zone show?**
  - Your zone with a decimal for progress through it, so 3.5 means half way through zone 3. It uses the heart rate zones in your Garmin profile.
- **Does it work with Stryd?**
  - Yes. Pair Stryd with your watch as a power meter and choose the **Power** metric for any slot. Watches without running power show --.
- **My watch's distance doesn't match the course markers. Can I fix that?**
  - Yes. Switch on the lap button option on the setup page and turn Auto Lap off on your watch. Then press the lap button as you pass a kilometre or mile marker: Pacemaker moves your distance to that marker, and your predicted finish follows.
- **How many fields can a screen have?**
  - From two to seven. Pick the number on the setup page, then choose what each field shows. Fewer fields mean bigger numbers.
- **Can I have more than one screen?**
  - Yes, up to five. On the setup page, add screens, give each its own fields and choose how many seconds each one stays. On your run the watch moves from one to the next by itself and starts again after the last, so there is nothing to press. You still add Pacemaker to your Run activity only once, as one **1-field** data screen. Adding it to a second data screen doesn't give you a second setup.
- **What are the alerts?**
  - Short messages that fill the screen for a few seconds, with a buzz, before your fields come back. You choose which ones you want on the setup page, and you can try each one there. There is nothing to switch on in your watch's alert settings. They show on Pacemaker's data screen, so keep that screen up during the race.
- **How do water stops, gels and notes work?**
  - On the setup page, put each water or food stop at its distance from the start (your race's course map will tell you), or place one every few kilometres or miles. The watch warns you before each one, and a field can count down to the next. Gel reminders come every so many minutes or kilometres and can wait for water when a stop is close. Drink reminders are for your own bottle. Notes are up to six short messages at places you choose.
- **Can I see miles when my watch is set to kilometres?**
  - Yes. Choose kilometres or miles on the setup page, or leave it following your watch.
- **I installed Pacemaker, but I can't find it on my watch. Where is it?**
  - Pacemaker is a **Data Field**, not a standalone app or watch face. It only appears once you add it to a data screen inside an activity such as **Run**. See the [Installation guide](#installation) above.
- **My watch isn't listed as compatible.**
  - First check the [Supported Devices](#devices) list below. If your watch is listed there, make sure its firmware is up to date (out-of-date firmware blocks Connect IQ installs). If you have a newly released watch that isn't listed yet, please [get in touch](#contact).
  - *Note: Pacemaker needs at least 128KB of memory for data fields. Older models that only allow 32KB, such as the fēnix 5 and 6 base models, Forerunner 55, 245, 645 and 935, the original Venu and Venu Sq, vívoactive 3 and 4, and Instinct 2 and 3 MIP models, are not supported. Neither are Edge bike computers. Garmin doesn't offer paid apps on a few older watches, so Pacemaker isn't sold for them: fēnix 5 Plus, 5S Plus, 5X and 5X Plus; Forerunner 245 Music, 745, 945 and 945 LTE; Approach S62; D2 Charlie and Delta; Descent Mk1.*
- **How much does Pacemaker cost?**
  - It's a one-off purchase from the Connect IQ Store at US$2.99 (£2.99 in the UK), and Garmin shows the price in your own currency. There's no subscription and there are no ads.
- **Why isn't the latest update showing up yet?**
  - Garmin rolls out Connect IQ updates gradually, so new versions can take a few hours to appear. Open the Connect IQ Store app, check for updates, and sync your watch.
- **The translation in my language could be improved.**
  - Corrections from native speakers are very welcome. Please [get in touch](#contact).

<a name="contact"></a>
## Contact
- **Support & feedback:** use the [contact form](https://pacemaker.wwarby.com/help/#contact) on the help page. Messages go
  straight to the developer, attachments welcome.

<a name="devices"></a>
## Supported Devices
<!-- Generated by scripts/sync_devices.py from the app's manifest. Do not edit by hand. -->
- **Forerunner:** Forerunner 70; Forerunner 165; Forerunner 165 Music; Forerunner 170; Forerunner 170 Music; Forerunner 255; Forerunner 255 Music; Forerunner 255s; Forerunner 255s Music; Forerunner 265; Forerunner 265s; Forerunner 570 42mm; Forerunner 570 47mm; Forerunner 955 / Solar; Forerunner 965; Forerunner 970
- **fēnix:** fēnix 6 Pro / 6 Sapphire / 6 Pro Solar / 6 Pro Dual Power / quatix 6; fēnix 6S Pro / 6S Sapphire / 6S Pro Solar / 6S Pro Dual Power; fēnix 6X Pro / 6X Sapphire / 6X Pro Solar / tactix Delta Sapphire / Delta Solar / Delta Solar - Ballistics Edition / quatix 6X / 6X Solar / 6X Dual Power; fēnix 7 / quatix 7; fēnix 7 Pro; fēnix 7 Pro - Solar Edition (no Wi-Fi); fēnix 7S; fēnix 7S Pro; fēnix 7X / tactix 7 / quatix 7X Solar / Enduro 2; fēnix 7X Pro; fēnix 7X Pro - Solar Edition (no Wi-Fi); fēnix 8 43mm; fēnix 8 47mm / 51mm / tactix 8 47mm / 51mm / quatix 8 47mm / 51mm; fēnix 8 Pro 47mm / 51mm / MicroLED / quatix 8 Pro 47mm / 51mm; fēnix 8 Solar 47mm; fēnix 8 Solar 51mm / tactix 8 Solar 51mm; fēnix 9 43mm; fēnix 9 47mm / 51mm; fēnix 9 Pro 43mm; fēnix 9 Pro 47mm; fēnix 9 Pro 51mm; fēnix 9 Pro Solar 47mm; fēnix 9 Pro Solar 51mm; fēnix E
- **epix:** epix (Gen 2) / quatix 7 Sapphire; epix Pro (Gen 2) 42mm; epix Pro (Gen 2) 47mm / quatix 7 Pro; epix Pro (Gen 2) 51mm / D2 Mach 1 Pro / tactix 7 – AMOLED Edition
- **Enduro:** Enduro 3; Enduro 4
- **Venu:** Venu 2; Venu 2 Plus; Venu 2S; Venu 3; Venu 3S; Venu 4 41mm; Venu 4 45mm / D2 Air X15; Venu Sq 2; Venu Sq 2 Music; Venu X1
- **vívoactive:** vívoactive 5; vívoactive 6
- **Instinct:** Instinct 3 AMOLED 45mm; Instinct 3 AMOLED 50mm; Instinct Crossover AMOLED
- **MARQ:** MARQ (Gen 2) Athlete / Adventurer / Captain / Golfer / Carbon Edition / Commander - Carbon Edition; MARQ (Gen 2) Aviator; MARQ (Gen 3) Athlete / Adventurer / Aviator / Commander / Golfer / Diver; MARQ Adventurer; MARQ Athlete; MARQ Aviator; MARQ Captain / MARQ Captain: American Magic Edition; MARQ Commander; MARQ Driver; MARQ Expedition; MARQ Golfer
- **Approach:** Approach S50; Approach S70 42mm; Approach S70 47mm; Approach S72 43mm; Approach S72 47mm
- **D2:** D2 Air X10; D2 Mach 1; D2 Mach 2; D2 Mach 2 Pro
- **Descent:** Descent G2; Descent Mk2 / Mk2i; Descent Mk2 S; Descent Mk3 43mm / Mk3i 43mm; Descent Mk3i 51mm
<!-- End of generated device list. -->

<a name="languages"></a>
## Supported Languages
Pacemaker (on-watch labels and settings) is translated into 36 languages:

Arabic, Bulgarian, Chinese (Simplified), Chinese (Traditional), Croatian, Czech, Danish, Dutch, English, Estonian, Finnish, French, German, Greek, Hebrew, Hungarian, Indonesian, Italian, Japanese, Korean, Latvian, Lithuanian, Malay, Norwegian, Polish, Portuguese, Romanian, Russian, Slovak, Slovenian, Spanish, Swedish, Thai, Turkish, Ukrainian, and Vietnamese.

If you notice an awkward translation in your language, please [get in touch](#contact).

<a name="credits"></a>
## Credits
- Numbers in [Roboto Condensed](https://fonts.google.com/specimen/Roboto+Condensed) by Christian Robertson, under the SIL Open Font License

<a name="changelog"></a>
## Changelog
- 1.0.0
    - First release on the Connect IQ Store
    - Crisp, smooth numbers and icons drawn as large as your screen allows, so they're easy to read while running
    - Pick a race from 1 mile to 50K or any custom distance, and set your goal as a finish time or a pace
    - See your goal before you start
    - 65 metrics, including lap pace, pace needed, time ahead or behind goal, heart rate zone, ascent and altitude
    - Two to seven fields on a screen, and up to five screens that change by themselves
    - Choose each field's icon, label or both, its averaging and its colour, and let ahead or behind fill the whole box
    - Water and food stops, gel and drink reminders, notes to yourself and full-screen alerts with a buzz
    - A race designer on the website, where you can play your whole race before you run it
    - Support for 86 Garmin watches, from the fēnix 6 Pro to the fēnix 9 and Forerunner 970
    - Translated into 36 languages

<a name="website"></a>
## Maintaining the website
The site is GitHub Pages building this repository with Jekyll, the same as Walker's. Pushing or merging to `main`
publishes nothing: the site changes only when it is released (see Releasing).

- `index.html` pulls the sections above out of this README, so edit the README to change the FAQ, devices, languages
  or changelog. The latest changelog entry shows as the version in the hero.
- Anonymous usage analytics (`wwarby/usage-analytics`, source `pacemaker-site`): `_includes/usage.html` adds the script to every
  page in production builds, and every footer has the privacy note with the opt-out (`_includes/privacy-note.html`).
  Events and placements are listed in `docs/analytics.md`; keep it in step with the markup.
- Three more pages, each in every language, copy Walker Pro's website setup:
  - `/setup/` (`_includes/setup.html`), the race designer, laid out as Walker Pro's setup page: the watch beside the
    panels (each field's name joined to it from 1240px), pinned above them on a phone with the code at the foot; then
    numbered panels for the watch, race, layout and fields, with stops, gels and notes, alerts and colours folded.
    Tapping a field (on the watch, its name or the list) swaps the numbered panels for that field's own choices (icon,
    label or both; what it averages over; colour, and for ahead or behind whether the number or its box takes it), with
    the list of fields behind **Change** and **Done** or **All settings** to go back where you were. Don't float it over
    the panels: that was tried, as Walker Pro does it, and was confusing. A choice that wouldn't fit on the chosen watch
    is greyed out.
    Up to five screens (chips under the watch), **Play your race**, and the setup code with Copy, Share, Copy link, a
    QR code and **Edit an existing code**. Keep it to this shape: a tabbed version was tried and was hard to follow.
    `assets/site/designer.js` is the page; `screen.js` draws the fields as
    the app's `Layout.mc` does, `alerts.js` draws alerts as `AlertScreen.mc` does, `race.js` plays the race with
    `AlertEngine.mc`'s rules, and `setupcode.js` must match the app's `scripts/setup_code.py` byte for byte
    (see Tests below). Change the app's drawing or alert rules and change these with them.
  - Every list of watches (setup, help and contact) is `assets/site/watch-picker.js`, a searchable list over a hidden
    `<select>`: the browser's own menu grows to the longest model name and filled half the screen.
  - `/code/#c=CODE&w=WATCH` (`_includes/code.html`, `assets/site/code.js`): what the QR code or link opens on a phone:
    the screen, the code with a big Copy button and the steps to apply it. The code stays after `#`, so it never
    reaches a server.
  - `/help/` (`_includes/help.html`, `assets/site/help.js`): install, the menu steps for every watch ("choose your
    watch" shows only yours, phone steps first where Garmin Connect can edit data screens), applying a code, and the
    contact form. `_data/watch_help.yml` maps each watch to a family of steps (`help_f_*` strings) and lists the
    watches whose data screens the phone app can edit.
- `assets/site/vendor/qrcode.js` is the QR code generator by Kazuhiko Arase, MIT licence, unchanged from npm
  `qrcode-generator` 2.0.4.
- `_data/store.yml` holds the Connect IQ Store link and figures. Leave `url` empty until the app is published and the
  page shows "coming soon"; fill it in and the store badges, buy buttons and rating appear.
- Refresh the field gallery, the "Build your screen" demo and their icons after adding or changing a metric in the app:
  `python3 scripts/sync_metrics.py ../pacemaker`. It writes `_data/metrics.json` (names and labels in every language,
  straight from the app's strings) and `assets/site/img/metrics/`.
- Refresh the watch list after adding watches to the app: `python3 scripts/sync_devices.py ../pacemaker` (path to the
  app repository checkout). It rewrites the Supported Devices list above and `_data/devices.json` (name, screen size,
  shape and AMOLED, for the setup and help pages), and fails if a watch has no install steps in `_data/watch_help.yml`.
  The app repository's notes on adding a watch walk through the whole job.

### Releasing
Once what should go live is on `main`, start the release, by hand:

```
gh api -X POST repos/wwarby/pacemaker-site/actions/workflows/site.yml/dispatches -f ref=main
```

or on GitHub, Actions > Release > Run workflow. `.github/workflows/site.yml` builds the site, runs every test below
against that very build, publishes it only if all of them pass, then goes through the live site as a new visitor would.
It takes about 20 minutes; GitHub emails the repository's owner if it fails. GitHub Pages must stay on
**Source: GitHub Actions**: "deploy from a branch" would put every push live untested.

### Tests
The watch app can only be set up here, so a fault on this site breaks an app people paid for.
Run `scripts/test.sh` before every push, and push only when it all passes. Nothing on GitHub runs on a push, a merge or
a timer; the tests run there only as part of a release.

On this computer (`npm ci` and the browsers are fetched the first time):

```
scripts/test.sh                 # everything
scripts/test.sh unit            # seconds: no browsers
scripts/test.sh browser --project=iphone -g "stops"     # any Playwright options
scripts/test.sh live            # the live site
```

The full run covers Chromium, WebKit (Safari) and Firefox. Where only a Chromium is installed,
`PW_CHROMIUM=/path/to/it` runs that alone; a release runs Safari and Firefox too. An Android phone runs only the main
paths (`@live`) and what needs a touch screen (`@touch`).

**Check each thing once.** Text is checked in English and German, which stand for the rest, with Japanese and Arabic
(right to left) on the setup journey; that every language has every phrase and page is checked without a browser. Don't
add a loop over every language, or a browser or device that would see nothing the others miss.

| Tests in `tests/` | What they hold down |
| --- | --- |
| `setupcode`, `corpus` | Every code a release of the app has ever given out still means what it did, from the frozen files in `fixtures/`; damaged, cut, mistyped and made-up codes |
| `watch-agreement` | The watch runs what the site drew. `watch.mjs` reads codes the way the watch does, written from the watch's source; it must never import the site's code |
| `state` | Whatever the browser remembers (an older or newer version's, half written, edited by hand) becomes a whole setup, and every shape of link to the code page |
| `race`, `drawing` | Any goal and plan plays to the end; every watch shape, layout, field and alert draws |
| `translations`, `help` | Every language has every phrase; every watch has its install steps, and none is ever dropped |
| `built-site` | The built files: every link and picture, every page in every language, and nothing that should not be public |
| `lang-detect`, `../contact-worker/test.mjs` | The language redirect and the contact form's Worker |
| `browser/setup.spec` | The setup page as people use it: every control changes the code, the drawing, the link and the QR code alike; storage, clipboard, keyboard, accessibility |
| `browser/pages.spec`, `languages.spec`, `fit.spec` | The code, help and home pages and the contact form; the setup journey in English, German, Japanese and Arabic; every number and alert word inside the watch's screen |

The browser tests run in Chrome, Safari's engine as an iPhone, Chrome as an Android phone, and Firefox. The built files
are served at the real address and every outside service is replaced, so a test never counts as a visit or sends an
email. Any script error or request to an unknown address fails the test. `@exhaustive` tests run on the desktop only;
`@live` ones also run on the live site.

A failing test means the change would break something for someone: fix the change, not the test.

**At each release of the app**, freeze its codes (in the app repository:
`python3 scripts/freeze_corpus.py <version> --site ../pacemaker-site`) and commit the two files it adds to
`tests/fixtures/`. Never edit or delete a frozen file: people hold those codes. The one checksum byte means about one
half-copied code in 256 still reads; a longer one would strand the watches already sold.

### Contact form
The help page's **Get in touch** form (`assets/site/contact.js`) posts to a Cloudflare Worker in `contact-worker/`,
served at `https://pacemaker-api.wwarby.com/contact`, a copy of Walker Pro's. The Worker checks the form's invisible
Cloudflare Turnstile token (run when Send is pressed), then emails the message and up to 5 attachments (10 MB in all)
to pacemaker@wwarby.com through Resend, with the sender's address as Reply-To. It also has a honeypot field and allows
5 messages a minute per IP address. The Turnstile site key is `SITE_KEY` in `assets/site/contact.js` (widget
"Pacemaker contact form" in Cloudflare); on `localhost` the page uses Turnstile's always-pass test key. The Worker
`pacemaker-contact` was deployed on 6 December 2026 with a Resend key named "pacemaker.wwarby.com contact form
(Cloudflare Worker)", restricted to sending from wwarby.com.

Deploy or change it with `npx wrangler deploy` in `contact-worker/`. Its two secrets stay set between deploys; replace
them with `npx wrangler secret put TURNSTILE_SECRET` (the widget's secret key) or `npx wrangler secret put RESEND_API_KEY`
(a Resend key with sending access for wwarby.com). Its tests, with Turnstile and Resend faked, run with the site's.
- `assets/site/`: styles, the simulated 5K race on the watch mock-ups, images and metric icons.
- Favicons (`favicon.ico`, `favicon.png`, `favicon-96.png`, `favicon-192.png`, `apple-touch-icon.png`) are rendered
  from the app's launcher icon master: `python3 scripts/make_favicons.py ../pacemaker` (needs Pillow).
- Social preview images (`assets/site/img/og/<code>.jpg`, 1200×630, one per language) are the home page's hero
  with the rest hidden. After changing the hero, its text or the watch, build the site and run
  `node scripts/og_images.mjs <built-site-folder>`.
- Fonts are self-hosted in `assets/site/fonts/` (Bricolage Grotesque, Inter, Roboto Condensed; SIL Open Font License),
  so no page calls Google. `python3 scripts/fetch_fonts.py` refreshes them and `fonts.css`; the latin Inter and
  Bricolage files are preloaded in `_includes/home.html` and `_includes/sub-top.html`.

### Languages
The site is in the same 36 languages as the app. English lives at `/`, every other language at `/<code>/`
(for example `/de/` or `/zh-hans/`).

- `_data/languages.yml` lists the languages: folder code, the app's `resources-<ciq>` folder, native name,
  `hreflang`, and `dir: rtl` for Arabic and Hebrew.
- `_data/i18n/<code>.yml` holds every interface string for a language, with the same keys as `en.yml`.
  `watch_pace` and `watch_finish` must match the app's `LabelPace` and `LabelFinish` so the mock-ups match the watch.
- `_includes/readme/<code>.md` is the translated FAQ and changelog, with the same `<a name="...">` markers as this
  README. The device list on every page comes from this README. Install steps live in the strings (`help_f_*`).
- `_includes/home.html` is the page itself; `index.html` and the generated `index-<code>.html` files only choose a
  language and a README.
- After adding a language or a string, run `python3 scripts/language_pages.py` to create any missing
  `index-<code>.html` and `l10n/<code>/*.html` pages, then `python3 scripts/language_pages.py --check` to find missing files, keys or markers.
- `_includes/lang-detect.js` (inlined in every page's `<head>`) sends a first visit to an English page to the
  visitor's browser language, and remembers a language picked in the header or the language list
  (`localStorage.lang`, which always wins). Crawlers and Lighthouse are never redirected.
- When this README's FAQ or changelog changes, make the same change in each `_includes/readme/<code>.md`.
  Garmin's own menu names differ by language; the translated guides use the names we expect, and corrections from
  native speakers are welcome.

The app itself is closed source. © William Warby. All rights reserved.
