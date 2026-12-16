"""Entry point for real, local-only Playwright captures. See README-capture.md."""
import runpy
from pathlib import Path
runpy.run_path(str(Path(__file__).with_name('capture-local.py')),run_name='__main__')
