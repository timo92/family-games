// Eigene Liste für „Schwer“: viele Wörter mit mehreren Bedeutungen, dazu Orte, Berufe und Abstraktes.
// Höchstens 9 Buchstaben, damit die Karten auf ein Handy passen.
export const HARD_WORDS = `
Absatz Abzug Akt Aktie Akzent Alarm Alibi Amt Anhänger Anlage Anlauf Anschlag Anstoß Antrag Anzeige Anzug Arm Aufgabe
Auflage Auflauf Aufnahme Aufsatz Auftrag Auftritt Auszug Bahn Balance Ball Band Bande Bank Bar Base Batterie Bauer Becken
Beruf Bescheid Besuch Beweis Bienenstich Birne Blase Blatt Blende Block Blüte Bock Boden Bogen Börse Bote Boxer Brause
Bremse Bruch Brücke Bug Bühne Bund Chance Charakter Chef Chor Chronik Code Dame Decke Diät Dichtung Dietrich Diktat Doktor
Doppel Drama Drang Druck Durchfall Ebene Echo Ehre Eile Einfall Einsatz Eintrag Einzug Energie Engel Entwurf Epoche Erbe
Erfolg Ernst Ersatz Exil Fach Faden Fahne Fall Falle Fassung Feder Fehler Feige Feld Fessel Figur Filter Finale Firma
Fliege Flucht Flügel Fluss Folge Form Formel Fracht Frage Freiheit Frieden Front Frist Führung Funk Futter Gang Gas Gebiet
Geduld Gefühl Gegner Gehalt Geheimnis Geist Gelenk Gemälde General Genie Gericht Geschäft Geschirr Gesicht Gewicht Gewinn
Gier Gitter Glück Golf Grad Graf Grenze Griff Grund Gruppe Gut Hafen Hahn Haken Haltung Handel Harz Haufen Hebel Heimat
Held Hering Hof Hölle Humor Idee Imker Impuls Instinkt Intrige Ironie Irrtum Isar Jagd Jaguar Jahr Jura Justiz Kamm Kanal
Kanzel Kapelle Kapital Kapsel Karte Karriere Kater Kiefer Klage Klammer Klasse Klatsch Klima Knoten Kohle Kolonie Kompott
Konflikt König Kontakt Konto Kontrolle Konzern Kopie Korn Kost Kraft Kran Krebs Kreis Kreuz Kritik Krone Kultur Kunde Kunst
Kupplung Kur Kurs Ladung Lager Laster Lauf Laune Läufer Lehre Leitung Leiter Lerche Liga Linie Linse List Loge Logik Lohn
Lösung Lücke Luxus Macht Magie Mal Mandel Mangel Marke Markt Marsch Maß Masse Maßstab Matrix Melone Menge Messe Methode Miene
Mine Mission Mitte Mode Modell Moment Montage Moral Motiv Mühle Mut Muster Mutter Mythos Nachricht Nagel Natur Neid Netz
Niete Norden Note Notar Null Nummer Opfer Optik Orden Ordnung Organ Otter Pakt Panik Partei Partie Pass Passage Pause Pech
Periode Pfand Pflaster Pflicht Phase Pik Plan Platte Platz Pointe Pol Politik Pony Posten Praxis Preis Presse Prinzip Probe
Profil Programm Prozess Prüfung Puls Pumpe Punkt Quartett Quote Rahmen Rampe Rand Rang Rat Rätsel Raum Rausch Recht
Rede Reform Regel Region Register Reif Reihe Reise Reiz Rekord Rente Reserve Revier Revue Richter Riegel Ring Risiko Riss
Rolle Rost Route Ruf Ruhe Ruhm Runde Sage Saison Satz Satellit Schach Schalter Scham Schatten Schein Scherz Schicht Schicksal
Schild Schimmel Schlag Schlange Schloss Schluss Schnitt Schock Schuld Schuppen Schwarm Schweif Schwung Seite Sekte Sender
Serie Siegel Signal Sinn Sitz Skandal Sohle Spalte Spannung Sperre Spiel Spitze Sprache Sprung Spur Staat Stamm Stand Start
Station Statue Steuer Stich Stiftung Stil Stille Stimme Stimmung Stock Stoff Stollen Strafe Strahl Strategie Strauß Strecke
Streich Streit Strich Strom Stück Stütze Stufe Sucht Süden Symbol System Szene Tadel Takt Talent Tarif Tat Tau Taufe Teil
Tempo Termin Theorie Thema Tief Titel Ton Tor Tour Tracht Training Trauer Treffer Trend Treue Trick Trieb Tritt Trumpf Tusche
Typ Übung Ufer Umfang Umlauf Umschlag Umweg Union Unruhe Urkunde Ursprung Urteil Verdacht Verkehr Verlag Vers Vertrag Visum
Volumen Vorsatz Vorteil Vortrag Wache Wahl Wahnsinn Wahrheit Wandel Wappen Warnung Wechsel Weiche Weisheit Welle Wende Wert
Westen Wette Widder Wille Winkel Wirt Wirtschaft Wirbel Wissen Wunder Würde Würfel Wurf Zauber Zeche Zeichen Zeile Zeit Zelle
Zensur Zentrum Zettel Zeugnis Ziel Ziffer Zins Zoll Zone Zufall Zug Zugabe Zukunft Zunft Zweck Zweifel Zylinder
Anwalt Bäcker Berater Diplomat Fahrer Förster Gärtner Kellner Makler Matrose Pfarrer Schmied Schneider Schaffner Spieler
Tischler Wächter Berlin Bremen Kairo Köln London Madrid Moskau Paris Rom Tokio Venedig Wien Zürich Ägypten Brasilien China
Hamburger Indien Island Japan Kanada Kuba Mexiko Norwegen Peru Schweiz Türkei
`.trim().split(/\s+/).filter((word) => [...word].length <= 9);
