"""Run the browser checks on the image preparation branch."""
from pathlib import Path
import os, subprocess, tempfile
os.chdir(Path(__file__).resolve().parents[1])
with tempfile.TemporaryDirectory() as deps:
    subprocess.run(["npm", "install", "--prefix", deps, "--no-audit", "--no-fund", "--ignore-scripts", "playwright-core@1.56.1"], check=True)
    subprocess.run(["node", "scripts/check-images.cjs"], env={**os.environ, "NODE_PATH": str(Path(deps)/"node_modules")}, check=True)
