import { TestBed } from '@angular/core/testing';
import { WorkerCommand, WorkerMessage } from './messages';
import { WORKER_FACTORY } from './producer.service';

// jsdom has no Worker.
export class FakeWorker {
  readonly commands: WorkerCommand[] = [];
  terminated = false;
  onmessage!: (event: { data: WorkerMessage }) => void;
  onerror!: (event: { message?: string }) => void;

  postMessage(command: WorkerCommand): void {
    this.commands.push(command);
  }

  terminate(): void {
    this.terminated = true;
  }

  reply(message: WorkerMessage): void {
    this.onmessage({ data: message });
  }
}

// Returns every worker created during the test, oldest first.
export function useFakeWorkers(): FakeWorker[] {
  const workers: FakeWorker[] = [];
  const createWorker = () => {
    const worker = new FakeWorker();
    workers.push(worker);
    return worker;
  };
  TestBed.configureTestingModule({
    providers: [{ provide: WORKER_FACTORY, useValue: createWorker }],
  });
  return workers;
}
