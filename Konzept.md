# Aufstieg – Spielkonzept und Umsetzungsplan

Dec 13, 2026 · @Sebastian

## Kurzfassung

Aufstieg (Arbeitstitel) ist ein minimalistisches Kletter-Roguelite im Hochformat für den Browser. Die Figur springt automatisch, du lenkst mit zwei Bildschirmhälften, geschossen wird automatisch. Alle 1.200 m (etwa 80 Sekunden) wartet ein Boss. Ein Run dauert 2 bis 15 Minuten, ein Neustart eine Sekunde.

**Kernschleife**

1. Klettern (ca. 80 s): Plattformen, vereinzelte Gegner, Münzen. In der Mitte des Abschnitts wartet eine Perk-Truhe.
2. Der Bossboden rastet ein, Bosskampf (ca. 30–60 s).
3. Perk wählen: 1 aus 3.
4. Neuer Abschnitt mit neuer Plattformart und neuer Farbpalette, weiter bei 1.
5. Tod: Ergebnis mit Höhe, Rekord und Münzen, dann Werkstatt oder sofort „Nochmal“.

**Struktur:** 5 Abschnitte mit 5 Bossen, der Gipfel liegt bei 6.000 m. Wer den fünften Boss besiegt, bekommt eine Belohnung und klettert im Endlosmodus weiter: Die Bosse kehren in Zufallsreihenfolge und je eine Stufe stärker zurück. Dein Rekord zählt die Höhe in Metern.

**Designsäulen**

- **Eine Hand, zwei Zonen:** Links/rechts drücken ist die gesamte Steuerung.
- **Tod sofort verstanden, Neustart sofort:** Jeder Tod hat eine klar sichtbare Ursache, kein Menü zwischen Tod und neuem Run.
- **Jeder Run anders:** Perks aus Truhen und Bossen formen pro Run einen eigenen Build.
- **Jeder Run zählt:** Münzen bleiben immer, schon der erste kurze Run bringt zwei Upgrades.
- **Form und Farbe verraten die Funktion:** Hintergrund, Plattformen und Gefahren sind nie zu verwechseln.

## Steuerung

Die ganze Steuerung läuft über zwei Bildschirmhälften, im Klettern wie im Bosskampf. Nur die Sprungregel wechselt: Beim Klettern springt die Figur immer, im Bosskampf nur, solange du drückst.

| Eingabe | Klettern | Bosskampf |
| --- | --- | --- |
| Kein Finger | Senkrechter Dauersprung | Figur steht still |
| Linke Hälfte halten | Nach links lenken | Dauersprung nach links |
| Rechte Hälfte halten | Nach rechts lenken | Dauersprung nach rechts |
| Mittelstreifen halten oder beide Hälften gleichzeitig | Senkrecht, kein Lenken | Senkrechter Dauersprung |
| Loslassen in der Luft | Seitentempo baut in 0,15 s ab | Wie beim Klettern, nach der Landung steht die Figur |
| PC | A/D oder Pfeiltasten | dazu W, Pfeil hoch oder Leertaste für den senkrechten Sprung |

Die linke Hälfte reicht von 0 bis 44 % der Breite, der Mittelstreifen von 44 bis 56 %, die rechte Hälfte von 56 bis 100 %.

- **Ausweichen nur im Sprung:** Am Boden läuft die Figur nicht. Seitliche Bewegung gibt es nur in der Luft.
- **Fokus (nur Bosskampf):** Steht die Figur 0,4 s am Boden still, macht sie 50 % mehr Schaden, bis sie wieder springt. Stehen wird belohnt, und viele Bossangriffe bestrafen genau das.
- **Screen-Wrap** gilt in beiden Phasen, im Bosskampf ist er ein Fluchtweg.
- **Feste Sprunghöhe im Bosskampf:** 300 E für alle Charaktere, damit Bodenwellen und Schwinger verlässlich lernbar sind.
- **Touch-Bereich:** Der ganze Bildschirm außer der Kopfleiste (Pause-Knopf oben rechts). Jeder Finger wird einzeln verfolgt.
- **Einstieg:** Beim ersten Bosskampf erscheint einmal der Hinweis „Halten = springen · Loslassen = stehen“.

## Kletterphase

Jeder Abschnitt ist 1.200 m hoch, dauert etwa 80 Sekunden und fügt eine neue Plattformart hinzu. Die Kamera bewegt sich nur nach oben. Wer unter den unteren Bildschirmrand fällt, stirbt. Alle 500 m erscheint eine Höhenmarke mit kurzem Ton.

**Abschnitte und Plattformen**

| Abschnitt | Name | Neue Plattformart | Verhalten |
| --- | --- | --- | --- |
| 1 | Morgen | Normal | Trägt immer, dunkle Fläche |
| 2 | Wald | Beweglich | Pendelt seitlich, Pfeil-Markierung |
| 3 | Dämmerung | Zerbrechlich | Gestrichelt, trägt einen Sprung und zerfällt dann |
| 4 | Nacht | Halbsprung | Kurz und dick, gibt nur die halbe Sprunghöhe |
| 5 | Gipfel | Blinkend | Wechselt im Takt sichtbar/unsichtbar, trägt nur sichtbar |
| Endlos | Über den Wolken | alle gemischt | Anteil schwieriger Arten steigt pro Stufe |

