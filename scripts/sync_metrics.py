#!/usr/bin/env python3
"""Regenerate the field catalogue and its icons from the app repository.

The website's field gallery and the "build your screen" demo show every
metric the watch app offers, with the app's own icons, colours, names and
on-watch labels in every language. Run this whenever the app gains a metric
or changes an icon or a translation:

    python3 scripts/sync_metrics.py ../pacemaker

It writes _data/metrics.json (ids, colour groups, settings order and the
names, labels and slot titles per site language) and
assets/site/img/metrics/<id>-dark.svg / -light.svg (the icon with its
gradient and corner badge, as Icons.mc draws it on an AMOLED watch).
"""

from __future__ import annotations

import json
import re
import sys
from html import unescape
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
OUT_DATA = SITE / "_data/metrics.json"
OUT_ICONS = SITE / "assets/site/img/metrics"
GROUPS = ["time", "pace", "steps", "heart", "effort", "climb", "device", "goal"]
SLOTS = ["SettingTopMetric1", "SettingTopMetric2", "SettingMiddleMetric1",
         "SettingMiddleMetric2", "SettingBottomMetric1", "SettingBottomMetric2"]


def ints(text: str) -> list[int]:
    return [int(v, 0) for v in re.findall(r"0x[0-9A-Fa-f]+|\b\d+\b", text)]


def array(source: str, name: str) -> list[int]:
    body = re.search(rf"const {name} as Array<Number> = \[(.*?)\]", source, re.S).group(1)
    return ints(re.sub(r"//[^\n]*", "", body))


def strings(path: Path) -> dict[str, str]:
    text = path.read_text(encoding="utf-8")
    return {k: unescape(v) for k, v in re.findall(r'<string id="(\w+)">([^<]*)</string>', text)}


def labels(view: str) -> dict[str, str]:
    """Metric enum name -> label string id, following case fall-through."""
    result, pending = {}, []
    body = view[view.index("function labelFor("):]
    for line in body.splitlines():
        pending += re.findall(r"case Metric\.(\w+):", line)
        found = re.search(r"return Rez\.Strings\.(\w+);", line)
        if found:
            for name in pending:
                result[name] = found.group(1)
            pending = []
    return result


def badge_svg(badge: int, colour: str) -> str:
    """The corner badge, in the icon's 0..960 box (y from -960), as Icons.drawBadge draws it."""
    s = 960
    cx, cy, r = 0.78 * s, -s + 0.78 * s, 0.16 * s
    stroke = f'fill="none" stroke="{colour}" stroke-width="{s / 14:.0f}" stroke-linecap="round" stroke-linejoin="round"'

    def pts(*p):
        return " ".join(f"{cx + x * r:.0f},{cy + y * r:.0f}" for x, y in p)

    def line(x1, y1, x2, y2):
        return f'<path d="M{cx + x1 * r:.0f} {cy + y1 * r:.0f} L{cx + x2 * r:.0f} {cy + y2 * r:.0f}" {stroke}/>'

    def circle(dx, dy, k, filled):
        attrs = f'fill="{colour}"' if filled else stroke
        return f'<circle cx="{cx + dx * r:.0f}" cy="{cy + dy * r:.0f}" r="{k * r:.0f}" {attrs}/>'

    flag = line(-0.7, 1, -0.7, -1) + f'<polygon points="{pts((-0.7, -1), (1, -1), (0.55, -0.45), (1, 0.1), (-0.7, 0.1))}" fill="{colour}"/>'
    shapes = {
        1: circle(0, 0, 0.75, False) + line(-1, 1, 1, -1),
        2: f'<polygon points="{pts((0, -1), (1, 0.8), (-1, 0.8))}" fill="{colour}"/>',
        3: flag, 4: flag,
        5: circle(0, 0, 0.85, False) + circle(0, 0, 0.3, True),
        6: line(0, 1, 0, -1) + line(-0.75, -0.25, 0, -1) + line(0.75, -0.25, 0, -1),
        7: line(0, -1, 0, 1) + line(-0.75, 0.25, 0, 1) + line(0.75, 0.25, 0, 1),
        8: f'<polygon points="{pts((-0.7, -1), (1, 0), (-0.7, 1))}" fill="{colour}"/>',
        9: circle(-0.6, -0.6, 0.32, True) + circle(0.6, 0.6, 0.32, True) + line(-0.8, 0.8, 0.8, -0.8),
        10: circle(0, 0, 0.9, False) + line(0, 0, 0, -0.55) + line(0, 0, 0.45, 0),
    }
    return shapes[badge]


