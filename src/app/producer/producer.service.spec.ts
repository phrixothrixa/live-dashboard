import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FakeWorker, useFakeWorkers } from './fake-worker';
import { createMetrics } from './metrics';
import { DEFAULT_SETTINGS, SETTING_LIMITS } from './producer-settings';
import { ProducerService } from './producer.service';

const NEW_SETTINGS = { instrumentCount: 2, updatesPerBatch: 10, batchIntervalMs: 50 };

describe('ProducerService', () => {
  let workers: FakeWorker[];
  let service: ProducerService;

  beforeEach(() => {
    workers = useFakeWorkers();
    const page = { baseURI: 'https://example.com/live-dashboard/' };
    TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: page }] });
    service = TestBed.inject(ProducerService);
  });

  function startWithTrades() {
    workers[0].reply({ type: 'started' });
    const metrics = createMetrics(5).map((row) => ({ ...row, volume: 40 }));
    workers[0].reply({ type: 'snapshot', metrics });
    return metrics;
  }

  it('should start one run with the defaults', () => {
    expect(workers).toHaveLength(1);
    expect(workers[0].commands).toEqual([
      {
        type: 'start',
        wasmUrl: 'https://example.com/live-dashboard/media/generator.wasm',
        settings: DEFAULT_SETTINGS,
      },
    ]);
    expect(service.status()).toBe('loading');
    expect(service.metrics()).toEqual(createMetrics(5));
  });

  it('should show the latest snapshot', () => {
    const metrics = startWithTrades();
    expect(service.status()).toBe('running');
    expect(service.metrics()).toEqual(metrics);
  });

  it('should pause and resume the same worker and keep the totals', () => {
    const metrics = startWithTrades();

    service.pause();
    workers[0].reply({ type: 'snapshot', metrics });
    expect(service.status()).toBe('paused');
    service.resume();
    expect(service.status()).toBe('running');

    expect(workers).toHaveLength(1);
    expect(workers[0].commands.slice(1)).toEqual([{ type: 'pause' }, { type: 'resume' }]);
    expect(service.metrics()).toEqual(metrics);
  });

  it('should replace the run and clear the totals on apply, also when paused', () => {
    startWithTrades();
    service.pause();

    service.apply(NEW_SETTINGS);

    expect(workers[0].terminated).toBe(true);
    expect(workers).toHaveLength(2);
    expect(workers[1].commands).toMatchObject([{ type: 'start', settings: NEW_SETTINGS }]);
    expect(service.settings()).toEqual(NEW_SETTINGS);
    expect(service.metrics()).toEqual(createMetrics(2));
    workers[1].reply({ type: 'started' });
    expect(service.status()).toBe('running');
    service.pause();
    expect(workers[1].commands.at(-1)).toEqual({ type: 'pause' });
  });

  it('should ignore late results from the previous run', () => {
    const oldMetrics = startWithTrades();
    service.apply(NEW_SETTINGS);

    workers[0].reply({ type: 'started' });
    workers[0].reply({ type: 'snapshot', metrics: oldMetrics });
    workers[0].reply({ type: 'error', message: 'old run' });

    expect(service.status()).toBe('loading');
    expect(service.metrics()).toEqual(createMetrics(2));
  });

  it('should report a start error, stop the worker and allow a new run', () => {
    workers[0].reply({ type: 'error', message: 'generator.wasm failed to load (404)' });
    expect(service.status()).toBe('error');
    expect(service.error()).toBe(
      'Could not start the data producer: generator.wasm failed to load (404)',
    );
    expect(workers[0].terminated).toBe(true);

    service.apply(DEFAULT_SETTINGS);
    workers[1].reply({ type: 'started' });
    expect(service.status()).toBe('running');
  });

  it('should drop the full stop of a browser error, because the pages add their own', () => {
    workers[0].reply({ type: 'error', message: 'Failed to fetch.' });
    expect(service.error()).toBe('Could not start the data producer: Failed to fetch');
  });

  it('should report a worker script that cannot be loaded', () => {
    workers[0].onerror({});
    expect(service.status()).toBe('error');
    expect(service.error()).toBe(
      'Could not start the data producer: the worker script failed to load',
    );
    expect(workers[0].terminated).toBe(true);
  });

  it('should report a worker that cannot be created and allow a new run', () => {
    vi.spyOn(workers, 'push').mockImplementationOnce(() => {
      throw new Error('blocked');
    });
    service.apply(DEFAULT_SETTINGS);
    expect(service.status()).toBe('error');
    expect(service.error()).toBe('Could not start the data producer: blocked');

    service.apply(DEFAULT_SETTINGS);
    workers[1].reply({ type: 'started' });
    expect(service.status()).toBe('running');
  });

  it('should not call a crash during the run a failed start', () => {
    startWithTrades();
    workers[0].onerror({ message: 'unreachable' });
    expect(service.status()).toBe('error');
    expect(service.error()).toBe('The data producer stopped unexpectedly: unreachable');
    expect(workers[0].terminated).toBe(true);
  });

  it('should stop the worker when the app is destroyed', () => {
    TestBed.resetTestingModule();
    expect(workers[0].terminated).toBe(true);
  });

  it('should have a symbol for every allowed instrument', () => {
    const symbols = createMetrics(SETTING_LIMITS.instrumentCount.max).map(({ symbol }) => symbol);
    expect(new Set(symbols).size).toBe(SETTING_LIMITS.instrumentCount.max);
  });
});
