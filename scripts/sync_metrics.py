#!/usr/bin/env python3
"""Regenerate the field catalogue, settings and icons from the app repository.

The website's field gallery and setup page show every metric and setting the
watch app offers, with the app's own icons, names and on-watch labels in every
language, and build setup codes the app reads. Run this whenever the app
gains a metric or setting or changes an icon or a translation:

    python3 scripts/sync_metrics.py ../pacemaker

It writes _data/metrics.json (ids, colour groups, settings order, the app's
settings with their translated titles and options, the setup code key table,
and the names, labels and slot titles per site language) and
assets/site/img/metrics/<id>-dark.svg / -light.svg (the app's own icon files,
Walker Pro's artwork with its group gradient and corner badge).
"""

from __future__ import annotations

import importlib.util
import json
import re
import sys
from html import unescape
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
OUT_DATA = SITE / "_data/metrics.json"
OUT_ICONS = SITE / "assets/site/img/metrics"
GROUPS = ["time", "pace", "steps", "heart", "effort", "climb", "device", "goal"]
SLOTS = ["SettingTopMetric1", "SettingTopMetric2", "SettingMiddleMetric1", "SettingMiddleMetric2",
         "SettingBottomMetric1", "SettingBottomMetric2", "SettingMiddleMetric3"]
# App settings the setup page offers outside the field slots, in page order
GOAL_SETTINGS = ["goalRace", "customDistance", "goalUnits", "goalType", "goalTime", "goalPace"]
OPTION_SETTINGS = ["units", "titles", "colourByTarget", "aheadColour", "behindColour", "whiteLines", "lapCorrection",
                   "paceSmoothing", "cadenceSmoothing", "heartRateSmoothing", "powerSmoothing"]


def load(path: Path, name: str):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def strings(path: Path) -> dict[str, str]:
    text = path.read_text(encoding="utf-8")
    # scope="settings" marks the strings the watch itself never loads; the site reads them all
    return {k: unescape(v) for k, v in re.findall(r'<string id="(\w+)"[^>]*>([^<]*)</string>', text)}


def settings_spec(app: Path) -> dict:
    """Each app setting: string ids for its title and prompt, its type and its list entries"""
    # The settings page shows only the setup code and the goal; the other settings (fields, layout, options)
    # are kept, with their lists and strings, in supporting-files/hidden-settings.xml.
    xml = (app / "resources/settings/settings.xml").read_text()
    hidden = app / "supporting-files/hidden-settings.xml"
    if hidden.exists():
        xml += hidden.read_text()
    out = {}
    for block in re.findall(r"<setting .*?</setting>", xml, re.S):
        prop = re.search(r"@Properties\.(\w+)", block).group(1)
        title = re.search(r'title="@Strings\.(\w+)"', block).group(1)
        prompt = re.search(r'prompt="@Strings\.(\w+)"', block)
        kind = re.search(r'type="(\w+)"', block).group(1)
        entries = [(int(v), s) for v, s in re.findall(r'value="(-?\d+)">@Strings\.(\w+)<', block)]
        out[prop] = {"title": title, "prompt": prompt.group(1) if prompt else None, "type": kind, "entries": entries}
    return out


def defaults(app: Path) -> dict:
    text = (app / "resources/properties/properties.xml").read_text()
    convert = {"number": int, "float": float, "boolean": lambda v: v == "true", "string": str}
    return {p: convert[k](v) for p, k, v in re.findall(r'<property id="(\w+)" type="(\w+)">([^<]*)</property>', text)}


def main() -> None:
    app = Path(sys.argv[1] if len(sys.argv) > 1 else "../pacemaker").resolve()
    metric_src = (app / "source/Metric.mc").read_text()
    names = dict((int(v), k) for k, v in re.findall(r"^\s+([A-Z_]+) = (\d+),?$", metric_src.split("enum Id")[1].split("}")[0], re.M))
    icons = load(app / "scripts/generate_icons.py", "generate_icons")
    setup = load(app / "scripts/setup_code.py", "setup_code")
    spec = settings_spec(app)
    order_and_ids = [(v, s) for v, s in spec["topMetric1"]["entries"]]
    order = [v for v, _ in order_and_ids]
    name_ids = dict(order_and_ids)
    pack = load(app / "scripts/pack_labels.py", "pack_labels")
    # Metric enum name -> label string id (the watch packs its labels into one string in Metric.Id order)
    label_ids = dict(pack.LABELS)
    typical = re.findall(r'"([^"]*)"', metric_src.split("TYPICAL")[1].split("]")[0])
    assert len(icons.METRICS) == len(names) == len(order) == len(typical), (len(icons.METRICS), len(names), len(order), len(typical))

    languages = re.findall(r"- code: (\S+)\n  ciq: (\S+)", (SITE / "_data/languages.yml").read_text())
    text = {}
    for code, ciq in languages:
        folder = "resources" if ciq == "eng" else f"resources-{ciq}"
        found = strings(app / folder / "strings/strings.xml")
        settings = {}
        for prop in GOAL_SETTINGS + OPTION_SETTINGS + ["layout", "setupCode"]:
            s = spec[prop]
            settings[prop] = {"title": found[s["title"]], "prompt": found[s["prompt"]] if s["prompt"] else "",
                              "options": [found[e] for _, e in s["entries"]]}
        text[code] = {
            "names": [found[name_ids[i]] for i in range(len(names))],
            "labels": [found[label_ids.get(names[i], "LabelTime")] for i in range(len(names))],
            "slots": [found[s] for s in SLOTS],
            "none": found["MetricNone"],
            # The words the watch puts on its alerts, in the order its AlertScreen.Word enum reads them
            "alerts": [found[s] for s in pack.ALERT_WORDS],
            "settings": settings,
        }

    metrics = []
    OUT_ICONS.mkdir(parents=True, exist_ok=True)
    for old in OUT_ICONS.glob("*.svg"):
        old.unlink()
    fields = app / "resources/drawables/fields"
    for i, (icon, group) in enumerate(icons.METRICS):
        (OUT_ICONS / f"{i}-dark.svg").write_text((fields / f"{icon}.svg").read_text())
        (OUT_ICONS / f"{i}-light.svg").write_text((fields / f"{icon}_light.svg").read_text())
        if i in icons.GOAL_COLOURED:
            for ink in icons.INKS:
                (OUT_ICONS / f"{i}-{ink}.svg").write_text((fields / f"{icon}_{ink}.svg").read_text())
        metrics.append({"id": i, "key": names[i], "group": group, "typical": typical[i]})

    props = defaults(app)
    settings = {
        "goal": GOAL_SETTINGS,
        "options": OPTION_SETTINGS,
        "types": {p: spec[p]["type"] for p in GOAL_SETTINGS + OPTION_SETTINGS + ["layout"]},
        "values": {p: [v for v, _ in spec[p]["entries"]] for p in GOAL_SETTINGS + OPTION_SETTINGS + ["layout"]},
        "defaults": {p: props[p] for _, p, _ in setup.KEYS},
        "keys": [{"key": k, "property": p, "type": t} for k, p, t in setup.KEYS],
    }
    OUT_DATA.write_text(json.dumps({"groups": GROUPS, "order": order, "metrics": metrics, "settings": settings, "text": text},
                                   ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(metrics)} metrics, {len(text)} languages, {len(metrics) * 2} icons, {len(setup.KEYS)} setup keys")


if __name__ == "__main__":
    main()
