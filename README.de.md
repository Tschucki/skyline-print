# Skyline Druck

[English](README.md) | Deutsch

Macht aus dem STL von [`gh skyline`](https://github.com/github/gh-skyline) ein Modell, das sich leichter 3D-drucken lässt. Preset wählen, Vorschau ansehen, neues STL herunterladen. Deine Datei bleibt dabei im Browser.

![Die App mit einer geladenen Skyline](docs/app-de.png)

## Was sich ändert

| Form im Original | Preset „Ausgewogen“ |
| --- | --- |
| ![Skyline auf einem Podium mit senkrechten Wänden](docs/before.png) | ![Skyline auf einem Podium mit schrägen Wänden](docs/after.png) |

- **Schräges Podium.** Die Wände neigen sich nach innen, die Grundfläche bleibt gleich groß.
- **Schrift, die ohne Stützen auskommen soll.** Die Unterkanten der Buchstaben sind auf 45° abgeschrägt, statt waagerecht in der Luft zu hängen.
- **Ein geschlossenes Netz.** Im Original besteht die Schrift aus Tausenden kleinen Klötzchen, die sich überlappen. Die neue Datei ist ein einziger Körper und viel kleiner: beim Beispiel 0,5 statt 26 MB.

## Presets

| Preset | Ergebnis |
| --- | --- |
| Ausgewogen | Schräge Wände, gleiche Grundfläche |
| Breiter Fuß | 45°-Wände, etwas größeres Podium |
| Vertiefte Schrift | Name, Jahr und Logo sind eingelassen |
| Grobe Düse (0,6 mm) | Kräftigere Schrift, Türme auf 0,3-mm-Schichten gerundet |
| Feine Düse (0,2 mm) | Feinere Schrift, Türme auf 0,1-mm-Schichten gerundet |
| Nur reparieren | Form wie im Original, als sauberes Netz |

| Breiter Fuß | Vertiefte Schrift |
| --- | --- |
| ![Podium mit flachen 45-Grad-Wänden](docs/wide-base.png) | ![In das Podium eingelassene Schrift](docs/engraved.png) |

Unter „Anpassen“ lässt sich alles einzeln einstellen: Schräge, Tiefe und Dicke der Schrift, Größe, Turmhöhe, Düse und Schichthöhe. Die App sagt Bescheid, wenn die Schrift Stützen braucht oder für die Düse zu dünn ist.

Die Presets sind noch nicht probegedruckt. Sieh dir vor dem Druck die Vorschau im Slicer an.

## Loslegen

Deine Skyline erzeugst du mit der GitHub CLI:

```bash
gh extension install github/gh-skyline
gh skyline --user DEIN_NAME --year 2026
```

Dann die App starten (ab Node 22) und <http://localhost:5190> öffnen:

```bash
git clone https://github.com/Tschucki/skyline-druck.git
cd skyline-druck
npm install
npm run dev
```

Keine Skyline zur Hand? „Beispiel laden“ öffnet [meine von 2026](public/examples).

Die App liest nur Originaldateien aus `gh skyline`, keine anderen STLs.

## Entwicklung

```bash
npm test
npm run build   # statische Dateien in dist/
```

Gebaut mit Vue, [shadcn-vue](https://www.shadcn-vue.com), [three.js](https://threejs.org) und [Manifold](https://github.com/elalish/manifold).

| Datei | Aufgabe |
| --- | --- |
| `src/lib/skyline/parse.ts` | Findet Podium, Türme und Schrift im STL |
| `src/lib/skyline/build.ts` | Baut das neue Modell |
| `src/lib/skyline/settings.ts` | Einstellungen und Presets |
| `src/lib/i18n.ts` | Texte auf Deutsch und Englisch |

## Lizenz

[Apache License 2.0](LICENSE), © 2027 Marcel Wagner

## Rechtliches

[Impressum](https://marcelwagner.dev/legal-disclosure) · [Datenschutz](https://marcelwagner.dev/privacy-policy)

Kein Projekt von GitHub.
