#!/bin/sh
# usage: run-host.sh script.js  (time-limited)
D="$(cd "$(dirname "$0")" && pwd)"; B="${TMPDIR:-/tmp}/hd-host-build/hd-host"; mkdir -p "$(dirname "$B")" # own folder: macOS makes a folder called hd-host in the temporary folder
[ "$B" -nt "$D/host.m" ] || clang -fobjc-arc -w -framework Cocoa -framework WebKit -Wl,-rpath,/Applications/Sketch.app/Contents/Frameworks -o "$B" "$D/host.m" 2>/dev/null || exit 9
perl -e 'alarm 50; exec @ARGV' "$B" "$1" "$D/prelude.js" 2>&1 | grep -v 'Duplicate declaration'
