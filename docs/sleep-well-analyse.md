# Sleep Well: gemeten analyse

Bekeken op 30 november 2026 in Chromium (Playwright), op 1440 × 900. Dit document vervangt de beschrijving op basis van stills waar die afwijkt.

**Hoe gemeten**
- **Beeld:** screencast met tijdstempels tijdens de intro, en per scrollpositie (elke 0,2 schermhoogte voor de eerste 4.000 px, grover daarna).
- **Opbouw:** maten en lettertypes uit de DOM van de live pagina.
- **Timing:** duur, tempoverloop en scrollbereik zijn afgelezen uit hun gebundelde script. Dat is alleen bestudeerd: er gaat geen code, beeld, tekst of model van hen naar ons project.

**Beperking:** deze browser rendert 3D zonder videokaart, met 2 à 3 beelden per seconde. Volgorde en duur kloppen, want die komen uit de code en de tijdstempels. Hoe vloeiend het op een echte laptop voelt, is hier niet te zien.

---

## 1. Architectuur

- **Techniek:** Webflow voor de HTML, plus één eigen script (Vite-bundel) met three.js, GSAP 3.13 (ScrollTrigger, SplitText, DrawSVG) en Lenis. Dezelfde stack als die van ons.
- **Eén vast canvas** (`position: fixed`, schermvullend) achter de hele pagina. Alle 3D-scènes leven in dat ene canvas.
- **HTML-secties met een eigen achtergrond** (crème `#fef1d0` of blauw `#010d6e`) schuiven daar gewoon overheen.
- **3D-scènes krijgen scrollruimte via lege tussenblokken** (`spacer-fs`, transparant) van 1,5 tot bijna 13 schermhoogtes. Waar zo'n tussenblok in beeld is, kijk je door de pagina heen naar het canvas.
- **Het "venster dat opent"** bij de tunnel is dus geen groeiend kader. De blauwe sectie erboven scrolt weg en legt het canvas bloot.
- **Elke scène is alleen zichtbaar** zolang zijn tussenblok in beeld is (`onEnter`, `onLeave`).
- **Er wordt nergens vastgezet** (geen `pin`). Alle aan scrollen gekoppelde animaties gebruiken `scrub: true`, zonder eigen naloop. De zachtheid komt helemaal van Lenis (standaardinstellingen, `lerp` 0,1).
- **Vast in beeld:** het embleem bovenin het midden, "The note" rechtsboven, "Insights" met stippen linksonder, en "Scroll to Explore" met een golflijn onderin.
- **Geluid:** een achtergrondlus plus een ingesproken fragment per inzicht (5 à 8 s). Er is een knop om het geluid uit te zetten. Als je van tabblad wisselt, wordt de paginatitel "Did you fall asleep?" en pauzeert de muziek. Een klein, speels detail.

**Ritme van de hele pagina** (1440 × 900, totaal 41.338 px, ongeveer 46 schermhoogtes):

| Blok | Hoogte | Soort |
|---|---|---|
| Opening (landschap) | 1,4 scherm | 3D, transparant |
| Tekstkaart "01" | 1,2 | crème |
| "Rebooting the system" + ring 08h00 | 1,3 | blauw, met boog bovenaan |
| Tunnel | 4,3 | 3D-reis |
| Tekst | 1,5 | blauw |
| Vrouw | 1,5 | 3D-moment |
| Tekst | 1,9 | blauw |
| Tekst | 1,5 | crème |
| Blikjes | 1,7 | 3D op blauw |
| Telefoon (aanloop en scène) | 2,0 + 4,0 | 3D-reis |
| Tekst | 2,0 | blauw |
| Lamp | 3,0 | 3D-moment |
| Tekst | 1,9 | blauw |
| Pad met oplossingen | 12,8 | 3D-reis |
| Slot | 3,0 | |
| Footer | 1,0 | |

