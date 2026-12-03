#!/bin/sh
# usage: runbench.sh <which> <routes-json>
SP=/private/tmp/claude-501/-Users-xiaoxuansu/e838ebd8-e24c-4a20-a0c3-f1dd4bd88bea/scratchpad
cd ~/second-guess && node tools/build-proto.mjs $SP/bench.html 2>/dev/null >/dev/null
cd $SP && printf '<!doctype html><meta charset="utf-8">' > bench-page.html && cat bench.html >> bench-page.html
pkill -f "remote-debugging-port=9225"; sleep 0.5
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9225 --user-data-dir=$SP/chrome-prof "file://$SP/bench-page.html" >/dev/null 2>&1 &
sleep 2
sed "s/WHICH/'$1'/; s/ROUTES/$2/" bench-all.js > _all.js; node bench.mjs _all.js
