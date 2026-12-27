import { FIELDS_PER_UPDATE } from './metrics';
import { ProducerSettings } from './producer-settings';

interface GeneratorExports {
  memory: WebAssembly.Memory;
  init(seed: number, instrumentCount: number, updatesPerBatch: number): void;
  generate(): number;
}

export async function createGenerator(
  wasm: BufferSource,
  seed: number,
  settings: ProducerSettings,
): Promise<() => Int32Array> {
  const { instance } = await WebAssembly.instantiate(wasm).catch(({ message }: Error) => {
    throw new Error(`generator.wasm failed to start: ${message}`);
  });
  const { memory, init, generate } = instance.exports as unknown as GeneratorExports;
  init(seed, settings.instrumentCount, settings.updatesPerBatch);

  return () => {
    const address = generate();
    return new Int32Array(memory.buffer, address, settings.updatesPerBatch * FIELDS_PER_UPDATE);
  };
}