Dazu kommen in jedem Abschnitt:

- **Federn** auf Plattformen: Supersprung, etwa 1.080 E hoch.
- **Münzen** in Gruppen zu 3 bis 5, zusammen etwa 80 pro Abschnitt.
- **Perk-Truhe** bei 50 % des Abschnitts (600 m): Berühren öffnet die Perk-Wahl. Sie steht auf einer Plattform, die einen kleinen Umweg vom Idealweg entfernt liegt. Wer sie verpasst, kann nicht zurück.

**Regeln für den Generator**

- Der senkrechte Abstand zur nächsten tragenden Plattform ist nie größer als 80 % der Sprunghöhe (240 E), der seitliche nie größer als 300 E, Screen-Wrap eingerechnet.
- Zerbrechliche und blinkende Plattformen sind nie der einzige Weg. Auf eine Halbsprung-Plattform folgt immer eine Plattform höchstens 120 E darüber.
- Innerhalb eines Abschnitts werden die Abstände größer und die Plattformen schmaler. Der Abschnitt beginnt leicht und endet schwer.
- Gegner, Federn und Truhen blockieren nie den einzigen Weg.
- Alles läuft über einen Seed. So ist eine tägliche Herausforderung mit gleichem Level für alle möglich.

**Gegner** (höchstens 2 gleichzeitig sichtbar, Dichte steigt von 1 pro 250 m auf 1 pro 120 m)

| Gegner | ab Abschnitt | Verhalten |
| --- | --- | --- |
| Schwebling | 1 | Schwebt still, Berührung kostet ein Herz |
| Pendler | 2 | Fliegt seitlich hin und her, nutzt Screen-Wrap |
| Schütze | 3 | Schießt alle 2,5 s eine langsame Kugel nach unten |
| Stachelkugel | 4 | Unzerstörbares Hindernis, nur ausweichen |

- **Draufspringen** von oben macht 20 Schaden (Brocken: 60), danach springt die Figur 20 % höher. Bei der Stachelkugel gilt das nicht.
- **Treffer** von unten oder der Seite kosten ein Herz, danach 1 s Unverwundbarkeit.
- **Belohnung:** Gegner lassen 3 Münzen fallen, selten ein Herz.
- **Gefahren erkennst du an der Form:** Sie tragen immer Zacken oder ein Warnmuster, nicht nur eine Farbe.
- **Einstieg:** Beim allerersten Start erscheint in Abschnitt 1 der Hinweis „Links/rechts drücken zum Lenken“. Er verschwindet nach der ersten Lenkbewegung. Es gibt keine Tutorial-Bildschirme.

## Bosse

Jeder der 5 Bosse bringt eine neue Fähigkeit bei. Jeder Angriff wird 0,6 bis 0,9 s vorher angekündigt (Warnlinie, Schatten oder Aufleuchten). Zu jedem Angriff gibt es einen sicheren Ort oder Zeitpunkt.

**Übergang (Stand 14.12.2026, Zoom-Arena):** Am Ende eines Abschnitts erscheint eine durchgehende Plattform über die volle Breite. Nach der Landung schiebt die Kamera sie in 0,6 s an den unteren Rand (80 E über der Bildschirmkante) und zoomt gleichzeitig in 0,9 s weich von 1 auf 0,75, Drehpunkt ist die Bodenmitte. Die Arena ist dann 720 E breit (−90 bis 630), der Bildschirmrand ist die Wrap-Kante. Danach wachsen die Arena-Plattformen in 0,5 s aus dem Boden, an beiden Rändern blinken Wrap-Pfeile, der Boss fliegt ein (1,5 s ohne Angriff). Nach dem Sieg zerbröseln die Plattformen, die Figur wird unter der Perk-Abdeckung auf x 40–500 gesetzt, und nach der Wahl geht der Zoom in 0,8 s zurück auf 1. Der Zoom lässt sich im Testmodus umschalten (0,67 / 0,75 / 0,8 / 1,0). Herunterfallen ist nicht möglich, der Tod kommt nur über verlorene Herzen.

**Arena:** Der Boss schwebt 300 bis 420 E über dem Bossboden. Pip trifft ihn im Stehen, Feder muss springen. Sichtbar sind ca. 720 × 1.330 E (PC quer 930 E hoch). Boss 2–5 haben Arena-Plattformen in der Art ihres Abschnitts (Boss 2 beweglich, Boss 3 zerbrechlich, Boss 4 dicke Blöcke als Deckung, Boss 5 blinkend), Boss 1 bleibt flach. Plattformen sind Einweg: Halten beim Landen = weiterspringen, Loslassen = draufstehen, Sprunghöhe bleibt 300 E. Bosse sind 20 % größer.

**Regeln für alle Bosse**

