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
Six slots in three rows (top, middle, bottom). Each row shows one big metric or two side by side, and every number is
drawn as large as the space allows, from small round watches to big AMOLED screens. Choose from 22 metrics:

- **Goal:** predicted finish time, predicted finish +/- your goal time, pace +/- the pace you need, pace needed to hit
  your goal, time ahead of or behind your goal, and distance to go
- **Pace:** current pace, average pace and lap pace
- **Time and distance:** elapsed time, elapsed distance, lap time, lap distance and time of day
- **Body:** heart rate, heart rate zone, cadence, power (including Stryd) and calories
- **Terrain:** total ascent and altitude
- **Watch:** battery

Set your goal in seconds: pick a race (1 mile, 5K, 5 miles, 10K, 15K, 10 miles, half marathon, marathon, 50K) or type
any distance in kilometres or miles, then enter a finish time or an average pace. Before you press start, Pacemaker
shows your goal: the finish time, the pace to aim for and the distance ahead.

Pace, heart rate, cadence and power can each show the current value, the average for the whole run, or a rolling
average over the last 3, 5, 10, 30 or 60 seconds. Pacemaker follows your watch's distance units, 12 or 24-hour clock
and light or dark data screen setting.

<a name="help"></a>
<a name="installation"></a>
## Installation
Pacemaker is a **Data Field** (not a standalone app or watch face). After downloading it, you set your goal and assign
it to a **1-field** data screen inside your **Run** activity (or any other activity such as Treadmill or Trail Run).

### Step 1: Download & Sync
1. Open the **Connect IQ Store** app on your phone, find **Pacemaker**, select your watch, and tap **Install**.
2. Open the **Garmin Connect** app and sync your watch.

### Step 2: Set Your Goal
1. In the **Connect IQ Store** app, open **My Device** → **Pacemaker** → **Settings**.
2. Choose your **Race distance**, from 1 mile to 50K. For anything else, choose **Custom distance** and type it in
   kilometres or miles (for example 21.1 or 13.1).
3. Under **Set my goal as**, choose **Finish time** and enter it (such as 25:00 or 1:45:00), or choose **Average
   pace** and enter it per kilometre or mile (such as 5:00).
4. Optionally choose what each of the six slots shows, then tap **Save** and sync your watch.

