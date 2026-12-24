#!/bin/bash
# Every test of the site, on this computer, as GitHub runs them before a change goes live (.github/workflows/site.yml):
#   scripts/test.sh                        # builds the site, then all of it (a few minutes)
#   scripts/test.sh unit                   # no browsers: setup codes, saved setups, drawings, translations, links (seconds)
#   scripts/test.sh browser [options]      # the browser tests; options go to Playwright, e.g. --project=iphone -g "stops"
#   scripts/test.sh live                   # a new visitor's path on the live site itself
# Where only a Chromium is installed, PW_CHROMIUM=/path/to/it runs the browser tests in that alone.
set -eu
cd "$(dirname "$0")/.."
what="${1:-all}"
[ $# -gt 0 ] && shift
case "$what" in all|unit|browser|live) ;; *) sed -n '2,7p' "$0"; exit 2 ;; esac
[ -d tests/node_modules ] || (cd tests && npm ci --no-fund --no-audit)
if [ "$what" != unit ] && [ -z "${PW_CHROMIUM:-}" ]; then (cd tests && npx playwright install chromium webkit firefox >/dev/null); fi
[ "$what" = live ] || scripts/build.sh
case "$what" in all|unit) (cd tests && npm run --silent unit) ;; esac
case "$what" in all|browser) (cd tests && npm run --silent browser -- "$@") ;; esac
if [ "$what" = live ]; then (cd tests && npm run --silent live -- --project=desktop --project=iphone "$@"); fi
