# Family Games

Familienspiele im Browser mit Live-Updates. Eine Person erstellt einen Raum, die anderen treten mit Raumcode und Name bei. Zur Auswahl stehen Just One und Codenames.

## Einrichtung

1. **Datenbankregeln:** Den Inhalt von `database.rules.json` in der Firebase-Konsole unter Realtime Database → Regeln einfügen und veröffentlichen.
2. **GitHub Pages:** Settings → Pages → Deploy from a branch → `main`, Ordner `/ (root)`.

Die Seite braucht keinen Build-Schritt. `vendor/firebase.js` ist das gebündelte Firebase-SDK (`npm run vendor` baut es neu).

## Pausieren und wieder einschalten

- **Abschalten:** Settings → Pages → „Unpublish site“, in Firebase unter Authentication die Anmeldemethode „Anonym“ deaktivieren.
- **Einschalten:** „Anonym“ wieder aktivieren und einen beliebigen Commit auf `main` bringen. Einen eigenen Schalter hat GitHub dafür nicht, erst der neue Commit veröffentlicht die Seite wieder.

## Alte Räume

Räume werden 7 bis 8 Tage nach der letzten Nutzung gelöscht. Das übernimmt die Seite selbst, sobald jemand irgendeinen Raum öffnet. `activity/<raumcode>` hält die letzte Nutzung fest, und die Regeln erlauben das Löschen erst nach Ablauf der Frist.

## Weiteres Spiel hinzufügen

Ein Modul unter `js/games/` anlegen, in `js/games/index.js` eintragen und die Regeln um `games/<id>` ergänzen, samt der Löschregel (`.write` direkt unter `$code`).

## Testen

`npm install`, dann `npm test`. Das startet die Firebase-Emulatoren (Java nötig) und spielt mit fünf Browsern eine Partie durch. Zum Ausprobieren von Hand die Emulatoren starten und die Seite lokal mit `?emulator` öffnen.
