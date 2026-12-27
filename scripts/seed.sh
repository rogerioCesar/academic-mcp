#!/bin/bash
set -euo pipefail

# The same guarded path used before each scenario. Never use application DATABASE_URL.
cd "$(dirname "$0")/../apps/mcp-experiments"
exec npm run benchmark -- --reset-only
