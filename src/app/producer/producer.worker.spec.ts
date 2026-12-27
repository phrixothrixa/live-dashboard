import wasm from '../../../public/generator.wasm' with { loader: 'binary' };
import { WorkerCommand, WorkerMessage } from './messages';
import './producer.worker';

const SETTINGS = { instrumentCount: 2, updatesPerBatch: 100, batchIntervalMs: 50 };

describe('producer.worker', () => {
  let messages: WorkerMessage[];

  beforeEach(() => {
    vi.useFakeTimers();
    messages = [];
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function send(command: WorkerCommand): void {
    dispatchEvent(new MessageEvent('message', { data: command }));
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

  it('should ask the server for the current Wasm file and report when it is missing', async () => {
    await start(new Response(null, { status: 404 }));
    expect(fetch).toHaveBeenCalledWith('generator.wasm', { cache: 'no-cache' });
    expect(messages).toEqual([{ type: 'error', message: 'generator.wasm failed to load (404)' }]);
  });
});
