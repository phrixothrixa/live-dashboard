import { createGenerator } from './generator';
import { WorkerCommand, WorkerMessage } from './messages';
import { Producer } from './producer';
import { ProducerSettings } from './producer-settings';

// Fixed so that a run can be repeated. Must not be 0, see random() in wasm/generator.ts.
const SEED = 1;

let producer: Producer;

addEventListener('message', async ({ data }: MessageEvent<WorkerCommand>) => {
  switch (data.type) {
    case 'start':
      try {
        await start(data.wasmUrl, data.settings);
      } catch (error) {
        send({ type: 'error', message: (error as Error).message });
      }
      break;
    case 'pause':
      producer.pause();
      break;
    case 'resume':
      producer.resume();
      break;
  }
});

async function start(wasmUrl: string, settings: ProducerSettings): Promise<void> {
  const response = await fetch(wasmUrl);
  if (!response.ok) {
    throw new Error(`generator.wasm failed to load (${response.status})`);
  }
  const generate = await createGenerator(await response.arrayBuffer(), SEED, settings);
  producer = new Producer(settings, generate, (metrics) => send({ type: 'snapshot', metrics }));
  producer.resume();
  send({ type: 'started' });
}

function send(message: WorkerMessage): void {
  postMessage(message);
}
