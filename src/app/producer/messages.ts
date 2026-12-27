import { InstrumentMetrics } from './metrics';
import { ProducerSettings } from './producer-settings';

export type WorkerCommand =
  | { type: 'start'; wasmUrl: string; settings: ProducerSettings }
  | { type: 'pause' }
  | { type: 'resume' };

export type WorkerMessage =
  | { type: 'started' }
  | { type: 'snapshot'; metrics: InstrumentMetrics[] }
  | { type: 'error'; message: string };