Het ritme is steeds tekst, scène, tekst, scène. Tekstblokken zijn 1,2 tot 2 schermen hoog, scènes 1,5 tot 4 en één keer 13.

## 2. Twee soorten scènes

**Momenten** (opening, vrouw, lamp):
- Bij binnenkomst start op tijd een onthulling van 6 tot 8 s, die je niet met scrollen bestuurt.
- Scrollen over het tussenblok geeft alleen een rustige verschuiving: de groep schuift 1,5 eenheid omhoog, draait ongeveer 0,1π en groeit naar 110%. Alles lineair.
- De muis kantelt de scène licht mee, ±0,05 tot 0,1 rad, en volgt traag (3 s, `expo.out`).

**Reizen** (tunnel, telefoon, pad):
- Helemaal aan scrollen gekoppeld, over lange tussenblokken.
- In de tunnel lopen de vlucht en de tuimelende pillen op tijd door, maar sneller naarmate je harder scrolt (snelheid × 0,01 als versnelling).
- Scrollen schaalt de tunnel op van 1× naar 15×, zodat je erin vliegt.
- De kop in het midden wisselt op vaste punten (30% en 40%) van tekst.

## 3. De onthulling: het recept van elke scène

Dit is wat er gebeurt bij "grote blauwe vormen vegen over het scherm". Het is **geen** 2D-veeg en **geen** bewegende camera:
1. Van het model bestaat een kopie in één effen kleur: diepblauw `#00025b` of crème `#f8e8b8`.
2. Een ruismasker onthult eerst die effen kopie en 5% later het getextureerde model. Het masker loopt van −0,8 naar 0,8 in 6 tot 8 s, afremmend (`power3.out`, `power4.out`).
3. Tegelijk draaien beide 90° in (3 s, `power4.out`). Bij de opening groeien ze ook van 70% naar 100% (3 s, `power4.inOut`). Bij de lamp komen ze van achteren naar voren (4 s).
4. Als de echte scène staat, wordt de effen kopie weggehaald.
5. Daarna faden nevel (tot 30%) en sterdeeltjes (6.000) in.

**De camera staat stil. De scène komt naar jou toe.**

## 4. De opening, tel voor tel

Het hele verloop wordt op 0,75× snelheid afgespeeld. Echte tijden staan tussen haakjes.

| Tijd na klik | Wat |
|---|---|
| 0 – 0,8 s | Startscherm (embleem met een getekende lijn die eromheen loopt, "Enter Site") vervaagt en groeit naar 110% (`power2.inOut`) |
| 0,8 – 2 s | Grote diepblauwe vormen: de effen kopie van het landschap, 90° gedraaid en nog klein, draait in beeld |
| 1,9 – 3 s | Ruis vreet het getextureerde landschap erdoorheen; de blauwe resten verdwijnen |
| ± 3,5 s | De titel begint: een zacht diagonaal masker (−15°) schuift over de letters, 6 s (8 s echt), 0,2 s vertraging per regel. Het kopje erboven doet hetzelfde in 3 s (`sine.out`) |
| ± 4,5 s | Vaste elementen (embleem, The note, Insights, scroll-aanwijzing) faden in |
| ± 5,5 s en verder | Stilstand: alleen nevel, sterren en de trage muiskanteling bewegen |

**Gemeten in beeld:**
- Titel in Editorial (schreef), 38 px, letterafstand 22,5 px (0,59 em), hoofdletters, crème.
- Kopje in de schreefloze letter, 14 px, met een stip aan weerszijden.
- Figuur in het midden, op de rug gezien. De horizon ligt op ongeveer 60% van de hoogte.

**Scrollen over de opening** (1,4 scherm, niet vastgezet):
- Het landschap stijgt, kantelt naar achteren (x +0,1π, y −0,1π) en groeit naar 110%.
- Tegelijk **zakt** de titel 80% van de schermhoogte en vervaagt, over de eerste 85% van het traject. Daardoor blijft de titel achter terwijl de scène wegdrijft.
- De scroll-aanwijzing verdwijnt in de eerste 20%.