### Step 3: Add Pacemaker to Your Run Activity
Jump to the method for your watch model:
- [Garmin Connect Phone App (Easiest — most modern watches)](#install-phone-app)
- [fēnix 8 / 9, Enduro 3 / 4, Forerunner 570 / 970, MARQ (Gen 3), D2 Mach 2](#install-modern-5button)
- [fēnix 5 Plus / 6 / 7, epix, Forerunner 165–965, Instinct AMOLED, MARQ, Descent, D2](#install-classic-5button)
- [Venu 4, Venu X1, vívoactive 6](#install-venu4-va6)
- [Venu 2 / 3, vívoactive 5, Approach S50 / S70 / S72](#install-venu2-3-va5)
- [Venu Sq 2](#install-venusq)

<a name="install-phone-app"></a>
#### Option A: Using the Garmin Connect Phone App (Recommended)
*Works on watches that support Real-Time Settings, including fēnix 7/8/9, epix (Gen 2), Enduro 3/4, Forerunner
165/170/255/265/570/955/965/970, Venu 3/4/X1, vívoactive 5/6, Instinct 3 AMOLED, Approach S50/S70/S72, MARQ (Gen 2 &
3), D2 Mach 1/2, and Descent G2/Mk3.*

1. Open the **Garmin Connect** app on your phone.
2. Tap your watch icon at the top (or **More** → **Garmin Devices** → select your watch).
3. Select **Activities & Apps** → **Run** → **Data Screens**.
4. Tap **Add Data Screen** (or select an existing screen) and choose a **1-Field** layout.
5. Tap the data field, choose **Connect IQ Fields**, and select **Pacemaker**.
6. Optionally reorder the screen to the top so Pacemaker appears first when you start a run. Changes sync automatically.

<a name="install-modern-5button"></a>
#### fēnix 8 / 9, Enduro 3 / 4, Forerunner 570 / 970, MARQ (Gen 3), D2 Mach 2
1. From the watch face, press **START/STOP** (top-right button).
2. Select **Activities** → **Run**.
3. Scroll down and select **Run Settings** → **Data Screens**.
4. Scroll to **Add New** → **Custom Data** (or select an existing screen → **Edit**).
5. Choose the **1-Field** layout, select **Connect IQ Fields**, and choose **Pacemaker**.
6. Optional: select **Reorder** and move Pacemaker to the top of the list so it displays first.

<a name="install-classic-5button"></a>
#### fēnix 5 Plus / 6 / 7, epix, Forerunner 165 / 170 / 245 Music / 255 / 265 / 745 / 945 / 955 / 965, Instinct AMOLED, MARQ 1–2, Descent, D2
1. From the watch face, press and hold **UP / MENU** (middle-left button).
2. Select **Activities & Apps** → **Run** → **Run Settings** → **Data Screens**.
   *(On some models you can also press **START/STOP**, highlight **Run**, and hold **UP / MENU** → **Run Settings**.)*
3. Scroll to **Add New** → **Custom Data** (or edit an existing screen).
4. Choose the **1-Field** layout, then select **Connect IQ Fields** → **Pacemaker**.
5. Optional: select the Pacemaker screen → **Reorder**, move it to the top, and press **START/STOP** to confirm.

<a name="install-venu4-va6"></a>
#### Venu 4, Venu X1, vívoactive 6
1. From the watch face, swipe left (or press the top-right button) and select **Activities**.
2. Select **Run**, then scroll down to **Run Settings** → **Data Screens**.
3. Select an existing screen (or **Add New**), set **Layout** to **1 Field**, and tap the data field.
4. Scroll to **Connect IQ** and select **Pacemaker**.

<a name="install-venu2-3-va5"></a>
#### Venu 2 / 3, vívoactive 5, Approach S50 / S70 / S72
1. Press the top-right action button and select **Run**.
2. Swipe up (or tap the settings/menu icon) to open **Run Settings** → **Data Screens**.
3. Select a screen (or **Add New**), set **Layout** to **1 Field**, and choose **Edit Data Fields**.
4. Tap the data field, scroll to **Connect IQ**, and select **Pacemaker**.

<a name="install-venusq"></a>
#### Venu Sq 2
1. Press and hold the bottom button.
2. Select **Settings** (gear icon) → **Activities & Apps** → **Run** → **Run Settings** → **Data Screens**.
3. Select a screen, set **Layout** to **1 Field**, then open **Data Fields** → **Connect IQ** → **Pacemaker**.

> **Tip:** Exact menu wording can vary slightly with Garmin firmware updates. If you get stuck, check your watch's
> official Garmin manual under *"Customizing the Data Screens"*, or [get in touch](#contact).

<a name="faq"></a>
## FAQ
- **How is the finish time predicted?**
  - Pacemaker adds the time you've run so far to the time the remaining distance will take at your current speed. So it reflects both how the race has gone and how you're running right now, and it reacts quickly when you speed up or fade.
- **What makes a value green or red?**
  - Each goal field is judged on its own. Pace and pace +/- are green when you're running at least as fast as you need to, predicted finish and finish +/- are green when you're on course to beat your goal time, and time ahead/behind is green when you're ahead of an even goal pace. You can switch colouring off in the settings.
- **Can I use it without a goal time?**
  - Yes. With just a race distance you still get the predicted finish time and the distance to go. With just a goal pace (race distance set to **No distance goal**) you get the pace you need and how far ahead or behind you are. Fields that need a goal you haven't set show **NO GOAL**.
- **What does the heart rate zone show?**
  - Your zone with a decimal for progress through it, so 3.5 means half way through zone 3. It uses the heart rate zones in your Garmin profile.
- **Does it work with Stryd?**
  - Yes. Pair Stryd with your watch as a power meter and choose the **Power** metric for any slot. Watches without running power show 0.
- **Do I have to use all six fields?**
  - No. Set the second metric of any row to **None** and that row shows a single, larger field.
- **I installed Pacemaker, but I can't find it on my watch. Where is it?**
  - Pacemaker is a **Data Field**, not a standalone app or watch face. It only appears once you add it to a data screen inside an activity such as **Run**. See the [Installation guide](#installation) above.
- **My watch isn't listed as compatible.**
  - First check the [Supported Devices](#devices) list below. If your watch is listed there, make sure its firmware is up to date (out-of-date firmware blocks Connect IQ installs). If you have a newly released watch that isn't listed yet, please [get in touch](#contact).
  - *Note: Pacemaker needs at least 128KB of memory for data fields. Older models that only allow 32KB, such as the fēnix 5 and 6 base models, Forerunner 55, 245, 645 and 935, the original Venu and Venu Sq, vívoactive 3 and 4, and Instinct 2 and 3 MIP models, are not supported. Neither are Edge bike computers.*
- **Why isn't the latest update showing up yet?**
  - Garmin rolls out Connect IQ updates gradually, so new versions can take a few hours to appear. Open the Connect IQ Store app, check for updates, and sync your watch.
- **The translation in my language could be improved.**
  - Corrections from native speakers are very welcome. Please [get in touch](#contact).

<a name="contact"></a>
## Contact
- **Support & feedback:** Open Pacemaker's page in the Connect IQ Store and choose **Contact Developer**.

<a name="devices"></a>
## Supported Devices
<!-- Generated by scripts/sync_devices.py from the app's manifest. Do not edit by hand. -->
- **Forerunner:** Forerunner 70; Forerunner 165; Forerunner 165 Music; Forerunner 170; Forerunner 170 Music; Forerunner 245 Music; Forerunner 255; Forerunner 255 Music; Forerunner 255s; Forerunner 255s Music; Forerunner 265; Forerunner 265s; Forerunner 570 42mm; Forerunner 570 47mm; Forerunner 745; Forerunner 945; Forerunner 945 LTE; Forerunner 955 / Solar; Forerunner 965; Forerunner 970
- **fēnix:** fēnix 5 Plus; fēnix 5S Plus; fēnix 5X / tactix Charlie; fēnix 5X Plus; fēnix 6 Pro / 6 Sapphire / 6 Pro Solar / 6 Pro Dual Power / quatix 6; fēnix 6S Pro / 6S Sapphire / 6S Pro Solar / 6S Pro Dual Power; fēnix 6X Pro / 6X Sapphire / 6X Pro Solar / tactix Delta Sapphire / Delta Solar / Delta Solar - Ballistics Edition / quatix 6X / 6X Solar / 6X Dual Power; fēnix 7 / quatix 7; fēnix 7 Pro; fēnix 7 Pro - Solar Edition (no Wi-Fi); fēnix 7S; fēnix 7S Pro; fēnix 7X / tactix 7 / quatix 7X Solar / Enduro 2; fēnix 7X Pro; fēnix 7X Pro - Solar Edition (no Wi-Fi); fēnix 8 43mm; fēnix 8 47mm / 51mm / tactix 8 47mm / 51mm / quatix 8 47mm / 51mm; fēnix 8 Pro 47mm / 51mm / MicroLED / quatix 8 Pro 47mm / 51mm; fēnix 8 Solar 47mm; fēnix 8 Solar 51mm / tactix 8 Solar 51mm; fēnix 9 43mm; fēnix 9 47mm / 51mm; fēnix 9 Pro 43mm; fēnix 9 Pro 47mm; fēnix 9 Pro 51mm; fēnix 9 Pro Solar 47mm; fēnix 9 Pro Solar 51mm; fēnix E
- **epix:** epix (Gen 2) / quatix 7 Sapphire; epix Pro (Gen 2) 42mm; epix Pro (Gen 2) 47mm / quatix 7 Pro; epix Pro (Gen 2) 51mm / D2 Mach 1 Pro / tactix 7 – AMOLED Edition
- **Enduro:** Enduro 3; Enduro 4
- **Venu:** Venu 2; Venu 2 Plus; Venu 2S; Venu 3; Venu 3S; Venu 4 41mm; Venu 4 45mm / D2 Air X15; Venu Sq 2; Venu Sq 2 Music; Venu X1
- **vívoactive:** vívoactive 5; vívoactive 6
- **Instinct:** Instinct 3 AMOLED 45mm; Instinct 3 AMOLED 50mm; Instinct Crossover AMOLED
- **MARQ:** MARQ (Gen 2) Athlete / Adventurer / Captain / Golfer / Carbon Edition / Commander - Carbon Edition; MARQ (Gen 2) Aviator; MARQ (Gen 3) Athlete / Adventurer / Aviator / Commander / Golfer / Diver; MARQ Adventurer; MARQ Athlete; MARQ Aviator; MARQ Captain / MARQ Captain: American Magic Edition; MARQ Commander; MARQ Driver; MARQ Expedition; MARQ Golfer
- **Approach:** Approach S50; Approach S62; Approach S70 42mm; Approach S70 47mm; Approach S72 43mm; Approach S72 47mm
- **D2:** D2 Air X10; D2 Charlie; D2 Delta; D2 Delta PX; D2 Delta S; D2 Mach 1; D2 Mach 2; D2 Mach 2 Pro
- **Descent:** Descent G2; Descent Mk1; Descent Mk2 / Mk2i; Descent Mk2 S; Descent Mk3 43mm / Mk3i 43mm; Descent Mk3i 51mm
<!-- End of generated device list. -->

<a name="languages"></a>
## Supported Languages
Pacemaker (on-watch labels and settings) is translated into 36 languages:

Arabic, Bulgarian, Chinese (Simplified), Chinese (Traditional), Croatian, Czech, Danish, Dutch, English, Estonian, Finnish, French, German, Greek, Hebrew, Hungarian, Indonesian, Italian, Japanese, Korean, Latvian, Lithuanian, Malay, Norwegian, Polish, Portuguese, Romanian, Russian, Slovak, Slovenian, Spanish, Swedish, Thai, Turkish, Ukrainian, and Vietnamese.

If you notice an awkward translation in your language, please [get in touch](#contact).

<a name="credits"></a>
## Credits
- Numbers in [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) by Jeremy Tribby, under the SIL Open Font License
- Icons from [Material Symbols](https://fonts.google.com/icons) by Google, under the Apache License 2.0

<a name="changelog"></a>
## Changelog
- 1.0.0
    - First release on the Connect IQ Store
    - Crisp, smooth numbers and icons drawn as large as your screen allows, so they're easy to read while running
    - Pick a race from 1 mile to 50K or any custom distance, and set your goal as a finish time or a pace
    - See your goal before you start
    - 22 metrics, including lap pace, pace needed, time ahead or behind goal, heart rate zone, ascent and altitude
    - Support for 100 Garmin watches, from the fēnix 5 Plus to the fēnix 9 and Forerunner 970
    - Translated into 36 languages

<a name="website"></a>
## Maintaining the website
The site is GitHub Pages building this repository's `main` branch with Jekyll, the same as Walker's. There is no build
step or workflow: push to `main` and the site updates within a minute or two.

- `index.html` pulls the sections above out of this README, so edit the README to change the setup guide, FAQ, devices,
  languages or changelog. The latest changelog entry shows as the version in the hero.
- `_data/store.yml` holds the Connect IQ Store link and figures. Leave `url` empty until the app is published and the
  page shows "coming soon"; fill it in and the store badges, buy buttons and rating appear.
- Refresh the field gallery, the "Build your screen" demo and their icons after adding or changing a metric in the app:
  `python3 scripts/sync_metrics.py ../pacemaker`. It writes `_data/metrics.json` (names and labels in every language,
  straight from the app's strings) and `assets/site/img/metrics/`.
- Refresh the device list after adding watches to the app: `python3 scripts/sync_devices.py ../pacemaker` (path to the
  app repository checkout).
- `assets/site/`: styles, the simulated 5K race on the watch mock-ups, images and metric icons.

### Languages
The site is in the same 36 languages as the app. English lives at `/`, every other language at `/<code>/`
(for example `/de/` or `/zh-hans/`).

- `_data/languages.yml` lists the languages: folder code, the app's `resources-<ciq>` folder, native name,
  `hreflang`, and `dir: rtl` for Arabic and Hebrew.
- `_data/i18n/<code>.yml` holds every interface string for a language, with the same keys as `en.yml`.
  `watch_pace` and `watch_finish` must match the app's `LabelPace` and `LabelFinish` so the mock-ups match the watch.
- `_includes/readme/<code>.md` is the translated setup guide, FAQ and changelog, with the same `<a name="...">`
  markers as this README. The device list on every page comes from this README.
- `_includes/home.html` is the page itself; `index.html` and the generated `index-<code>.html` files only choose a
  language and a README.
- After adding a language or a string, run `python3 scripts/language_pages.py` to create any missing
  `index-<code>.html` pages, then `python3 scripts/language_pages.py --check` to find missing files, keys or markers.
- When this README's setup guide, FAQ or changelog changes, make the same change in each `_includes/readme/<code>.md`.
  Garmin's own menu names differ by language; the translated guides use the names we expect, and corrections from
  native speakers are welcome.

The app itself is closed source. © William Warby. All rights reserved.
