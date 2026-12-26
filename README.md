# Bloom

An interactive garden for breathing breaks. Drag a floating flower and release it to let it rise. Move the pointer over the meadow to part the grass and gently bend the flowers.

Open **Practices** in the menu to choose a one, three or five minute session. The optional wind sound is generated locally with Web Audio.

## Run locally

From the repository root, run

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Open [Bloom](http://127.0.0.1:3000/). The site is static and requires no build step.

Before committing a change to any script, run `./release.sh`. It renews the version in the script tags, so browsers do not mix old and new files.

## Source

- `index.html` contains the interface, lettering, breathing timer and audio.
- `meadow.js` animates the flower meshes with WebGL or a software renderer and handles dragging.
- `garden.js` draws the hills and plants and handles pointer interaction.
- `ocean.js` simulates the bubbles and wakes.
- `lens.js` flattens the layers and shows them through an underwater fisheye lens.
- `frame.js` draws the white frame around the menu and the barcode.
- `journey.js` turns the scroll position into the timeline of the scene: exit, chrome growth, text, return, player.
- `star.js` ray marches the chrome star; `player.js` runs the music player.
- `branches-*.webp` are the chrome branches. Each `-map.webp` stores when every pixel grows in.
- `music/` holds three original ambient tracks, synthesized for this page. `music/phone/` holds brighter mixes for phone speakers.
- `loader.js` shows the counting preloader and hands over to the scene.
- `melt.js` dissolves the headline and the poster text like ink in water.
- `ornament.js` moves the lettering and chrome layers with the pointer.
- `chrome-thorn.webp` and `chrome-wire.webp` are pre-rendered chrome sculptures.

Manrope, Instrument Serif and Ballet are bundled under the [SIL Open Font License](OFL.txt).
