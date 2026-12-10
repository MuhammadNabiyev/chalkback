"""Scene inventory. Public demo is simulated; unavailable teacher views stay labelled."""
import json
from pathlib import Path
HERE=Path(__file__).resolve().parent
OUT=HERE.parent/'video-out'
SCENES=json.loads((HERE/'narration.json').read_text(encoding='utf-8'))
LEAD,TAIL=.35,.65
