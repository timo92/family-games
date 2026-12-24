// Eigene Wortliste. Höchstens 9 Buchstaben, damit die Karten auf ein Handy passen.
export const WORDS = `
Abend Acker Adler Affe Akku Album Alge Alpen Ameise Ampel Angel Anker Antenne Apfel Arzt Asche Ast Atlas Auge Aufzug
Bach Backofen Bad Bahn Balken Ball Ballett Banane Band Bank Bär Bart Batterie Bauch Bauer Baum Becher Beere Bein Berg
Besen Bett Beutel Biber Biene Bier Bild Birne Blatt Blech Blitz Block Blume Boden Bogen Bohne Bombe Boot Boxer Brand
Braut Bremse Brett Brief Brille Brot Bruch Brücke Brunnen Brust Buch Bühne Burg Büro Bus Busch Butter Bürste
Clown Computer Dach Dachs Dampf Daumen Decke Degen Deich Detektiv Diamant Dieb Dinner Dirigent Dorf Dose Drache Draht
Dschungel Düne Dünger Dusche Ecke Efeu Ei Eiche Eimer Eis Eisen Elefant Ente Erbse Erde Esel Essig Eule Europa Fabrik
Faden Fahne Fahrrad Falle Falter Familie Farbe Fass Feder Feier Feile Feld Fell Fenster Ferien Feuer Fieber Film Finger
Fisch Flasche Flamme Fliege Flöte Floh Flügel Flur Fluss Föhn Form Foto Frosch Frucht Fuchs Funke Fuß Futter Gabel Gans
Garten Gas Gast Gebiss Geist Geld Gemüse Gepäck Gericht Gewitter Gift Gipfel Gitarre Glas Glocke Glück Gold Golf Grab
Gras Grenze Grill Gürtel Gurke Haar Hafen Hagel Hahn Haken Hals Hammer Hamster Hand Handy Harfe Hase Haube Haut Hebel
Hecke Heft Held Helm Hemd Herbst Herd Herz Heu Hexe Himmel Hirsch Hitze Hobel Hochzeit Höhle Holz Honig Horn Hose Hotel
Hügel Huhn Hund Hut Igel Insekt Insel Jacke Jäger Joghurt Jubiläum Käfer Käfig Kaffee Kaktus Kalender Kamel Kamera Kamin
Kamm Kanal Kanne Kanone Kapitän Kappe Karotte Karte Käse Kasse Kasten Katze Keks Keller Kerze Kette Keule Kiefer Kino
Kiosk Kirche Kirsche Kissen Kiste Klammer Klavier Klee Kleid Klinge Kloster Knochen Knopf Knoten Koch Koffer Kohle Komet
Kompass König Konzert Kopf Korb Korken Kran Kranz Kraut Kreide Kreis Kreuz Krone Krug Kuchen Kugel Kuh Kurve Labor Lachs
Laden Lampe Land Lappen Laser Laub Laus Lawine Leder Lehrer Leiter Leopard Licht Linse Lippe Loch Löffel Löwe Luft Lupe
Magnet Maler Mantel Märchen Marke Markt Maske Mast Mauer Maus Meer Mehl Messer Meteor Miete Milch Mine Mond Moos Motor
Möwe Mücke Mühle Müll Münze Museum Musik Muster Mutter Nabel Nacht Nadel Nagel Narbe Nase Nebel Nest Netz Note Nudel
Nuss Oase Ofen Ohr Öl Olive Oper Orange Orden Orgel Orkan Oscar Ozean Paket Palast Palme Panzer Papagei Papier Pappe
Park Pass Pause Perle Pfanne Pfau Pfeffer Pfeife Pfeil Pferd Pflaster Pilot Pilz Pinguin Pinsel Pirat Pizza Planet
Platte Podest Pokal Polizei Post Prinz Puppe Puzzle Pyramide Qualle Quelle Rad Radio Rakete Rasen Ratte Räuber Rauch
Raupe Regal Regen Reifen Reis Restaurant Rezept Riese Rinde Ring Ritter Roboter Rock Rohr Rolle Roman Rose Rost Rücken
Ruder Säge Salat Salz Samen Sand Sattel Säule Schach Schaf Schal Schale Schatten Schatz Schaufel Schein Schere Schiff
Schild Schinken Schlange Schlitten Schloss Schnabel Schnecke Schnee Schnur Schrank Schraube Schuh Schule Schwamm Schwan
See Segel Seife Seil Sekt Senf Sessel Sieb Siegel Silber Sirene Socke Sofa Sommer Sonne Spargel Spiegel Spinne Spion
Spitze Sport Spritze Spur Stab Stachel Stadion Stadt Stall Stamm Star Staub Stein Stempel Stern Steuer Stich Stiefel
Stift Stirn Stock Strand Strauß Strom Strumpf Stube Stufe Stuhl Sturm Sumpf Suppe Tafel Tank Tanne Tanz Tasche Tasse
Taube Taucher Taxi Tee Teich Teig Teller Tempel Teppich Theater Tiger Tinte Tisch Toast Tonne Topf Tor Torte Tour Traube
Traum Treppe Tresor Trommel Tropfen Trompete Tuch Tulpe Tunnel Turm Tür Uhr Umzug Urlaub Vampir Vase Vater Ventil Verband
Virus Vogel Vorhang Vulkan Waage Waffel Wagen Wal Wald Walze Wand Wanne Wappen Wäsche Wasser Watte Wecker Weg Weide Wein
Welle Welt Wespe Weste Wiese Wind Winter Wippe Witz Woche Wolf Wolke Wolle Wurm Wurst Wurzel Wüste Zahn Zange Zaun Zebra
Zeiger Zeitung Zelt Zeuge Ziege Ziegel Zirkus Zitrone Zoo Zopf Zucker Zug Zunge Zwerg Zwiebel
`.trim().split(/\s+/).filter((word) => [...word].length <= 9);
