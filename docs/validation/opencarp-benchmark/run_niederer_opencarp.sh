#!/usr/bin/env bash
# Turnkey external openCARP runner for the Niederer et al. (2011) cuboid slab benchmark.
# Requires Docker with network access to pull opencarp/opencarp:latest.
#
# Usage (from repository root):
#   bash docs/validation/opencarp-benchmark/run_niederer_opencarp.sh
#
# Optional overrides:
#   OPENCARP_IMAGE=opencarp/opencarp:v16.0 DX_LIST="500 200 100" bash docs/validation/opencarp-benchmark/run_niederer_opencarp.sh

set -euo pipefail

OPENCARP_IMAGE="${OPENCARP_IMAGE:-opencarp/opencarp:latest}"
# Resolution in micrometers (openCARP mesh unit): 500 um = 0.5 mm, 200 um = 0.2 mm, 100 um = 0.1 mm
DX_LIST="${DX_LIST:-500 200 100}"
BENCH_DIR="docs/validation/opencarp-benchmark"
OUT_ROOT="${BENCH_DIR}/runs"

if ! command -v docker >/dev/null 2>&1; then
  echo "Error: docker is not installed or not in PATH." >&2
  echo "Install Docker Desktop (macOS/Windows) or Docker Engine (Linux), then re-run." >&2
  exit 1
fi

mkdir -p "${OUT_ROOT}"

echo "Pulling openCARP container: ${OPENCARP_IMAGE}"
docker pull "${OPENCARP_IMAGE}"

VERSION_FILE="${OUT_ROOT}/opencarp_version.txt"
docker run --rm "${OPENCARP_IMAGE}" openCARP --version > "${VERSION_FILE}" 2>&1 || true
echo "Recorded openCARP version in ${VERSION_FILE}:"
cat "${VERSION_FILE}"

for DX_UM in ${DX_LIST}; do
  MESH_BASE="${OUT_ROOT}/slab_dx${DX_UM}um"
  SIM_ID="${OUT_ROOT}/sim_dx${DX_UM}um"
  echo "--- Generating 20x7x3 mm slab at dx=${DX_UM} um ---"
  docker run --rm -v "$(pwd)":/work -w /work "${OPENCARP_IMAGE}" \
    mesher -size[0] 20000 -size[1] 7000 -size[2] 3000 -resolution "${DX_UM}" \
    -mesh "${MESH_BASE}" -center[0] 10000 -center[1] 3500 -center[2] 1500 \
    -fibers.rotEndo 0 -fibers.rotEpi 0

  echo "--- Running openCARP monodomain Mitchell-Schaeffer simulation (dx=${DX_UM} um) ---"
  docker run --rm -v "$(pwd)":/work -w /work "${OPENCARP_IMAGE}" \
    openCARP +F "${BENCH_DIR}/niederer_2011.par" \
    -meshname "${MESH_BASE}" \
    -simID "${SIM_ID}"

  echo "Completed simulation outputs in ${SIM_ID}/"
done

cat <<'EOF'

Next steps to close Stage 5a:
1. Extract activation times (ms) from init_acts_LAT_50-thresh.dat at:
     P1=(0,0,0), P2=(0,7,0), P3=(20,0,0), P4=(20,7,0),
     P5=(0,0,3), P6=(0,7,3), P7=(20,0,3), P8=(20,7,3), C=(10,3.5,1.5) mm.
2. Save real reference + BD-CMR candidate values to:
     docs/validation/opencarp-benchmark/opencarp_lat_p1_p8.json
3. Generate the audited comparison report:
     npm run validate:ep-opencarp -- docs/validation/opencarp-benchmark/opencarp_lat_p1_p8.json
EOF
