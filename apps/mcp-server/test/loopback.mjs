// Run Nest in its own process. The API and MCP workspaces have separate Nest containers.
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/app.module.js';

if (!process.send) throw Error('Use the integration test runner');
const app = await NestFactory.create(AppModule, {
  logger: false,
  abortOnError: false,
});
process.on('disconnect', async () => {
  await app.close();
});
await app.listen(0, '127.0.0.1');
process.send((await app.getUrl()) + '/mcp');