## 5. Tekstkaart en boog

**Tekstkaart (crème, 1,2 scherm):**
- Schuift gewoon over het canvas heen.
- Nummer "01" in een cirkel van ongeveer 68 px. De rand tekent zichzelf in 2 s terwijl de cirkel een hele slag ronddraait (`power3.inOut`). Het nummer fadet halverwege in.
- Klein kopje in kapitalen met een stip ervoor.
- Citaat in Editorial, blauw, gecentreerd, smal (ongeveer 30 tekens per regel).

**Hoe tekst binnenkomt:**
- Koppen en citaten: per letter van onzichtbaar naar zichtbaar in 2 s (`power1.out`), 0,02 s tussen letters. Het start als het blok op 80% van het scherm komt en loopt op tijd, niet aan scrollen gekoppeld.
- Alinea's: hetzelfde diagonale masker als de titel, 3 s.

**De boog naar blauw:**
- Een vaste SVG van 1440 × 443 px die 230 px boven de blauwe sectie uitsteekt.
- De vorm is een ellips die breder is dan het scherm. Hij vlakt **niet** af; hij scrolt gewoon mee.
- Een dunne lijn loopt evenwijdig erboven, ongeveer 20 px hoger.
- Op de top een klein gestippeld bolletje, met dunne lijnen die naar beneden uitwaaieren naar de ring met "08h00".

**De blauwe sectie:**
- Kop in twee lettertypes: "Rebooting" in Editorial 65 px, "The system." in de schreefloze letter 65 px.
- Rechts een ring met een geschilderd patroon. De cirkels groeien vanaf 0 (2 s, `expo.out`, 0,2 s na elkaar).
- De cijfers rollen per letter als een kilometerteller (2 s, `power3.out`, 0,075 s per letter).
- De alinea fadet in 3 s in. Een SVG-lijn tekent zich herhaaldelijk.

## 6. De 3D-modellen

Gemaakt in Blender, met Draco gecomprimeerd en webp-texturen:

| Model | Bestand | Driehoeken | Texturen |
|---|---|---|---|
| Opening | 177 KB | 12.400 | golvend vlekkenpatroon, stippenpatroon jurk |
| Vrouw | 296 KB | 5.800 | jurk, vloer, tunnel |
| Lamp | 257 KB | 16.500 | vloer, wandpatroon |
| Blikje | 169 KB | 19.900 | etiket, patroon |

- **Weinig geometrie, één of twee getekende patronen per scène** (1232 × 928 px, losse herhalende patronen zonder figuren), de rest vlakke kleuren.
- **Contourlijnen zitten als aparte meshes in het model** (materialen "Outline", "OutlineWhite") en worden niet achteraf berekend.
- **Het formaat 1232 × 928** is typisch voor beeldgeneratoren. Dat is een aanwijzing, geen bewijs, dat de patronen gegenereerd zijn.

## 7. De rest van de pagina, kort

- **Tunnel (4,3 schermen):**
  - Je vliegt erin. De blauw-crème zigzagringen worden 15× groter en de pillen tuimelen.
  - Aan het eind vult het crème het hele beeld, en daaruit komt de volgende sectie.
  - De knop in het midden wisselt van tekst.
