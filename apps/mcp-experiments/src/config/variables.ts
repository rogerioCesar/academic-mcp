function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const MCP_SERVER_URL = required('MCP_SERVER_URL');

export function getExperimentConfig() {
  return {
    model: required('OLLAMA_MODEL'),
    host: required('OLLAMA_HOST'),
    descriptionType: required('DESCRIPTION_TYPE'),
  };
}
