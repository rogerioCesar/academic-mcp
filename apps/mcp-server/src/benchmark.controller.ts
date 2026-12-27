import {
  Controller,
  Get,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Read-only preflight for the runner. This endpoint is never registered as an MCP tool.
@Controller('benchmark')
export class BenchmarkController {
  constructor(private readonly config: ConfigService) {}

  @Get('identity')
  async identity() {
    if (this.config.get('BENCHMARK_MODE') !== 'isolated')
      throw new NotFoundException();
    const services = ['LIBRARY', 'NAPNE', 'NEABI', 'ASSISTANCE'];
    const databases = [];
    for (const service of services) {
      const base = this.config.getOrThrow<string>(service + '_API_URL');
      const response = await fetch(new URL('/health/benchmark', base), {
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new ServiceUnavailableException();
      databases.push(await response.json());
    }
    return { databases, descriptionType: this.config.get('DESCRIPTION_TYPE') };
  }
}
