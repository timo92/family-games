# Family Games

Familienspiele im Browser mit Live-Updates. Eine Person erstellt einen Raum, die anderen treten mit Raumcode und Name bei. Das erste Spiel ist Just One.

## Einrichtung

1. **Datenbankregeln:** Den Inhalt von `database.rules.json` in der Firebase-Konsole unter Realtime Database → Regeln einfügen und veröffentlichen.
2. **GitHub Pages:** Settings → Pages → Deploy from a branch → `main`, Ordner `/ (root)`.

Die Seite braucht keinen Build-Schritt. `vendor/firebase.js` ist das gebündelte Firebase-SDK (`npm run vendor` baut es neu).

## Weiteres Spiel hinzufügen

Ein Modul unter `js/games/` anlegen, in `js/games/index.js` eintragen und die Regeln um `games/<id>` ergänzen.

## Testen

`npm install`, dann `npm test`. Das startet die Firebase-Emulatoren (Java nötig) und spielt mit fünf Browsern eine Partie durch. Zum Ausprobieren von Hand die Emulatoren starten und die Seite lokal mit `?emulator` öffnen.
