# Zľavkarty – PWA na vernostné karty

Statická aplikácia (HTML + JS, bez servera a bez buildu). Dáta sa ukladajú lokálne v zariadení (localStorage).

## Nasadenie (zadarmo)

Kamera a offline režim potrebujú **HTTPS**. Ktorákoľvek z týchto možností stačí:

- **GitHub Pages** – nahraj obsah priečinka do repozitára → Settings → Pages → Deploy from branch `main` / root.
- **Netlify Drop** – na app.netlify.com/drop pretiahni celý priečinok.
- **Cloudflare Pages** – Upload assets → nahraj priečinok.

## Inštalácia na iPhone

1. Otvor URL v **Safari**.
2. Zdieľať → **Pridať na plochu**.
3. Spusti z plochy – beží na celú obrazovku, aj offline.

## Súbory

- `index.html` – rozloženie a štýly
- `app.js` – logika (karty, krajiny SK/CZ/AT, skener, záloha)
- `sw.js` – offline cache (pri úprave súborov zvýš `V = 'zlavkarty-vN'`)
- čítanie kódov – CDN jsDelivr, cache v service workeri: (zxing-wasm 2.2.4 – zxing-cpp, Apache-2.0)
- generovanie kódov – CDN jsDelivr: (bwip-js 4.5.1, MIT)

## Formát zálohy

`{ "app": "zlavkarty", "v": 1, "cards": [ { "name", "number", "format", "countries": ["SK"], "color", "note", "fav" } ] }`
