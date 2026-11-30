# Sterrenstof Recap 2026: "Twaalf gezichten op 2026"

Dit is de overdracht van een lang ontwerpgesprek naar Claude Code. Lees dit bestand en de drie documenten in `docs/` volledig voordat je iets bouwt.

## Wat we maken
Een jaaroverzicht van Sterrenstof (sterrenstof.ai), een AI-first branding agency uit Enschede met een bemanning van vijf. Het is een scrollende webervaring die de kwaliteit van https://sleep-well-creatives.com/ moet benaderen. Opdrachtgever is Thijs Mensink, oprichter.

Doel: aandacht en trots, zoals Spotify Wrapped dat jaarlijks krijgt. Het moet gedeeld worden en mensen moeten willen blijven kijken.

## Het concept
Gebaseerd op Hokusai's "De grote golf bij Kanagawa" (vrij van rechten) en zijn serie van gezichten op dezelfde berg.
- De golf is wat in 2026 op iedereen afkwam: AI, tempo, verandering.
- De boot met vijf roeiende astronauten is de bemanning van Sterrenstof.
- De berg staat klein en stil in de verte. Dat is het merk.
- Boodschap voor de bezoeker: de golf komt toch, zorg dat je een berg hebt.
- Slot: "Wat is jouw berg?"

Titel: "Twaalf gezichten op 2026". Twaalf momenten uit het jaar, elk met een eigen beeld. Zie `docs/inhoud.md`.

## De lat, en waarom eerdere versies zijn afgekeurd
Thijs heeft in het ontwerpgesprek zeven richtingen gezien en ze geen van alle goed genoeg gevonden. De laatste poging staat in `prototypes/afgekeurd-twaalf-gezichten.html`. Zijn oordeel daarover: "Dit is echt slecht."

Wat er mis mee was:
- Schermvullende platte prenten die in elkaar overvloeien, met tekst in kaders eroverheen. Geen rust, geen lucht.
- Geen echte diepte: plaatjes met een effect erop in plaats van 3D-scènes.
- De opbouw van de referentie was verkeerd begrepen.

Leer hiervan: bouw niet snel iets groots om het daarna te laten zien. Maak eerst één sectie die echt goed is, laat die zien, en ga pas verder na akkoord. Thijs wil eerst een visueel concept zien voordat er gebouwd wordt.

## De referentie
`docs/referentie-sleep-well.md` beschrijft de opbouw van Sleep Well, sectie voor sectie, met screenshots in `assets/referentie-sleep-well/`.

Regels:
- Neem de opzet, het ritme en de soorten animaties over.
- Bouw hun site niet één op één na en gebruik niets van hun code, beelden, teksten of logo. Het is hun ontwerp, en Sterrenstof is zelf een branding agency.
- Bekijk de site zelf in een echte browser voordat je begint. Scroll er langzaam doorheen en let op timing en overgangen. Stills zijn niet genoeg; dat was de fout van het ontwerpgesprek.

## Stijl
Zie `docs/stijl-en-prenten.md`. Kort:
- Houtsnede in de stijl van Hokusai, gemengd met moderne vlakke illustratie. Stevige zwarte lijnen, vlakke kleuren, papierkorrel.
- Palet: Pruisisch blauw, kobaltblauw, crème papier, inktzwart, goudgele stippen en één rood accent (#ec534d, het rood van Sterrenstof).
- De astronaut is goedgekeurd: slank, menselijke verhoudingen, glad stoffen pak, ronde helm met zwart vizier, rood vierkant embleem op de bovenarm, geen rugzak. Zie `assets/stijl/stijlblad-astronaut.jpg`.
- De bemanning telt altijd precies vijf astronauten.
- Lettertype van Sterrenstof: AT Hauss (in `assets/fonts/`), met Roboto Mono voor kleine labels. De referentie combineert een schreefletter met een schreefloze; een tweede lettertype met schreef is nog niet gekozen en moet met Thijs worden afgestemd.
- Ver van de huisstijl van Sterrenstof mag, omdat een recap een eenmalig moment is. Vier dingen houden het herkenbaar: het rood, het lettertype, de toon ("bemanning", "aan boord") en het merkteken als stempel.

## Techniek
Voorstel, nog niet met Thijs afgestemd:
- Vite, three.js, GSAP met ScrollTrigger en Lenis voor het scrollen.
- Een gewone scrollende pagina met redactionele secties in HTML en CSS, en 3D-scènes als vensters daarin. Niet één groot canvas waar alles in zit.
- Deploy via Netlify; Thijs werkt in de browser, zonder lokale ontwikkelomgeving, en bekijkt het resultaat via deploy previews.
- Het moet goed werken op een telefoon. Respecteer prefers-reduced-motion.

## Werkafspraken
- Schrijf alle zichtbare tekst in het Nederlands. Thijs wil korte, directe taal en geen goeroetoon.
- Verzin geen cijfers, klantnamen, quotes of resultaten. Wat ontbreekt, wordt een zichtbare placeholder tussen vierkante haken.
- Controleer je werk in een echte browser, bewegend, op laptop- en telefoonformaat, voordat je het laat zien. Zeg eerlijk wat je niet hebt kunnen controleren.
- Thijs waardeert tegenspraak boven instemming. Zeg het als iets niet goed genoeg is of niet haalbaar.
- AI-beelden (Higgsfield) lopen snel uiteen in stijl en tellen slecht. Controleer elke prent op het aantal astronauten en op stijl. Laat het beeldmodel nooit tekst of schrifttekens tekenen.

## Eerste stap
1. Bekijk Sleep Well in een echte browser.
2. Bouw alleen de opening: het startscherm, de overgang naar de golf en de titel. Daarna één tekstkaart en de gebogen overgang naar de volgende sectie.
3. Laat dat aan Thijs zien via een deploy preview en vraag wat hij ervan vindt voordat je verdergaat.
