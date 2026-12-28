"""Run the format-aware responsive asset build on the image preparation branch."""
from pathlib import Path
import os, subprocess, tempfile
os.chdir(Path(__file__).resolve().parents[1])
with tempfile.TemporaryDirectory() as deps:
    subprocess.run(["npm", "install", "--prefix", deps, "--no-audit", "--no-fund", "--ignore-scripts", "sharp@0.34.5", "heic-decode@2.1.0"], check=True)
    subprocess.run(["node", "scripts/responsive.cjs"], env={**os.environ, "NODE_PATH": str(Path(deps)/"node_modules")}, check=True)