- **Rhythmus:** Auf jede Angriffskombination (6 bis 9 s) folgt ein Ermüdungsfenster von 3 s. Der Boss sinkt auf 90 E über den Bossboden, greift nicht an und nimmt 50 % mehr Schaden (multiplikativ mit Fokus). Das ist auch das Fenster für den Nahkampf-Charakter und für Aufsprung-Schaden.
- Bei 50 % Leben folgt Phase 2: schnellere Angriffe und ein zusätzlicher Angriff.
- Ein Treffer kostet ein Herz, danach 1,2 s Unverwundbarkeit.
- Nach dem Sieg: +1 Herz heilen, Boss-Münzen, dann Perk-Wahl mit Boss-Seltenheit.

| Boss | Form | Angriffe | Phase 2 | Lehrt |
| --- | --- | --- | --- | --- |
| 1 Der Block | Würfel | Stampfen: Schatten auf deiner Position, Landung schickt Bodenwellen bis zum Arenarand, der Block sitzt 0,5 s. Kugelregen: 4 Kugeln, Fallzeit 3 s. Hopser: 3 Sprünge Richtung Figur, nie über den Rand. | Doppel-Stampfen, umlaufende Wellen (genau eine Runde), Trümmerkugeln | Über Bodenwellen springen |
| 2 Das Pendel | Klinge an Kette | Schwinger hoch (64–118 E) und auf Plattformhöhe (160–230 E). Bodenklingen auf einer Hälfte. | Tiefer Schwinger (Klinge steckt danach 1 s fest, verwundbar), Kreuzschwinger von beiden Seiten | Stehenbleiben im richtigen Moment |
| 3 Das Auge | Kreis mit Pupille | Laser: Zielmarke folgt dir, dann senkrechter Strahl. Kugelring (36 Kugeln) mit Lücke neben der Figur. Tränenvorhang mit Lücke. Bodenglut: auf eine Plattform. | Doppellaser, Gitter aus Laserbahnen, Doppelvorhang, Bodenglut mit Laser | Seitlich ausweichen, Lücken lesen |
| 4 Die Zwillinge | Zwei Kugeln mit geteiltem Leben | Einer schießt gezielt (340 E/s, Blöcke geben Deckung), der andere stürzt im Sturzflug herab (Wellen, danach 0,8 s benommen und verwundbar, zerschlägt Blöcke). Umlaufstrahl: Lauf vor ihm her durch den Rand. Sie wechseln die Rollen. | Beide greifen gleichzeitig an, Rückläufer (Strahl dreht um), Doppelsturz | Screen-Wrap als Fluchtweg |
| 5 Der Gipfelwächter | Kristall | Bodenhälfte lädt sich auf und wird gefährlich, Spiegelkugeln prallen von den Rändern ab, dazu der Laser. Plattformen blinken in zwei Gruppen. | Lauflicht über den Boden. Phase 3 ab 30 %: der Kristall zerspringt in 3 Splitter, die Angriffe der Bosse 1–4 ausführen, alles schneller | Alles zusammen |

**Endlosmodus:** Bosse kommen in Zufallsreihenfolge. Pro Stufe: +40 % Leben, Ankündigung 10 % kürzer (mindestens 0,45 s), ein Geschoss mehr pro Angriff.

## Charaktere und Waffen

Jeder Charakter ist eine feste Kombination aus Waffe, Herzen und einer passiven Fähigkeit. Fünf Charaktere decken Nahkampf, Fernkampf und Mischformen ab. Pip ist von Anfang an spielbar, die anderen werden in der Werkstatt freigeschaltet.

**Zielregel:** Geschossen wird automatisch auf den nächsten Gegner in Reichweite, Bosse haben Vorrang. Ohne Ziel wird nicht geschossen.

| Charakter | Rolle | Waffe | Reichweite | Schaden pro Sekunde | Herzen | Passiv | Freischaltung |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Pip | Allrounder | Einzelschuss, 10 Schaden, 3 pro Sekunde | 450 | 30 | 3 | keine | Start |
| Brocken | Nahkampf | Schockring, 35 Schaden, 1,6 pro Sekunde, trifft alles in Reichweite | 110 | 56 | 5 | Aufsprung-Schaden 60 statt 20, auch auf Bosse | 300 Münzen |
| Funke | Fernkampf, Glaskanone | Strahl, 18 Schaden, 1,5 pro Sekunde, durchschlägt alles in der Linie | ganzer Bildschirm | 27 | 2 | Fokus nach 0,2 s statt 0,4 s und +100 % statt +50 % | Boss 2 besiegt, 500 Münzen |
| Schwarm | Drohnen | 2 zielsuchende Drohnen, je 6 Schaden, je 2 Schuss pro Sekunde | 350 | 24 | 3 | Eine Drohne fängt alle 8 s ein Geschoss ab | 800 Münzen |
| Feder | Beweglich | Schrotschuss, 3 Kugeln à 7 Schaden im Kegel, 1,5 pro Sekunde | 250 | bis 31 | 3 | +20 % Sprunghöhe beim Klettern, +15 % Seitentempo | Abschnitt 3 erreicht (2.400 m), 800 Münzen |

Reichweite in Spieleinheiten, die Spielfeldbreite beträgt 540. Die Werte sind Startwerte für das Balancing.

