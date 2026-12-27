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

`npm start`, `npm test` and `npm run build` compile `wasm/generator.ts` to `wasm/generator.wasm` first. Use them instead of calling `ng` directly.

After a change in `wasm/`, run `npm run build:wasm` in a second terminal: a running `npm start` then reloads the page. A running `npm test` doesn't notice the new file, so restart it.

Every push to `main` runs the tests and, if they pass, deploys to GitHub Pages.

## Decisions

- **All calculations run in the worker.** The page gets one finished snapshot per batch, so work on the page can't delay the data.
- **One worker per run.** Apply ends the old worker and starts a new one through `switchMap`, so late results can't reach the new run.
- **One flat `Int32Array` per batch.** Wasm writes seven whole numbers per trade, and TypeScript reads them in place without creating objects.
- **Whole cents everywhere.** The sums stay exact. Rounding and currency formatting happen only in the templates.
- **A random seed per run.** Every run shows different prices. The generator tests pass a fixed seed, so they always see the same data.
- **No UI, state or table library.** One table, one form and five values don't need one.
