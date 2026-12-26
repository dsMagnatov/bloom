#!/bin/sh
# Stamp every script tag with a hash of the scripts, so that a browser never
# pairs a new page with an old cached script. Run before committing.
cd "$(dirname "$0")" || exit 1
v=$(cat *.js | sha1sum | cut -c1-8)
sed -i -E "s/(<script src=\"[a-z]+\.js)(\?v=[0-9a-f]+)?\"/\1?v=$v\"/" index.html
echo "$v"
