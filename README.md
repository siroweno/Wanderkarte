# Wanderkarte

Web-App für Bergwanderungen in Europa: Karte mit Wanderwegen, Biwaks, Schutzdächern, Hütten und Wasser, ein Routenplaner mit Etappen und ein Reiseplaner, der Bahn, Bus, Fähre, Auto und Flug vergleicht. Reines JavaScript ohne Build.

Fragen, Fehler und Kontakt: bitte ein [Issue](../../issues) anlegen.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `app.js` | Bedienung, Orte, Routenideen, Suche |
| `karte.js`, `stil.js`, `relief.js`, `wege.js`, `hoehen.js`, `gestein.js`, `papier-werk.js` | Kartenzeichnung mit MapLibre |
| `planer.js` | Routenplaner |
| `reise.js` | Reiseplaner: Verbindungen, Auto, Flugstrecken, Hunderegeln |
| `touren.js` | eigene Touren, im Browser gespeichert |
| `netlify/functions/touren-api` | optionaler Online-Speicher für Touren |
| `skripte/reise/fluege.py` | baut `data/fluege.json` |

Kartenkacheln und Ortsdaten sind wegen ihrer Größe nicht enthalten. Ohne sie startet die App, zeigt aber nicht alle Orte und Wege.

Der Online-Speicher braucht die Umgebungsvariable `TOUREN_ZUGANG_SHA256` mit dem SHA-256 des Zugangsschlüssels. Der Schlüssel selbst gehört nie in den Code.

## Dienste und Daten

- Fahrpläne: [Transitous](https://transitous.org/), [Quellen der Fahrpläne](https://transitous.org/sources/). Freier Dienst von Freiwilligen, bitte sparsam und nicht gewerblich nutzen.
- Straßen- und Fußwege: Server des [FOSSGIS e. V.](https://www.fossgis.de/) mit OSRM und Valhalla
- Karte: [OpenFreeMap](https://openfreemap.org/), OpenMapTiles, © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende (ODbL)
- Relief: [Mapterhorn](https://mapterhorn.com/)
- Flughäfen: [OurAirports](https://ourairports.com/data/), gemeinfrei
- Flugstrecken in `data/fluege.json`: abgeleitet aus [typical-flight-routes](https://github.com/geocanvas-app/typical-flight-routes) und ADSB.lol, Lizenz [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)

## Lizenz

Eigener Code: MIT, siehe `LICENSE`. Fremde Teile behalten ihre Lizenz: siehe `FREMDE-LIZENZEN.md`.
