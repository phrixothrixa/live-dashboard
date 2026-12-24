# Commands

- Install: `npm ci`
- Wasm only: `npm run build:wasm` (writes `public/generator.wasm`, generated, not in git)
- Dev / test / build: `npm start`, `npm test`, `npm run build`. Each one builds the Wasm first, so a clean clone works.

A step is done when `npm test` and `npm run build` pass. Show the output, not a summary of it.

# Decisions

- The generator lives in `wasm/` (AssemblyScript). It has its own seeded PRNG, so tests are deterministic.
- Metrics are plain TypeScript with no Worker or Angular imports. `producer.worker.ts` is a thin shell around that code.
- One worker per run. Apply switches to a new run through `switchMap`, and unsubscribing terminates the old worker.
- The worker sends one snapshot per batch. No throttling: the limit is 20 batches per second and 50 rows.
- Prices are integer cents everywhere. Rounding and currency formatting happen only in templates.
- No UI kit, NgRx, chart or table library. Ask before adding any dependency.

# Working agreement

- One step at a time. Stop after each step and wait for review.
- Do not commit. Propose a message, I commit after reading the diff.
- Smallest code that meets the brief. No options, layers or helpers for cases that cannot happen.
- Comments explain why, never what.

# Commits

- One logical change with its tests. The app builds and tests pass at every commit.
- Imperative subject, up to 60 characters, no prefix, no emoji, no trailing period.
- Add a body only when the reason is not obvious: one to three plain sentences, no bullet lists.

# Gotchas

- Create a new typed array view after every `generate()` call. Memory growth detaches old views.
- Resolve the Wasm URL on the main thread from `document.baseURI` and pass it to the worker, or it breaks under a sub-path.
- jsdom has no `Worker`. Inject a worker factory and use a fake in tests.
