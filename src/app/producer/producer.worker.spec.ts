import wasm from '../../../wasm/generator.wasm' with { loader: 'binary' };
import { createGenerator } from './generator';
import { WorkerCommand, WorkerMessage } from './messages';
import { addBatch, createMetrics } from './metrics';

const SETTINGS = { instrumentCount: 2, updatesPerBatch: 100, batchIntervalMs: 50 };

describe('producer.worker', () => {
  let messages: WorkerMessage[];
  let send: (command: WorkerCommand) => void;

  beforeEach(async () => {
    vi.useFakeTimers();
    messages = [];
    await loadWorker();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function loadWorker(): Promise<void> {
    vi.stubGlobal('addEventListener', (_: string, listener: (event: object) => void) => {
      send = (data) => listener({ data });
    });
    vi.resetModules();
    await import('./producer.worker');
  }

  function start(response: Response): Promise<void> {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
    return new Promise((resolve) => {
      vi.stubGlobal('postMessage', (message: WorkerMessage) => {
        messages.push(message);
        resolve();
      });
      send({ type: 'start', wasmUrl: 'generator.wasm', settings: SETTINGS });
    });
  }

  it('should run the Wasm generator, pause and resume', async () => {
    await start(new Response(wasm));
    expect(messages).toEqual([{ type: 'started' }]);

    vi.advanceTimersByTime(50);
    const snapshot = messages[1];
    if (snapshot?.type !== 'snapshot') throw new Error('no snapshot');
    expect(snapshot.metrics).toHaveLength(2);
    expect(snapshot.metrics.every(({ volume }) => volume > 0)).toBe(true);

    send({ type: 'pause' });
    vi.advanceTimersByTime(60_000);
    expect(messages).toHaveLength(2);

    send({ type: 'resume' });
    vi.advanceTimersByTime(50);
    expect(messages).toHaveLength(3);
  });

  it.each([
    [7, 7],
    [0, 1],
  ])('should turn the random number %i into the seed %i', async (random, seed) => {
    vi.stubGlobal('crypto', { getRandomValues: (values: Uint32Array) => values.fill(random) });
    await loadWorker();
    await start(new Response(wasm));
    vi.advanceTimersByTime(50);

    const generate = await createGenerator(wasm, seed, SETTINGS);
    const metrics = createMetrics(SETTINGS.instrumentCount);
    addBatch(metrics, generate());
    expect(messages[1]).toEqual({ type: 'snapshot', metrics });
  });

  it('should report when the Wasm file is missing', async () => {
    await start(new Response(null, { status: 404 }));
    expect(fetch).toHaveBeenCalledWith('generator.wasm');
    expect(messages).toEqual([{ type: 'error', message: 'generator.wasm failed to load (404)' }]);
  });
});
