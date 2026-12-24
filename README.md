# Bubu în tren

**A browser game for children: a train journey across Romania, with a mission at every station and along the way.**

Bubu, a plush ladybug, takes the night train to Putna on Christmas Eve, drives a freight train over the mountains and
works on a forest steam railway on New Year's Eve. The children help her, and learn something true about the places
and the railway as they go. The game is in Romanian.

![The home page: a steam train in the snow and a ticket for every journey](docs/home.jpg)

| | |
|---|---|
| ![The night train crosses a viaduct under the full moon, with a deer in the valley](docs/viaduct.jpg) | ![A crane loads crates of different weights on the freight train](docs/crane.jpg) |
| ![Bubu brakes the freight train on its way down over a viaduct](docs/descent.jpg) | ![Bubu keeps up the steam of the forest locomotive](docs/steam.jpg) |

## Highlights

- **Three journeys, 58 missions.** Loading a crane, tapping wheels, painting Voroneț, photographing animals from viaducts and more.
- **Real places.** The stations are real, and missions end with a fact about the region or the railway.
- **Made for children.** Short instructions, one to three stars for every mission, and no way to lose.
- **A depot to play in.** Children decorate their locomotives, then see them pull the trains.
- **Works on laptops, tablets and phones**, in both orientations. It lowers its resolution by itself on slow devices.
- **Drawn and played in code.** The landscapes, trains, carols and most sound effects are made with Canvas and Web Audio.
- **No dependencies and no build step.** Plain HTML, CSS and JavaScript modules.
- **Private.** No accounts and no tracking; progress stays in the browser. The only outside request is for the fonts, from Google Fonts.

## The journeys

| | Journey | Route | When | Train | Chapters | Stations | Missions |
|--:|---|---|---|---|--:|--:|--:|
| 1 | Drumul de Crăciun | Timișoara → Putna | 24–25 December | electric night train | 4 | 14 | 27 |
| 2 | Trenul de marfă | Putna → Vișeu de Jos | 28 December | diesel freight train | 2 | 9 | 17 |
| 3 | Mocănița de Revelion | Vișeu de Sus → Paltin | 31 December | narrow-gauge steam train | 1 | 7 | 14 |

Chapters unlock one after another and can be replayed for more stars. Progress is saved at every station, so a journey
can be continued another day.

## Getting started

You need a modern browser and Python 3, which only serves the files.

```sh
git clone https://github.com/rstefan1/bubu-train.git
cd bubu-train
python3 serve.py
```

Open <http://localhost:8000>. Opening `index.html` directly from disk does not work, because browsers load JavaScript
modules only over HTTP.

To play on a phone or tablet in the same network, run `python3 serve.py 8000 0.0.0.0` and open
`http://<your computer's address>:8000` on it.

## For teachers

Add `?profesor` to the address of a journey to open all its chapters at once, for example
<http://localhost:8000/route-01/?profesor>.

## Project structure

```text
index.html, home/      the home page and the list of journeys (home/routes.js)
depot/                 the depot, where the locomotives are decorated
route-01/ … route-03/  one folder for every journey: its data and its entry point
shared/js/
  core/                canvas stage, game loop, input, maths
  world/               sky, light, weather, landscapes, railway
  train/               locomotives, coaches and Bubu
  journey/             the route, the motion of the train, the timetable
  missions/            the mission types and the director that starts them
  game/                chapters, stars, saved progress
  depot/               the locomotives and their decorations
  gfx/                 drawing helpers, scenes, animals, particles
  audio/               recordings, synthesised effects, songs
  ui/                  HUD, panels, icons
shared/css/, assets/   styles, pictures and recordings (in shared/)
docs/                  the pictures in this file
serve.py               development server, with the browser cache turned off
```

The journeys share the engine in `shared/`; a journey itself is mostly data:

| File in `route-NN/js/` | Describes |
|---|---|
| `route-data.js` | stations, timetable, landscapes, viaducts, tunnels, snow |
| `chapters-data.js` | how the journey is split into chapters |
| `missions-data.js` | which mission runs where, with its texts and facts |
| `ambience-data.js` | the sounds of the places |
| `main.js` | connects the data to the engine and registers the mission types |

### Adding a journey

1. Copy the closest existing `route-NN/` folder and change its data.
2. In its `main.js`, register the mission types it uses and give it its own `SaveStore` key.
3. Add it to `home/routes.js` and to the `<noscript>` list in `index.html`.

A new kind of mission is a class in `shared/js/missions/` that extends `Mission` (see
[`mission.js`](shared/js/missions/mission.js)).

## Testing helpers

These parameters go in the address of a journey and can be combined, as in
`route-01/?from=ilva-mica&speed=3`.

| Parameter | Effect |
|---|---|
| `?skip` | starts at the first station, without the menu |
| `?from=<id>` | starts at a station; the ids are in `route-data.js` |
| `?at=<seconds>` | skips the station's mission and fast-forwards the journey |
| `?speed=<n>` | runs the journey `n` times faster |
| `?debug` | exposes the game objects as `window.trenulDebug` |

With `skip`, `from` or `at`, nothing is saved. On the home page, `?mode=winter`, `spring`, `summer` or `autumn` shows
another season; otherwise the calendar chooses it.

## Part of Lumea lui Bubu

The game is one of the buildings in [Lumea lui Bubu](https://github.com/rstefan1/lumea-lui-bubu), a village of games
with Bubu, where it is included as a git submodule in `train/`. All its paths are relative, so it runs from any folder.

## Credits

- Created by Robert Ștefan.
- The recordings come from [Pixabay](https://pixabay.com), under the Pixabay Content License. Their authors are listed in
  [`shared/assets/sounds/README.md`](shared/assets/sounds/README.md).
- The fonts are Baloo 2 and Fredoka, under the SIL Open Font License 1.1.

## License

- **Code**, including the drawings and sound effects it makes: [MIT](LICENSE).
- **Pictures, musical arrangements and texts:** [CC BY-NC-ND 4.0](LICENSE-CONTENT.txt). They may be shared with
  attribution, but not sold or published in a modified form.
- **Not covered:** the likeness of Bubu, which is based on a commercially sold plush toy; the recordings, which are
  under the [Pixabay Content License](shared/assets/sounds/README.md); and the melodies of the carols, which are
  traditional or in the public domain.
