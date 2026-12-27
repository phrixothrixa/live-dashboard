import { DOCUMENT, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, Observable, of, Subject, switchMap } from 'rxjs';
import wasmPath from '../../../wasm/generator.wasm' with { loader: 'file' };
import { WorkerCommand, WorkerMessage } from './messages';
import { createMetrics, InstrumentMetrics } from './metrics';
import { DEFAULT_SETTINGS, ProducerSettings } from './producer-settings';

export type ProducerStatus = 'loading' | 'running' | 'paused' | 'error';

export const WORKER_FACTORY = new InjectionToken<() => Worker>('WORKER_FACTORY', {
  factory: () => () =>
    new Worker(new URL('./producer.worker', import.meta.url), { type: 'module' }),
});

@Injectable({ providedIn: 'root' })
export class ProducerService {
  private readonly createWorker = inject(WORKER_FACTORY);
  private readonly wasmUrl = new URL(wasmPath, inject(DOCUMENT).baseURI).href;
  private readonly runs = new Subject<ProducerSettings>();
  private worker!: Worker;

  readonly settings = signal(DEFAULT_SETTINGS);
  readonly status = signal<ProducerStatus>('loading');
  readonly metrics = signal<InstrumentMetrics[]>([]);
  readonly error = signal('');
  readonly failedAt = signal<Date | null>(null);

  constructor() {
    this.runs
      .pipe(
        switchMap((settings) =>
          this.run(settings).pipe(
            catchError(({ message }: Error) => of<WorkerMessage>({ type: 'error', message })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((message) => this.handle(message));
    this.apply(DEFAULT_SETTINGS);
  }

  apply(settings: ProducerSettings): void {
    this.settings.set(settings);
    this.status.set('loading');
    this.metrics.set(createMetrics(settings.instrumentCount));
    this.runs.next(settings);
  }

  pause(): void {
    this.send({ type: 'pause' });
    this.status.set('paused');
  }

  resume(): void {
    if (this.status() !== 'paused') return;
    this.send({ type: 'resume' });
    this.status.set('running');
  }

  private run(settings: ProducerSettings): Observable<WorkerMessage> {
    return new Observable((subscriber) => {
      const fail = (message: string) => {
        subscriber.next({ type: 'error', message });
        subscriber.complete();
      };
      const worker = this.createWorker();
      worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) =>
        data.type === 'error' ? fail(data.message) : subscriber.next(data);
      worker.onerror = (event) => fail(event.message || 'the worker script failed to load');
      this.worker = worker;
      this.send({ type: 'start', wasmUrl: this.wasmUrl, settings });
      return () => worker.terminate();
    });
  }

  private handle(message: WorkerMessage): void {
    switch (message.type) {
      case 'started':
        this.status.set('running');
        break;
      case 'snapshot':
        this.metrics.set(message.metrics);
        break;
      case 'error': {
        const reason = message.message.replace(/\.$/, '');
        this.error.set(
          this.status() === 'loading'
            ? `Could not start the data producer: ${reason}`
            : `The data producer stopped unexpectedly: ${reason}`,
        );
        this.failedAt.set(new Date());
        this.status.set('error');
        break;
      }
    }
  }

  private send(command: WorkerCommand): void {
    this.worker.postMessage(command);
  }
}
