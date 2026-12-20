#!/bin/bash
set -e
cd "$(dirname "$0")/.."
set -a
source services/gpu.env
exec node --experimental-strip-types services/host.mjs