def icon_svg(path_d: str, top: int, bottom: int, badge: int, badge_colour: int) -> str:
    hexc = lambda c: f"#{c:06X}"
    body = f'<path d="{path_d}" fill="url(#g)"/>'
    if badge:
        cut = f'<circle cx="{0.78 * 960:.0f}" cy="{-960 + 0.78 * 960:.0f}" r="{0.25 * 960:.0f}" fill="#000"/>'
        body = (f'<mask id="m"><rect x="0" y="-960" width="960" height="960" fill="#fff"/>{cut}</mask>'
                f'<g mask="url(#m)">{body}</g>{badge_svg(badge, hexc(badge_colour))}')
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960">'
            f'<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{hexc(top)}"/>'
            f'<stop offset="1" stop-color="{hexc(bottom)}"/></linearGradient></defs>{body}</svg>\n')


def main() -> None:
    app = Path(sys.argv[1] if len(sys.argv) > 1 else "../pacemaker").resolve()
    metric_src = (app / "source/Metric.mc").read_text()
    icons_src = (app / "source/Icons.mc").read_text()
    names = dict((int(v), k) for k, v in re.findall(r"^\s+([A-Z_]+) = (\d+),?$", metric_src.split("enum Id")[1].split("}")[0], re.M))
    spec = array(icons_src, "SPEC")
    dark, light = array(icons_src, "DARK"), array(icons_src, "LIGHT")
    badge_dark, badge_light = array(icons_src, "BADGE_DARK"), array(icons_src, "BADGE_LIGHT")
    icon_files = re.findall(r'\("\w+", "(\w+)"\)', (app / "scripts/generate_vectors.py").read_text().split("ICONS = [")[1].split("]")[0])
    settings = (app / "resources/settings/settings.xml").read_text()
    first_list = re.search(r'topMetric1".*?</setting>', settings, re.S).group(0)
    order_and_ids = re.findall(r'value="(\d+)">@Strings\.(\w+)<', first_list)
    order = [int(v) for v, _ in order_and_ids]
    name_ids = {int(v): s for v, s in order_and_ids}
    label_ids = labels((app / "source/MetricValue.mc").read_text())
    assert len(spec) == len(names) == len(order), (len(spec), len(names), len(order))

    languages = re.findall(r"- code: (\S+)\n  ciq: (\S+)", (SITE / "_data/languages.yml").read_text())
    text = {}
    for code, ciq in languages:
        folder = "resources" if ciq == "eng" else f"resources-{ciq}"
        found = strings(app / folder / "strings/strings.xml")
        text[code] = {
            "names": [found[name_ids[i]] for i in range(len(spec))],
            "labels": [found[label_ids.get(names[i], "LabelTime")] for i in range(len(spec))],
            "slots": [found[s] for s in SLOTS],
            "none": found["MetricNone"],
        }

    metrics = []
    OUT_ICONS.mkdir(parents=True, exist_ok=True)
    for old in OUT_ICONS.glob("*.svg"):
        old.unlink()
    for i, packed in enumerate(spec):
        icon, group, badge = packed & 0x1F, (packed >> 5) & 7, packed >> 8
        d = re.search(r'd="([^"]+)"', (app / f"supporting-files/icons-svg/{icon_files[icon]}.svg").read_text()).group(1)
        for theme, palette, badges in (("dark", dark, badge_dark), ("light", light, badge_light)):
            (OUT_ICONS / f"{i}-{theme}.svg").write_text(icon_svg(d, palette[group * 2], palette[group * 2 + 1], badge, badges[badge]))
        metrics.append({"id": i, "key": names[i], "group": group, "badge": badge,
                        "mirror": icon_files[icon] == "sports_score"})

    OUT_DATA.write_text(json.dumps({"groups": GROUPS, "order": order, "metrics": metrics, "text": text},
                                   ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(metrics)} metrics, {len(text)} languages, {len(metrics) * 2} icons")


if __name__ == "__main__":
    main()
