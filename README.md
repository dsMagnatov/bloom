# Bloom

An interactive garden for breathing breaks. Drag a floating flower and release it to let it rise. Move the pointer over the meadow to part the grass and gently bend the flowers.

Choose a one, three or five minute practice, or select **Take a break** for a one-minute session. The optional wind sound is generated locally with Web Audio.

## Run locally

From the repository root, run

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Open [Bloom](http://127.0.0.1:3000/). The site is static and requires no build step.

## Source

- `index.html` contains the interface, custom Exhale lettering, breathing timer and audio.
- `meadow.js` animates the flower meshes with WebGL or a software renderer and handles dragging.
- `garden.js` draws the hills and plants and handles pointer interaction.
- `ocean.js` simulates the bubbles and wakes.

Nunito is bundled under the [SIL Open Font License](OFL.txt).
