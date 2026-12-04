# AVOS TV 2 (Samsung Tizen Web App)

Standalone Samsung Tizen 8.0 (2024+ 4K UHD) TV App (`dist/avos-tv-2.wgt`, Package `avosTV0002`) and local Node.js preview/hub server (`serve-avos-tv.mjs`).

- Eigenstaendiges paralleles Repository — klar getrennt von `AVOS`, dem aelteren `AVOS-TV` und dem rein lokalen `AVOS OmniCatalog`.
- Keine fremden/hartcodierten LAN-IPs, keine Datenbanken, keine Geheimnisse (Standard: `127.0.0.1:8095`).

## Lokal starten

```powershell
node serve-avos-tv.mjs
# TV-Oberflaeche: http://127.0.0.1:8095/
# Fernbedienung: http://127.0.0.1:8095/remote
```

## GitHub verbinden

```powershell
git remote add origin https://github.com/AXOMAT1C/AVOS-TV-2.git
git push -u origin main
```
