import { createHash } from 'node:crypto';
import type { Tool } from '@modelcontextprotocol/client';
export function hash(value: unknown) {
  const json = JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
  return createHash('sha256').update(json).digest('hex');
}
export function catalog(
  tools: Pick<Tool, 'name' | 'inputSchema' | 'description'>[],
) {
  const sorted = tools
    .slice()
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return {
    count: tools.length,
    descriptions: hash(sorted.map((t) => [t.name, t.description])),
    schemas: hash(sorted.map((t) => [t.name, t.inputSchema])),
  };
}
