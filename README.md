# Fjord Collimator

**Game ID: G1212** — a small, dependency-free 2D optics puzzle built with HTML5 Canvas, CSS, and vanilla JavaScript modules.

The 800×500 scene is rendered as crisp low-resolution pixel art, with layered snow peaks, glacier walls, a fjord channel, drifting floes, aurora, and animated snowfall.

## Run

Open `index.html` in a modern browser, or serve this folder from a local web server (recommended for ES modules).

## Play

- Adjust the collimator angle with the slider or drag the optical dial on the canvas.
- Press **Fire beam** to send a five-ray pulse through the moving ice.
- Align the beam with the target aperture and earn enough hits to unlock the next level.
- **Reset level** restarts the current puzzle; **Next level** appears when its score goal is reached.

## Structure

- `index.html`, `style.css` — accessible page shell and responsive presentation.
- `js/main.js` — browser entry point.
- `js/game.js` — input, level progression, score, and animation loop.
- `js/physics.js` — ray propagation, collimation, aperture checks, and iceberg collision.
- `js/renderer.js` — canvas drawing and responsive high-DPI sizing.
- `js/levels.js` — data-driven level and mechanism configuration.
- `assets/` — reserved for optional local art; the game currently draws its visuals on canvas.