Der Perk-Pool jedes Charakters enthält nur Perks, die bei ihm wirken: Funke bekommt weder Weitblick noch Durchschlag.

## Perks im Run

Perks gibt es an zwei Stellen: in der Truhe in der Mitte jedes Abschnitts und nach jedem Boss. Ein voller Run bringt so bis zu 10 Perks, jeder Run bekommt dadurch seinen eigenen Build.

Bei jeder Wahl nimmst du 1 von 3 Perks (mit dem Werkstatt-Upgrade 1 von 4). Ein Tipp auf die Karte wählt sofort, die Welt steht währenddessen still. Einmal pro Run kannst du die Auswahl neu würfeln, mehr Würfe gibt es über die Werkstatt. Gleiche Perks stapeln sich bis Stufe 3, Ausnahmen: Zähigkeit bis Stufe 2, epische Perks nur einmal.

| Quelle | gewöhnlich | selten | episch |
| --- | --- | --- | --- |
| Truhe | 75 % | 22 % | 3 % |
| Boss | 55 % | 35 % | 10 % |

| Perk | Gruppe | Seltenheit | Wirkung pro Stufe |
| --- | --- | --- | --- |
| Schnellfeuer | Angriff | gewöhnlich | +20 % Feuerrate |
| Wucht | Angriff | gewöhnlich | +25 % Schaden |
| Weitblick | Angriff | gewöhnlich | +20 % Reichweite |
| Durchschlag | Angriff | selten | Geschosse treffen 1 Ziel mehr |
| Doppelschuss | Angriff | selten | Jeder 4. Schuss feuert doppelt |
| Kritisch | Angriff | selten | 15 % Chance auf doppelten Schaden |
| Ruhige Hand | Angriff | selten | Fokus +50 % zusätzlich, lädt 0,1 s schneller |
| Stampfer | Angriff | selten | Draufspringen löst eine Schockwelle aus (20 Schaden) |
| Zähigkeit | Abwehr | selten | +1 maximales Herz, sofort geheilt (bis Stufe 2) |
| Atempause | Abwehr | gewöhnlich | +0,5 s Unverwundbarkeit nach Treffer |
| Schild | Abwehr | episch | Blockt einen Treffer, lädt in 20 s nach |
| Zweites Leben | Abwehr | episch | Einmalig: Tod durch verlorene Herzen wird zu 1 Herz und 2 s Unverwundbarkeit |
| Federkraft | Bewegung | gewöhnlich | Federn tragen +20 % höher |
| Flinkheit | Bewegung | gewöhnlich | +15 % Seitentempo |
| Rettungsfeder | Bewegung | episch | Fängt einen Absturz pro Abschnitt mit einer Feder ab |
| Magnet | Münzen | gewöhnlich | Münzen werden aus 120 Einheiten angezogen |
| Glückspilz | Münzen | gewöhnlich | +25 % Münzen |
| Zinsen | Münzen | selten | Nach jedem Boss +10 % der im Run gesammelten Münzen |

Jeder Charakter bekommt später einen eigenen seltenen Perk, zum Beispiel einen größeren Ring für Brocken oder eine dritte Drohne für Schwarm. Das gehört zur Feinschliff-Etappe.

## Meta-Progression und Währung

Es gibt nur eine Währung: Münzen. Du behältst sie nach dem Tod vollständig. Die Werkstatt verbindet kleine dauerhafte Werteboni mit Freischaltungen. Die Boni sind gedeckelt, damit Können wichtiger bleibt als Sammeln.

**Münzquellen:** Klettern etwa 80 pro Abschnitt, Gegner je 3, Boss 40 / 80 / 120 / 160 / 200, einmalig 500 für den Sieg über den fünften Boss, im Endlosmodus 200 + 40 pro Stufe. Ein Run bis zum ersten Boss bringt rund 140 Münzen.

| Werkstatt-Upgrade | Stufen | Wirkung pro Stufe | Kosten Stufe 1 |
| --- | --- | --- | --- |
| Herz | 3 | +1 Start-Herz | 150 |
| Schaden | 10 | +5 % (max. +50 %) | 50 |
| Feuerrate | 10 | +4 % (max. +40 %) | 50 |
| Münzwert | 5 | +10 % Münzen | 80 |
| Federglück | 3 | +20 % Federn | 60 |
| Neu würfeln | 2 | +1 Neuwurf pro Run | 200 |
| Startperk | 1 | Run beginnt mit einem zufälligen gewöhnlichen Perk | 400 |
| Vierte Karte | 1 | Perk-Wahl mit 4 statt 3 Karten | 1.500 |
| Aufzug | 3 | Start in Abschnitt 2 / 3 / 4 | 600 / 1.500 / 3.000 |

Jede weitere Stufe kostet das 1,45-Fache der vorigen, nur der Aufzug hat feste Preise. Die Charaktere werden ebenfalls hier freigeschaltet (siehe Charaktere).

