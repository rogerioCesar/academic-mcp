// Run from mcp-experiments after building mcp-server. Decorators read env at import.
import { globSync } from 'node:fs';
import { createRequire } from 'node:module';
const server = createRequire(
  new URL('../../mcp-server/package.json', import.meta.url),
);
server('reflect-metadata');
const { z } = server('zod');
const { catalog, orderedTools } = await import('../src/benchmark/catalog.ts');
const tools = [];
for (const file of globSync('dist/modules/*/tools/*.tools.js', {
  cwd: '../mcp-server',
})) {
  const module = await import('../../mcp-server/' + file);
  for (const klass of Object.values(module)) {
    for (const method of Object.getOwnPropertyNames(klass.prototype)) {
      const options = Reflect.getOwnMetadata(
        'nestjs:mcp:primitive',
        klass.prototype[method],
      )?.options;
      if (options)
        tools.push({
          name: options.name,
          description: options.description,
          annotations: options.annotations,
          inputSchema: z.toJSONSchema(options.inputSchema, { io: 'input' }),
        });
    }
  }
}
if (!tools.length || new Set(tools.map((t) => t.name)).size !== tools.length)
  throw Error('Missing or duplicate reference tools');
console.log(JSON.stringify(catalog(orderedTools(tools))));
