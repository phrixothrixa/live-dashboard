# Live dashboard

Angular dashboard fed by simulated market data from an AssemblyScript (Wasm) generator.

Live demo: https://phrixothrixa.github.io/live-dashboard/

Needs Node 22.22.3+, 24.15+ or 26+.

```bash
npm ci
npm start      # http://localhost:4200
npm test
npm run build  # output in dist/
```

`npm start`, `npm test` and `npm run build` compile `wasm/` to `public/generator.wasm` first. Use them instead of calling `ng` directly.

Every push to `main` runs the tests and, if they pass, deploys to GitHub Pages.