**Aufzug:** Stufe n erlaubt den Start in Abschnitt n + 1 und wird erst frei, wenn Boss n besiegt wurde. Für jeden übersprungenen Abschnitt bekommst du 2 zufällige gewöhnliche Perks, verdienst aber keine Münzen aus ihm. Aufzug-Runs zählen nicht für den Rekord und nicht für die tägliche Herausforderung.

**Bindung ohne Grind**

- **Bestmarke im Level:** Eine dünne Linie mit „Rekord“ zeigt beim Klettern deine bisher größte Höhe.
- **Todesbildschirm:** Höhe, Rekord, gesammelte Münzen und „Noch 37 Münzen bis Schaden Stufe 4“. Ab 90 % des Rekords steht dort „Nur noch 42 m!“. Der große Knopf heißt „Nochmal“.
- **Herausforderungen:** zum Beispiel „Boss 2 ohne Treffer“ oder „1.000 m ohne Münze“. Sie schalten Farben für die Figur frei.
- **Tägliche Herausforderung:** ein fester Seed pro Tag, eigene Bestmarke, Ergebnis kurz als Text teilbar.
- **Gipfel:** Der Sieg über den fünften Boss bringt eine neue Figurenfarbe und schaltet den Endlosmodus frei.

**Speicherstand:** im Browser (localStorage) mit Versionsnummer, damit spätere Updates alte Stände übernehmen.

## Grafik, Ton und Bildschirme

Alles wird aus einfachen Vektorformen gezeichnet, ohne Bilddateien: flache Farben, runde Ecken, glatte Kanten. Eine feste Farbregel trennt die Ebenen in jedem Abschnitt.

**Farbregel**

