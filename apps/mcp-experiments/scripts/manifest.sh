#!/bin/bash
set -eo pipefail
for mode in concise moderate detailed; do
  DESCRIPTION_TYPE=$mode node --import tsx scripts/manifest.mjs
done | jq -se '
  if length == 3 and (map(.schemas)|unique|length)==1 and (map(.descriptions)|unique|length)==3
  then {concise:.[0],moderate:.[1],detailed:.[2]}
  else error("Invalid treatment separation") end'
