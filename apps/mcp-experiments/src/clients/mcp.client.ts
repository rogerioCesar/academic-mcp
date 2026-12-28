import {
  Client,
  StreamableHTTPClientTransport,
  Tool,
} from '@modelcontextprotocol/client';
import { MCP_SERVER_URL } from '../config/variables.js';

export class McpClient {
  private readonly client: Client;
  private readonly transport: StreamableHTTPClientTransport;
  private connected: boolean = false;

  constructor() {
    this.client = new Client({ name: 'academic-mcp-client', version: '1.0.0' });
    this.transport = new StreamableHTTPClientTransport(new URL(MCP_SERVER_URL));
  }

  async connect() {
    if (this.connected) return;

    await this.client.connect(this.transport);
    this.connected = true;
  }

  async listTools(): Promise<Tool[]> {
    const tools: Tool[] = [];
    const seen = new Set<string>();
    let cursor: string | undefined;
    do {
      const page = await this.client.listTools({ cursor });
      tools.push(...page.tools);
      cursor = page.nextCursor;
      if (cursor && seen.has(cursor))
        throw new Error('Repeated MCP catalog cursor');
      if (cursor) seen.add(cursor);
    } while (cursor);
    return tools;
  }

  async callTool(
    name: string,
    args: Record<string, unknown> = {},
    signal?: AbortSignal,
  ) {
    return this.client.callTool({ name, arguments: args }, { signal });
  }

  async close() {
    if (!this.connected) return;

    await this.client.close();
    this.connected = false;
  }
}
