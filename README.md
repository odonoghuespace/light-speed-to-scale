# Light Speed, to Scale

The speed of light shown in real time and to scale: light circling a body, light from Earth to the Moon and back, light between any two bodies in the solar system, a top-down solar system where a sphere of light spreads out and lights up each body as it arrives, and a ride on the light itself from the Sun out past Pluto.

**Live:** https://odonoghuespace.github.io/light-speed-to-scale/

An interactive version of James O'Donoghue's animations *Speed of light around Earth*, *Speed of light from Earth to Moon*, *Light speed is fast, but slow* and the Sun-to-Pluto ride.

## Modes

- **Around:** light running round the equator of the Sun, any planet, the Moon or Pluto (Earth: 7.48 laps a second), with the body's name above it and its diameter marked underneath. When the light moves more than about a sixth of the way round a body in one frame (only the near side shows, so it must be seen in at least three frames per pass), the whole equator is shown lit with three comets (four on the smallest bodies) racing forward. Each comet moves at most a quarter of the gap between comets per frame, at any frame rate, so the motion never appears to run backwards (the wagon-wheel effect). The clock and lap count stay exact.
- **Earth ⇄ Moon:** one pulse out to the Moon and, with *Bounce back*, back again (2.51 s for the round trip), then a pause before the next.
- **Any two:** any pair from the Sun, the planets, the Moon, Pluto and 16 moons of Jupiter, Saturn, Uranus and Neptune. Distance: average, closest or farthest over 1950–2050 (with the date), today, or any date. Light as a ball or as rings; sizes true, ×10 or ×50 (the Sun stays true size). *All moons of Jupiter / Saturn / Uranus* lines the planet and its moons up to scale and times the light reaching each one.
- **Tall screens:** on a phone held upright, pairs and moon line-ups run corner to corner, so the whole width is used.
- **Solar system:** real positions on any date 1950–2050, seen from above, from the inner planets out to Pluto, or around Earth, Jupiter, Saturn, Uranus or Neptune with their moons. Each body shows the time the light took to reach it. Scroll or pinch to zoom (from about 3,000 km out to 50 AU, past Pluto), drag to pan, double-click to reset.
- **Ride the light:** a 3D ride on the light front, leaving the Sun on 1 January 2027 (5 h 30 min to Pluto in real time). The planets, the Moon and Pluto are lined up along the path at their real distances and sizes; Ceres and the asteroids are where they really are. The camera turns to watch each world go by. **‹ ›** (or ← →) step from world to world: each step starts as the camera begins to turn. **View angle** (2° to 70°, top to bottom) sets how close each world passes: the world always fills a quarter of the view as it goes by, so a wider view means a closer pass, and the same speed of light then looks far faster. **Look back** at the Sun or **Ahead**; drag to look round, scroll to zoom, and click a world (or its dot on the strip or the map) to go to it. On fast forward the camera only turns to worlds it has time to follow. Loads its own data (about 14 MB) the first time it is opened.
- **Speed:** 1/100 to 10,000× real time; anything but real time is marked on screen (e.g. ×100). **H** hides the controls; space pauses. **Sound** toggles the arrival blip. Playback becomes audible after you interact with the controls.

## Method and sources

- Speed of light 299,792.458 km/s. Travel times are surface to surface; distances on the bar are centre to centre.
- Planets and Pluto: JPL Keplerian elements (Standish, *Approximate Positions of the Planets*), good to about 0.1% in distance over 1950–2050. Earth is placed from the Earth–Moon barycentre.
- Moon: *Astronomical Almanac* low-precision formulae.
- Moons of the giant planets: precessing mean orbits fitted to JPL Horizons positions over 1950–2050 (starting from the JPL Planetary Satellite Mean Elements), including Mimas's and Tethys's 71-year resonance libration. Within 0.5° of Horizons for most moons and 1–3° for Europa, Mimas and Miranda.
- Radii and flattening: NASA Planetary Fact Sheets; Sun 695,700 km (IAU 2015).
- Surface maps: Sun, Moon, Mercury, Venus (cloud tops), Earth and its clouds, Mars, Jupiter, Saturn and rings, Uranus, Neptune from [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0, based on NASA mission data); Pluto from the New Horizons global map (PIA11707), NASA/JHUAPL/SwRI. The giant planets' moons are drawn in plain colour.
- Milky Way background: [NASA SVS Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851/) (NASA Goddard Scientific Visualization Studio / Ernie Wright), reprojected around the galactic core with ecliptic north up (so the band crosses at its true ~60° to the planets' plane) and dimmed for display.

Ride the light also uses: the [Tycho-2 catalogue](https://www.cosmos.esa.int/web/hipparcos/tycho-2) (ESA; copy from NASA HEASARC), about 940,000 stars to magnitude 11; the NASA SVS Deep Star Maps 2020 star map as a sky cube; JPL Small-Body Database orbits for Ceres and the asteroids (one in four brighter than absolute magnitude 14.5); a NASA SDO/AIA 171 Å image of the Sun from 8 May 2024 (courtesy of NASA/SDO and the AIA science team); NASA Blue Marble Next Generation and Black Marble 2016 for Earth by day and night; and the Dawn global mosaic of Ceres (NASA/JPL-Caltech/UCLA/MPS/DLR/IDA, via USGS Astrogeology).

Rendering uses [three.js](https://threejs.org) (MIT), with its Line2 add-on for the ride's orbit lines (`ride/lines/`, MIT).

## Licence

Code: MIT (see `LICENSE`). The surface maps keep their own terms above: Solar System Scope maps are CC BY 4.0; NASA imagery is public domain. The [arrival blip by Qvantor](https://freesound.org/people/Qvantor/sounds/878246/) is CC0.