- **Na de tunnel** volgen tekstsecties op blauw. De motieven komen steeds terug: het gestippelde bolletje, dunne waaierlijnen vanuit één punt, cirkels, en een SVG-lijn die zichzelf tekent (een hartslag).
- **Vrouw:** een gevlekte tunnel met een maan, en de figuur op de rug.
- **"Be on the Clock":** woorden in een cirkel rond een punt.
- **"Encounter the Balance":** cirkels die aan lijnen van boven hangen.
- **Blikjes:** een rij die over het blauw rolt.
- **Een groot schreefcitaat** in het midden, dat weer vervaagt.
- **Telefoon (6 schermen, aan scrollen gekoppeld):** een hand met een telefoon op crème met gouden stippen. De telefoon draait, er komt een oranje bol uit, en er verschijnen Z's. De citaten staan rechts.
- **Lamp:** op een stapel boeken, voor een gestippelde wand met zwarte manen.
- **De cyclus:** gestippelde bollen in een baan.
- **Het pad (12,8 schermen):** een dunne lijn met kleine videokaartjes (tips), die horizontaal voorbijtrekken op donkerblauw met sterren. Dit is het rustigste, en eerlijk gezegd het leegste, deel van de pagina.
- **Slot op lichter blauw,** dan een footer op crème met een open boek in 3D.
- **Overgangen tussen crème en blauw** zijn meestal rechte randen. De grote boog komt maar één keer voor: bij de eerste overgang naar blauw.
- **Onzeker:** op vier posities zie ik grijze ruisblokken in beeld. Of dat een bedoelde overgang is of een artefact van de software-rendering, heb ik niet kunnen vaststellen.

**Telefoon (390 × 844):**
- Dezelfde opbouw, maar gestapeld: de ring staat onder de kop en de tekst is gecentreerd.
- De tunnel vult het hele staande scherm.
- In mijn emulatie startte de intro niet na een tik. Of dat aan hun site of aan de emulatie ligt, weet ik niet.

## 8. Wat dit betekent voor de recap

**Wat de eerste versie van de opening fout deed:**
1. **Veeg en camera:** een 2D-veeg met golfbanden en een camera die uit de sterren zakt. Sleep Well heeft geen veeg en geen camerareis: de scène zelf verschijnt, via een effen blauwe kopie en ruis, en draait in.
2. **Titel:** letter-spatiëring die samentrekt. Sleep Well gebruikt een zacht diagonaal masker over 8 s. Veel trager en rustiger.
3. **Vastzetten:** de opening werd vastgezet. Sleep Well zet niets vast: de scène drijft weg terwijl de titel achterblijft.
4. **Boog:** de boog vlakte af. Bij Sleep Well is het een vaste vorm die meescrolt, met een dunne lijn en een bolletje als detail.
5. **Tempo:** te kort. Sleep Well neemt 5,5 s voor de opening en laat daarna alles stilstaan.
6. **Lettertype:** alleen de schreefloze letter. De helft van het effect zit in de schreefletter.

**Wat we overnemen** (opbouw en soort beweging, geen ontwerp):
- Eén vast canvas, HTML-secties eroverheen, tussenblokken als scrollruimte, niets vastgezet.
- Momenten met een onthulling op tijd plus een rustige verschuiving bij scrollen; reizen gekoppeld aan scrollen.
- Een onthulling via een effen kopie en ruis, met indraaien.
- Tekst die per letter of met een diagonaal masker op tijd binnenkomt.
- Afwisseling crème en blauw, één ding tegelijk.
- Per scène een eenvoudig model met één getekend patroon en contourmeshes.

**Wat we niet overnemen:** hun beelden, patronen, modellen, teksten, embleem, de vlekken op de heuvels, de figuur op de rug, het geluid en de vormgeving van de vaste elementen.

**Gevolgen voor de golf:**
- Het model is haalbaar als eenvoudig Blender-object (golf, boot, vijf astronauten, berg) met één getekend golfpatroon als textuur en contourmeshes.
- Higgsfield kan dat patroon maken als los, herhalend patroon zonder figuren. Dat past bij hoe Sleep Well het doet en vermijdt het telprobleem met astronauten.
- De procedurele golf uit de eerste versie kan als tussenstap dienen, maar haalt dit niveau niet.

**Open voor Thijs:**
- **De schreefletter.** De referentie leunt erop.
- **Geluid,** ja of nee. Bij Sleep Well is het een wezenlijk deel van de ervaring.
- **Wie het 3D-model in Blender maakt.**