- **Hintergrund:** heller Pastellton pro Abschnitt, dazu große ruhige Formen mit Parallax in nur 8 % Kontrast.
- **Plattformen:** immer dunkle Tinte (#2B2D42), die Art erkennst du an der Markierung (Pfeil, Strichelung, Dicke, Blinken).
- **Gefahren:** immer Signalrot bis Orange (#FF4D4D / #FF8A3D), auch Boss-Geschosse und Warnlinien.
- **Spielfigur:** Weiß mit dunkler Kontur und Augen. Eigene Schüsse sind weiß, Münzen gold (#FFC233).

| Abschnitt | Hintergrund | Akzent |
| --- | --- | --- |
| 1 Morgen | Creme #FFF4E0 | Pfirsich |
| 2 Wald | Mint #DFF3E4 | Moosgrün |
| 3 Dämmerung | Flieder #ECE4F7 | Violett |
| 4 Nacht | Rauchblau #DCE3F0 | Tiefblau |
| 5 Gipfel | Eisweiß #F2F7FA | Hellcyan |
| Endlos | Farbwechsel pro Stufe | – |

**Spielgefühl:** Stauchen und Strecken bei Sprung und Landung, kleine Partikel bei Münzen und Treffern, kurzes Wackeln bei Schaden (abschaltbar), 40 ms Trefferstopp bei Bossangriffen, Vibration auf Android.

**Ton:** Kurze, im Browser erzeugte Effekte. Die Tonhöhe des Sprungs steigt leicht mit der Höhe, dazu Geräusche für Münzen und Treffer und ein eigener Warnton vor Bossangriffen. Musik kommt später: kurze Chiptune-Schleifen, gern gemeinfreie Barock-Motive.

**Bildschirme**

1. **Titel:** Tippen zum Start, Charakter mit Wischen wählen, Knopf Werkstatt und Zahnrad.
2. **Spiel-Kopfleiste:** Herzen links, Höhe in der Mitte, Münzen und Pause rechts, im Bosskampf die Boss-Lebensleiste darunter.
3. **Perk-Wahl:** 3 (mit Upgrade 4) Karten mit Symbol, Name und Wirkung, darunter „Neu würfeln (1)“.
4. **Todesbildschirm:** Ergebnis, Rekord, bei knapp verpasstem Rekord „Nur noch 42 m!“, großer Knopf „Nochmal“, kleiner Knopf Werkstatt.
5. **Gipfel-Bildschirm:** nach dem fünften Boss, mit Belohnung, Knopf „Weiterklettern“ (Endlosmodus) und Knopf Titel.
6. **Werkstatt:** Reiter Upgrades und Charaktere, Kosten gut sichtbar.
7. **Einstellungen:** Ton, Vibration, Bildschirmwackeln, Vollbild.

## Startwerte fürs Balancing

Alle Zahlen stehen später an einer Stelle im Code (constants.ts und data/). So lässt sich das Spielgefühl ohne Umbau nachstellen. E steht für Spieleinheiten, 10 E entsprechen 1 m.

| Wert | Startwert | Ergibt |
| --- | --- | --- |
| Feldgröße | 540 E breit, 900–1.200 E hoch je nach Gerät | – |
| Schwerkraft | 1.500 E/s² | – |
| Sprunggeschwindigkeit | 950 E/s | 300 E Sprunghöhe, 1,27 s Flugzeit |
| Feder | 1,9 × Sprunggeschwindigkeit | ca. 1.080 E Höhe |
| Halbsprung | 0,71 × Sprunggeschwindigkeit | ca. 150 E Höhe |
| Seitentempo max. | 420 E/s, Anlauf 0,12 s | quert in einem Sprung fast die ganze Breite |
| Plattformbreite | 96 → 72 E | wird im Abschnitt schmaler |
| Plattformabstand senkrecht | 70–150 E am Anfang, 150–240 E am Ende | max. 80 % der Sprunghöhe |
| Abschnittslänge | 1.200 m (12.000 E) | ca. 80 s bei im Schnitt 150 E/s Aufstieg |
| Truhe | bei 50 % des Abschnitts | – |
| Kamera | folgt ab 45 % Bildschirmhöhe | – |
| Gegnerleben | 40 × (1 + 0,5 × (Abschnitt − 1)) | 40 / 60 / 80 / 100 / 120 |
| Aufsprung-Schaden | Klettern ×4: 80 (Brocken 240), Stampfer-Schockwelle 80 je Stufe; gegen Bosse 20 (Brocken 60), danach 20 % höherer Sprung | Pip: 1 Sprung in Abschnitt 1–3, 2 in Abschnitt 4–5; Brocken immer 1 |
| Bossboden | 80 E über dem unteren Rand | – |
| Bosshöhe | 300–420 E über dem Bossboden, im Ermüdungsfenster 90 E | – |
| Bossleben | 600 / 1.100 / 1.700 / 2.400 / 3.200 | ca. 30–50 s mit passenden Perks |
| Ermüdungsfenster | 3 s nach jeder Angriffskombination, +50 % Schaden | – |
| Unverwundbarkeit | 1,0 s Klettern, 1,2 s Boss | – |
| Fokus | nach 0,4 s Stillstand, +50 % Schaden | – |
| Ankündigung Bossangriff | 0,6–0,9 s, min. 0,45 s | – |
| Werkstattkosten | Basis × 1,45 pro Stufe | – |

**Zielwerte für Tests**

- Der erste Boss kommt nach 70–90 s.
- Neue Spieler sterben im Schnitt in Abschnitt 1 oder 2.
- Schon der erste Run (ca. 100 Münzen) reicht für zwei Upgrades.
- Den Gipfel erreicht man nach etwa 2 bis 4 Stunden Spielzeit.
- Ein Run ohne Boss-Sieg bringt trotzdem genug Münzen für mindestens ein Upgrade.

## Technik und Architektur

Die Technik ist TypeScript (strikt), Vite, Vitest und vite-plugin-singlefile, aber ohne Phaser. Das Spiel besteht nur aus Vektorformen, eigener Physik und wenigen Bildschirmen. Ein eigener kleiner Canvas-2D-Kern lädt dadurch sofort (Ziel: unter 200 KB, Phaser allein hat über 1 MB), startet auf jedem Handy ohne Wartezeit und lässt sich später ohne Umbau in eine APK-Hülle packen. Am Ende steht eine einzige HTML-Datei, veröffentlicht als Artifact mit festem Link. Das Feld ist logisch 540 breit, die Höhe passt sich dem Gerät an (900–1.200), gezeichnet wird mit der Gerätepixelrate bis maximal 2.

**Wichtige Entscheidungen**

- **Eigener Canvas-2D-Kern statt Phaser:** Spielschleife mit festem Zeitschritt, Eingabe, Zeichnen, WebAudio und eine Mini-UI (Knopf, Karte, Text). Das sind rund 500 Zeilen, die einmal in Etappe 0 entstehen.
- **Eigene Physik:** reine Funktionen mit festem Zeitschritt von 1/120 s. Einweg-Plattformen tragen nur, wenn man von oben fällt. So ist alles vorhersehbar und testbar, Screen-Wrap ist einfach.
- **Seed-Zufall (mulberry32):** Gleicher Seed ergibt das gleiche Level, Grundlage für die tägliche Herausforderung und für Tests.
- **Bossmuster als Daten:** Jeder Boss ist eine Liste von Schritten (Ankündigen, Angriff, Pause) mit Parametern. Ein allgemeiner Boss-Runner spielt sie ab. Neue Bosse bestehen hauptsächlich aus Daten.
- **Zustandsautomat:** Klettern → Boss-Einleitung → Boss → Perk-Wahl → Klettern, dazu Truhe, Tod, Pause und Gipfel.
- **Objekt-Pools** für Plattformen, Geschosse und Partikel, damit es auf dem Handy flüssig läuft.

**Ordnerstruktur**

- `src/config/constants.ts`: alle Zahlen aus dem Balancing
- `src/data/`: characters, perks, bosses, enemies, platforms, sections, upgrades, palettes
- `src/systems/` (reine Funktionen mit Tests daneben): physics, generator, targeting, combat, bossRunner, perks, progression, save, rng
- `src/engine/`: loop, canvas (Skalierung, Gerätepixel), input (Touch-Zonen, Tastatur), audio (WebAudio), ui (Knopf, Karte, Text)
- `src/screens/`: title, game, perkPick, gameOver, summit, workshop, settings
- `src/render/`: Formen für Figur, Plattformen, Gegner, Bosse; Effekte (Partikel, Wackeln, Trefferstopp)

**Mobil-Regeln:** touch-action none, Pause bei Fokusverlust, Vollbild-Knopf, auf iOS Hinweis „Zum Home-Bildschirm“, Ton erst nach der ersten Berührung starten.

**Debug-Leiste (F1):** B = Boss sofort, 1–5 = Abschnitt wählen, H = unverwundbar, M = +1.000 Münzen, S = Seed anzeigen, T = Zeitraffer ×3.

## Etappenplan

In 10 Etappen entsteht das fertige Spiel. Spielgefühl kommt vor Grafik. Nach Etappe 1 testest du das Klettern auf dem Handy, nach Etappe 5 einen vollständigen Run mit Boss, Truhe und Perks. Jede Etappe endet mit Tests, Build, veröffentlichtem Artifact und einem kurzen Bericht. Das Handy-Gefühl prüfst du selbst, im Test fehlen echtes Gerät, Ton und Grafikkarte.

0. **Projektgerüst und Spielkern**
   - Ziel: lauffähiges leeres Projekt im Hochformat mit allen Grundbausteinen.
   - Schritte: Vite, TypeScript, Vitest und singlefile einrichten; engine/ mit Spielschleife (fester Zeitschritt), Canvas-Skalierung (540 breit, Gerätepixel), Eingabe (mehrere Finger, Tastatur), Mini-UI (Knopf, Text, Karte), Bildschirmwechsel und WebAudio-Entsperrung; rng mit Test; Debug-Leiste mit FPS.
   - Prüfen: `npm test` und `npm run build` laufen fehlerfrei, `dist/index.html` zeigt bei 390 × 700 eine Fläche mit FPS-Anzeige und einem reagierenden Test-Knopf.
   - Modell: Sonnet mittel. Abhängig von: –
1. **Kletterkern**
   - Ziel: Springen, Lenken, Fallen fühlen sich gut an.
   - Dateien: systems/physics, engine/input, screens/game, config/constants.
   - Schritte: feste Zeitschritte; Auto-Sprung auf Einweg-Plattformen; Eingabezonen (linke Hälfte, Mittelstreifen, rechte Hälfte, beide Hälften) und Tastatur; Screen-Wrap; Kamera nur nach oben; Tod unter dem Rand; einfacher Zufallsgenerator nur mit normalen Plattformen; Höhenanzeige; Neustart per Tipp.
   - Prüfen: Tests für Sprunghöhe, Einweg-Landung, Wrap und Zonen-Zuordnung; auf dem Handy spielbar. Danach eine Tuning-Runde mit dir.
   - Modell: Sonnet mittel. Abhängig von: 0
2. **Generator und Abschnitte**
   - Ziel: faire, abwechslungsreiche Levels für alle 5 Abschnitte.
   - Dateien: systems/generator, data/sections, data/platforms.
   - Schritte: Dichtekurve pro Abschnitt; Erreichbarkeitsregel (senkrecht höchstens 240 E, seitlich höchstens 300 E mit Wrap); alle 5 Plattformarten; Federn; Münzen in Gruppen; Truhen-Platzierung bei 50 %; Höhenmarken; Abschnittsende mit Bossboden als Platzhalter.
   - Prüfen: Test über 10.000 Seeds, dass jede Lücke erreichbar ist und zerbrechliche, blinkende Plattformen nie der einzige Weg sind; Abschnitte per Debug wählbar.
   - Modell: **Opus mittel** (Erreichbarkeitsregel mit Sonderfällen). Abhängig von: 1
3. **Kampf beim Klettern**
   - Ziel: Auto-Aim, Gegner, Herzen.
   - Dateien: systems/targeting, systems/combat, data/enemies, data/characters (nur Pip), Kopfleiste.
   - Schritte: Zielwahl; Geschosse aus dem Pool; 4 Gegnertypen; Draufspringen mit Aufsprung-Schaden; Herzen mit Unverwundbarkeit; Münz- und Herz-Drops.
   - Prüfen: Tests für Zielwahl, Schaden und Aufsprung; im Spiel höchstens 2 Gegner sichtbar.
   - Modell: Sonnet mittel. Abhängig von: 1 (parallel zu 2 möglich)
4. **Boss-Rahmen und Boss 1**
   - Ziel: kompletter Bosskampf mit dem Block.
   - Dateien: systems/bossRunner, data/bosses, screens/game (Zustände), engine/input (Bossmodus).
   - Schritte: Bossboden einrasten; Bosssteuerung mit Stehen, Richtungssprung und senkrechtem Sprung; Fokus; Runner für Musterdaten mit Ankündigungen; Ermüdungsfenster; Phase 2; Lebensleiste; Sieg führt zum nächsten Abschnitt.
   - Prüfen: Tests für Zustandsautomat, Runner, Fokus und Ermüdungsfenster; Boss 1 ist ohne Treffer schaffbar; der Steuerungswechsel fühlt sich auf dem Handy eindeutig an (du prüfst).
   - Modell: **Opus mittel** (Steuerungswechsel und Runner). Abhängig von: 2, 3
5. **Run-Schleife**
   - Ziel: vollständiger Run mit Truhen, Perks und Tod.
   - Dateien: data/perks, systems/perks, screens/perkPick, screens/gameOver.
   - Schritte: 18 Perks mit Seltenheit, Stapeln und Pool je Charakter; Truhe im Level; Perk-Wahl mit Seltenheit je Quelle (Truhe, Boss) und Neuwurf; Todesbildschirm mit Rekord und Beinahe-Rekord; Rekordlinie im Level; sofortiger Neustart.
   - Prüfen: Tests für Ziehung, Seltenheit, Stapelgrenzen und Pool-Filter; ein Run von Start über Truhe und Boss 1 bis zum Tod läuft ohne Unterbrechung.
   - Modell: Sonnet mittel. Abhängig von: 4
6. **Bosse 2 bis 5, Endlosmodus und Gipfel**
   - Ziel: alle Bosse, Endlos-Loop und Gipfel-Bildschirm.
   - Dateien: data/bosses, neue Angriffsarten im bossRunner, screens/summit.
   - Schritte: pro Boss eine Teil-Etappe; neue Angriffsarten (Schwinger, Laser, Zwillinge, Bodenzonen, Spiegelkugeln); Endlosstufen; Gipfelbelohnung.
   - Prüfen: Jeder Boss per Debug-B startbar, Ankündigungen sichtbar, Phasenwechsel funktioniert, jeder Angriff hat einen sicheren Ort, Brocken kann jeden Boss im Ermüdungsfenster treffen.
   - Modell: Sonnet mittel, Boss 5 **Opus mittel**. Abhängig von: 4 (parallel zu 5 möglich)
7. **Meta-Progression**
   - Ziel: Speichern, Werkstatt, alle Charaktere.
   - Dateien: systems/save, systems/progression, data/upgrades, screens/workshop, data/characters.
   - Schritte: Speicherstand mit Version; Münzen behalten; 9 Upgrades mit Deckeln (inklusive Vierte Karte und Aufzug); 4 weitere Charaktere; Charakterwahl im Titel.
   - Prüfen: Tests für Kosten, Deckel, Aufzug-Freischaltung und Migration; Stand übersteht Neuladen.
   - Modell: Sonnet mittel. Abhängig von: 5
8. **Präsentation**
   - Ziel: Das Spiel sieht fertig aus und klingt fertig.
   - Dateien: render/, engine/audio, data/palettes, screens/title, engine/ui.
   - Schritte: Paletten pro Abschnitt; Stauchen und Strecken; Partikel; Wackeln; Trefferstopp; Soundeffekte; Vibration; Titel- und Einstellungsbildschirm; Hinweise beim ersten Start und beim ersten Bosskampf.
   - Prüfen: Farbregel eingehalten (Gefahr immer rot mit Zacken), 60 FPS im Browser-Test, Einstellungen wirken.
   - Modell: Sonnet mittel. Abhängig von: 5 (parallel zu 6 und 7 möglich)
9. **Balancing und Feinschliff**
   - Ziel: Zielwerte aus dem Balancing erreicht.
   - Schritte: Testläufe mit Messwerten; tägliche Herausforderung; Herausforderungen und Farben; Charakter-Perks; Werte nach deinem Handy-Feedback anpassen.
   - Prüfen: Zielwerte erreicht; dein Feedback eingearbeitet.
   - Modell: Sonnet mittel. Abhängig von: alle

## Risiken und spätere Erweiterungen

Das größte Risiko ist die Bosssteuerung. Sie wird deshalb schon in Etappe 4 auf dem Handy geprüft, eine Ausweichlösung steht bereit.

| Risiko | Gegenmaßnahme |
| --- | --- |
| Senkrechter Sprung im Bosskampf ist fummelig | Mittelstreifen und beide Hälften lösen ihn aus. Ausweichlösung: kurzer Tipp = senkrechter Sprung, Halten einer Hälfte = Richtungssprung |
| Nahkampf kommt nicht an den Boss heran | Das Ermüdungsfenster senkt jeden Boss auf 90 E, Prüfung in Etappe 6 |
| Werkstatt macht das Spiel zu leicht | Deckel für Schaden und Feuerrate, Endlos skaliert weiter, Aufzug ohne Münzen aus übersprungenen Abschnitten |
| Generator baut unerreichbare Stellen | Test über 10.000 Seeds in Etappe 2 |
| Ruckeln auf älteren Handys | Vektorformen statt Bildern, Canvas ohne Phaser, Objekt-Pools, begrenzte Partikel |
| Perk-Wahl unterbricht den Fluss | Ein Tipp wählt sofort, die Welt steht still, nur eine Truhe pro Abschnitt |
| Eigener Canvas-Kern braucht mehr UI-Code | Mini-UI entsteht früh in Etappe 0 und wird dort getestet |
| iOS: Ton stumm, keine Vibration | Ton nach der ersten Berührung starten, Vibration nur, wo vorhanden |

**Später möglich:** Online-Bestenliste, weitere Abschnitte und Bosse, Kosmetik-Sets, Musik, eine Android-App über den bestehenden Web-zu-APK-Weg.
