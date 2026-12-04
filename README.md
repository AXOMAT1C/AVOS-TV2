# AVOS TV (Samsung Tizen Web App)

Standalone Samsung Tizen 4K UHD TV App (\vos-tv.wgt\) and local Node.js preview/hub server (\serve-avos-tv.mjs\).

- Completely isolated from the main AVOS repository and local media catalog.
- Local-only defaults (\127.0.0.1:8095\, zero hardcoded LAN IPs or secrets).

## Quick Start (Local Preview)

\\\powershell
node serve-avos-tv.mjs
# Open http://127.0.0.1:8095/ (TV UI) or http://127.0.0.1:8095/remote (Remote)
\\\

## Package

The ready-to-install Tizen widget is located at \dist/avos-tv.wgt\.