# Skyline Print

English | [Deutsch](README.de.md)

Turns the STL from [`gh skyline`](https://github.com/github/gh-skyline) into a model that is easier to 3D print. Pick a preset, check the preview, download the new STL. Your file never leaves the browser.

![The app with a loaded skyline](docs/app-en.png)

## What it changes

| Original shape | “Balanced” preset |
| --- | --- |
| ![Skyline on a base with vertical walls](docs/before.png) | ![Skyline on a base with sloped walls](docs/after.png) |

- **Sloped base.** The walls lean inwards, so the footprint stays the same size.
- **Text made to print without supports.** The undersides of the letters are cut at 45° instead of hanging out horizontally.
- **One closed mesh.** The original builds the text from thousands of small overlapping boxes. The new file is a single solid and much smaller: 0.5 MB instead of 26 MB for the example.

## Original size

A one-year skyline from `gh skyline` always has the same size, no matter how much you committed:

| | Width | Depth | Height |
| --- | --- | --- | --- |
| Base | 142.5 mm | 27.5 mm | 10 mm |
| Whole model | 142.5 mm | 28.5 mm | 35 mm |

The text sticks out 1 mm at the front, which is why the whole model is deeper than its base. Every additional year adds 17.5 mm of depth. The app shows the size of your original next to the new one and highlights what differs.

## Presets

| Preset | Result |
| --- | --- |
| Balanced | Sloped walls, same footprint |
| Wide base | 45° walls, slightly larger base |
| Engraved text | Name, year and logo are cut into the base |
| Coarse nozzle (0.6 mm) | Bolder text, towers rounded to 0.3 mm layers |
| Fine nozzle (0.2 mm) | Finer text, towers rounded to 0.1 mm layers |
| Repair only | Original shape as a clean mesh |

| Wide base | Engraved text |
| --- | --- |
| ![Base with flat 45 degree walls](docs/wide-base.png) | ![Text cut into the base](docs/engraved.png) |

Everything can be adjusted under “Customize”: slope, text depth and thickness, size, tower height, nozzle and layer height. The app tells you when the text would need supports or is too thin for your nozzle.

The presets have not been test printed yet, so check the slicer preview first.

## Test piece

![The test piece next to the presets](docs/test-piece-en.png)

Switch the preview to “Test piece” to print a small sample before the whole skyline. The app finds the tricky spots on its own: the thinnest part of the text with its neighbouring letters, and the tower that rises furthest above the ones around it. Both are cut from the finished model with your current settings. For the example that is 2.7 cm³ instead of 45 cm³.

Use the same filament and slicer settings as for the real print, otherwise the sample tells you little.

## Getting started

Create your skyline with the GitHub CLI:

```bash
gh extension install github/gh-skyline
gh skyline --user YOUR_NAME --year 2026
```

Then run the app (Node 22 or newer) and open <http://localhost:5190>:

```bash
git clone https://github.com/Tschucki/skyline-print.git
cd skyline-print
npm install
npm run dev
```

No skyline at hand? “Load example” opens [mine from 2026](public/examples).

The app only reads original files from `gh skyline`, not other STLs.

## Development

```bash
npm test
npm run build   # static files in dist/
```

Built with Vue, [shadcn-vue](https://www.shadcn-vue.com), [three.js](https://threejs.org) and [Manifold](https://github.com/elalish/manifold).

| File | Purpose |
| --- | --- |
| `src/lib/skyline/parse.ts` | Finds base, towers and text in the STL |
| `src/lib/skyline/build.ts` | Builds the new model |
| `src/lib/skyline/sample.ts` | Finds the tricky spots for the test piece |
| `src/lib/skyline/settings.ts` | Settings and presets |
| `src/lib/i18n.ts` | German and English texts |

## License

[Apache License 2.0](LICENSE), © 2027 Marcel Wagner

## Legal

[Legal notice](https://marcelwagner.dev/legal-disclosure) · [Privacy policy](https://marcelwagner.dev/privacy-policy)

Not affiliated with GitHub.
