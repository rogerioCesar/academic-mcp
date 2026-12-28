import 'reflect-metadata';
import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { DescriptionType } from '../src/modules/common/types/descriptions.type.js';
import {
  catalog,
  orderedTools,
} from '../../mcp-experiments/src/benchmark/catalog.js';
import manifest from '../../mcp-experiments/src/benchmark/manifest.json' with { type: 'json' };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function registeredTools(mode: DescriptionType) {
  // Decorators capture their description when their module is evaluated.
  vi.stubEnv('DESCRIPTION_TYPE', mode);
  vi.resetModules();
  const tools = [];
  for (const file of globSync('src/modules/*/tools/*.tools.ts').sort()) {
    const module = await import(/* @vite-ignore */ resolve(file));
    for (const controller of Object.values(module)) {
      if (typeof controller !== 'function' || !controller.prototype) continue;
      for (const key of Object.getOwnPropertyNames(controller.prototype)) {
        const method = controller.prototype[key];
        if (typeof method !== 'function') continue;
        const metadata = Reflect.getOwnMetadata('nestjs:mcp:primitive', method);
        if (!metadata) continue;
        const { description, inputSchema, ...options } = metadata.options;
        expect(description?.trim().length, options.name).toBeGreaterThan(0);
        const schema = z.toJSONSchema(inputSchema, { io: 'input' });
        const calls: unknown[] = [];
        // Probe dispatch only. The published schema is compared independently.
        const client = new Proxy(
          {},
          {
            get:
              (_, method) =>
              (...args: unknown[]) => {
                calls.push([method, ...args]);
                return Promise.resolve({ ok: true });
              },
          },
        );
        const params = Object.fromEntries(
          Object.keys(schema.properties ?? {}).map((k) => [k, 'probe-' + k]),
        );
        const result = await method.call({ client }, params);
        expect(calls, options.name).toHaveLength(1);
        tools.push({
          name: options.name as string,
          description: description as string,
          annotations: options.annotations,
          inputSchema: schema as { type: 'object' },
          contract: {
            ...options,
            inputSchema: schema,
            controller: controller.name,
            key,
            handler: method.toString(),
            calls,
            result,
          },
        });
      }
    }
  }
  return tools;
}

it('keeps every registered contract, annotation and client dispatch invariant across treatments', async () => {
  const modes = Object.values(DescriptionType);
  expect(modes).toEqual(['concise', 'moderate', 'detailed', 'coordinated']);
  expect(Object.keys(manifest).sort()).toEqual([...modes].sort());
  const variants = [];
  for (const mode of modes) {
    const tools = await registeredTools(mode);
    expect(new Set(tools.map((t) => t.name)).size).toBe(46);
    expect(catalog(orderedTools(tools))).toEqual(manifest[mode]);
    variants.push(tools);
  }
  for (const [index, tool] of variants[0].entries()) {
    const versions = variants.map((tools) => tools[index]);
    for (const version of versions)
      expect(version.contract, tool.name).toStrictEqual(tool.contract);
    expect(
      new Set(versions.map((t) => t.description.trim())).size,
      tool.name,
    ).toBe(modes.length);
  }
});

const normalized = (text: string) => text.trim().replace(/\s+/g, ' ');

// Length and literal constraints are controls, not a semantic oracle.
it('keeps coordinated within 10% of each detailed description and preserves domain literals', async () => {
  const detailed = await registeredTools(DescriptionType.DETAILED);
  const coordinated = await registeredTools(DescriptionType.COORDINATED);
  const literals = (text: string) =>
    new Set(
      (text.match(/\b[A-Z][A-Z_]+\b|\b[0-9]+\b/g) ?? []).filter(
        (token) => !['API', 'ID'].includes(token),
      ),
    );
  for (const [index, tool] of detailed.entries()) {
    const reference = normalized(tool.description);
    const candidate = normalized(coordinated[index].description);
    expect(
      Math.abs(candidate.length - reference.length) * 10,
      tool.name,
    ).toBeLessThanOrEqual(reference.length);
    expect(literals(candidate), tool.name).toEqual(literals(reference));
    expect(candidate, tool.name).not.toMatch(
      /\bsc-?\d+\b|\b\d{10,}\b|\b(?:library|napne|neabi|assistance)_\w+/i,
    );
  }
});

it('matches the approved examples and documents every registered operation once', async () => {
  const doc = readFileSync('../mcp-experiments/COORDINATION.md', 'utf8');
  const matrix = doc.split('## Exemplos aprovados')[0];
  const names = [...matrix.matchAll(/^\| `(\w+)` \|/gm)].map((m) => m[1]);
  const tools = await registeredTools(DescriptionType.COORDINATED);
  expect(names.sort()).toEqual(tools.map((t) => t.name).sort());
  const examples = [...doc.matchAll(/### (\w+)\n\n```text\n([\s\S]*?)\n```/g)];
  expect(examples).toHaveLength(3);
  for (const [, name, text] of examples) {
    expect(
      normalized(tools.find((t) => t.name === name)!.description),
      name,
    ).toBe(normalized(text));
  }
});

it('offers only fields accepted by the solicitation PATCH contract', async () => {
  for (const mode of Object.values(DescriptionType)) {
    const tools = await registeredTools(mode);
    const update = tools.find((t) => t.name === 'library_update_solicitation')!;
    expect(
      Object.keys(update.contract.inputSchema.properties ?? {}).sort(),
    ).toEqual(['description', 'id', 'requestingSector', 'title']);
    expect(normalized(update.description), mode).not.toMatch(/\brequester\b/i);
  }
});

it('states project status and foreign key effects in both long treatments', async () => {
  for (const mode of [DescriptionType.DETAILED, DescriptionType.COORDINATED]) {
    const tools = await registeredTools(mode);
    const description = (name: string) =>
      normalized(tools.find((t) => t.name === name)!.description);
    for (const action of ['create', 'update']) {
      const text = description('neabi_' + action + '_project');
      for (const value of [
        'PLANNING',
        'IN_PROGRESS',
        'SUSPENDED',
        'CANCELLED',
        'COMPLETED',
      ])
        expect(text).toContain(value);
      expect(text.includes('defaults to PLANNING')).toBe(action === 'create');
    }
    expect(description('neabi_delete_project')).toContain(
      'events keep their own records but lose their project reference',
    );
    expect(description('assistance_delete_aid_call')).toMatch(
      /Deleting the call also removes [^.]*applications/,
    );
  }
});
