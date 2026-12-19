#!/bin/zsh
# Run from Finder even when Terminal hasn't loaded a Node version manager.
cd "${0:A:h}" || exit 1
if ! command -v node >/dev/null; then
  candidates=("$HOME"/.nvm/versions/node/*/bin/node(Nn) /opt/homebrew/bin/node(N) /usr/local/bin/node(N))
  if (( ! ${#candidates} )); then
    print 'Starhop: Ironfall needs Node.js to host a Wi-Fi game.'
    exit 1
  fi
  export PATH="${candidates[-1]:h}:$PATH"
fi
# The first run installs the two small packages the server needs.
if [[ ! -d hop/online/node_modules ]]; then
  print 'Setting up Starhop for the first time…'
  npm ci --prefix hop/online --no-audit --no-fund || exit 1
fi
exec node hop/online/server.mjs --wifi
