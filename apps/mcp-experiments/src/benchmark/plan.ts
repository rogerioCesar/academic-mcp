import type { Scenario } from '../types/scenarios.types.js';
import { hash } from './catalog.js';
function integer(value: string, min = 0, max = 2147483647) {
  if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max)
    throw new Error('Invalid integer: ' + value);
  return Number(value);
}
export function generation(seed = process.env.OLLAMA_SEED ?? '42') {
  return {
    think: false,
    options: { temperature: 0, num_ctx: 16384, seed: integer(seed) },
  };
}
export function schedule(selected: Scenario[], count = '1', seed?: string) {
  const repetitions = integer(count, 1, 10000);
  let state = integer(seed ?? '0');
  const trials = [];
  for (let repetition = 1; repetition <= repetitions; repetition++) {
    const block = selected.slice();
    // Fisher-Yates with a reproducible 32-bit LCG stream across blocks.
    if (seed !== undefined)
      for (let i = block.length - 1; i > 0; i--) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        const j = Math.floor((state / 4294967296) * (i + 1));
        [block[i], block[j]] = [block[j], block[i]];
      }
    for (const scenario of block) {
      const order: number = trials.length + 1;
      trials.push({
        scenario,
        trial: {
          scenarioId: scenario.id,
          scenarioVersion: hash(scenario),
          repetition,
          order,
        },
      });
    }
  }
  return trials;
}
export type Trial = ReturnType<typeof schedule>[number]['trial'];
