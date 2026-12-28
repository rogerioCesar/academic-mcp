#!/bin/bash
set -eo pipefail
for mode in concise moderate detailed coordinated; do
  DESCRIPTION_TYPE=$mode node --import tsx scripts/manifest.mjs
done | jq -se '
  if length == 4 and (map(.schemas)|unique|length)==1 and (map(.descriptions)|unique|length)==4
  then {concise:.[0],moderate:.[1],detailed:.[2],coordinated:.[3]}
  else error("Invalid treatment separation") end'
