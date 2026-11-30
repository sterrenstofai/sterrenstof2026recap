# Golfmodel (Blender)

Het 3D-model van de golf wordt met een script gebouwd, zodat het altijd opnieuw te maken is.

1. Blender 5.3 (zonder scherm) bouwt eerst de vorm en schrijft de patroongrenzen naar `u-grenzen.json`.
2. `patroon.py` tekent het voorlopige patroon (`golf-patroon.jpg`) op die grenzen.
3. Blender bouwt opnieuw met het patroon en exporteert `site/public/models/golf.glb`.

```bash
B=/pad/naar/blender
$B -b --factory-startup -P tools/blender/golf.py -- tools/blender/golf-patroon.jpg /tmp/golf.glb
python3 tools/blender/patroon.py tools/blender/golf-patroon.jpg
$B -b --factory-startup -P tools/blender/golf.py -- tools/blender/golf-patroon.jpg site/public/models/golf.glb
```

Bekijken: `/lab/golf/` (rondkijken met de muis of vingers).

Het patroon is een tussenstap. Het hoort vervangen te worden door een getekend patroon uit Higgsfield: een los, herhalend patroon zonder figuren en zonder tekst.
