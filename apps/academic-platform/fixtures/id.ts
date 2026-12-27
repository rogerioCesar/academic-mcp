// Fixed UUIDs for seed records only. Never allocate a new key by array position.
const namespaces = {
  material: '10000001',
  loan: '10000002',
  solicitation: '10000003',
  technology: '20000001',
  request: '20000002',
  followUp: '20000003',
  project: '30000001',
  event: '30000002',
  aidCall: '40000001',
  application: '40000002',
};

export function fixtureId(kind: keyof typeof namespaces, key: number) {
  return `${namespaces[kind]}-0000-4000-8000-${String(key).padStart(12, '0')}`;
}
