import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cpus, totalmem, arch, platform, release } from 'node:os';
import { readFile, readdir } from 'node:fs/promises';
import { hash } from './catalog.js';
import { rubricVersion } from '../evaluators/llm-evaluator.js';
import manifest from './manifest.json';
import type { catalog } from './catalog.js';

export const scoringVersions = {
  deterministic: 'structural-v4',
  effects: 'effects-v4',
} as const;

export function verifyCatalog(
  treatment: string,
  received: ReturnType<typeof catalog>,
) {
  const expected = manifest[treatment as keyof typeof manifest];
  if (!Object.hasOwn(manifest, treatment) || hash(received) !== hash(expected))
    throw new Error('MCP catalog mismatch for ' + treatment);
}

export async function revision() {
  const git = async (...args: string[]) =>
    (await promisify(execFile)('git', args)).stdout.trim();
  const commit = await git('rev-parse', 'HEAD');
  if (!/^[a-f0-9]{40,64}$/.test(commit))
    throw new Error('Git revision unavailable');
  return { commit, dirty: !!(await git('status', '--porcelain')) };
}

export async function environment() {
  const cpu = cpus();
  const graphics: string[] = [];
  for (const entry of await readdir('/sys/class/drm').catch(() => [])) {
    if (!/^card\d+$/.test(entry)) continue;
    const info = await readFile(
      '/sys/class/drm/' + entry + '/device/uevent',
      'utf8',
    ).catch(() => '');
    const id = info.match(/^PCI_ID=(.+)$/m)?.[1];
    if (id) graphics.push(id);
  }
  return {
    ...(await revision()),
    node: process.version,
    hardware: {
      cpu: cpu[0]?.model ?? null,
      logicalCpus: cpu.length,
      ramBytes: totalmem(),
      graphics: graphics.length ? graphics : null,
      arch: arch(),
      os: platform(),
      kernel: release(),
    },
    evaluatorVersions: {
      ...scoringVersions,
      semantic: rubricVersion,
    },
    manifestVersion: hash(manifest),
  };
}

export async function modelIdentity(host: string, model: string) {
  async function get(path: string) {
    const response = await fetch(new URL(path, host), {
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(path + ' returned ' + response.status);
    return response.json();
  }
  const { version } = await get('/api/version');
  const { models } = await get('/api/tags');
  const item = models.find(
    (m: { name: string }) => m.name === model || m.name === model + ':latest',
  );
  if (!version || !item?.digest)
    throw new Error('Ollama version or model digest unavailable: ' + model);
  return {
    ollamaVersion: version,
    modelDigest: item.digest,
    resolvedModel: item.name,
  };
}
