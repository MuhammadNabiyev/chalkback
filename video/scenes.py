"""Independent scenes: direct cuts, gentle camera moves, separate voice slices."""
import json
from pathlib import Path
HERE=Path(__file__).resolve().parent
OUT=HERE.parent/'video-out'
SCENES=json.loads((HERE/'narration.json').read_text(encoding='utf-8'))
LEAD,TAIL=.35,.65
SHOTS={
 'intro':[('intro',1)],
 'upload':[('upload-top',.43),('upload-bottom',.57)],
 'extraction':[('extraction-loading',.32),('extraction-result',.68)],
 'review':[('review',.68),('review-short',.32)],
 'start':[('start-save',.23),('start',.77)],
 'join':[('join',1)],
 'answer':[('answer',1)],
 'results':[('results',.42),('results-detail',.38),('results-lower',.2)],
 'summary':[('summary',.33),('summary-results',.33),('summary-print',.34)],
 'architecture':[('architecture-config',.47),('architecture-rls',.53)],
 'close':[('close',1)],
}
