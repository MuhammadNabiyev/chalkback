"""Real public browser captures. Never signs in, submits a join, or calls extraction.

Teacher captures can be supplied in video-out/ui/{upload,review}.png once the
README local Docker stack is available. No mocked production responses.
"""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'video-out'
CHROME='C:/Users/AzComp/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe'

def main():
    ui=OUT/'ui'; ui.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=CHROME)
        page=b.new_page(viewport={'width':1920,'height':1080},device_scale_factor=1)
        page.goto('https://chalkback.amplify.app',wait_until='networkidle')
        page.screenshot(path=str(ui/'landing.png'))
        page.goto('https://chalkback.amplify.app/demo',wait_until='networkidle')
        # Real control advances the demo simulation, without writing a participant.
        for _ in range(5): page.get_by_role('button',name='Skip ahead 30 s').click()
        page.wait_for_timeout(500)
        page.screenshot(path=str(ui/'board.png'))
        boxes={}
        for key,loc in [('reteach',page.get_by_text('Reteach first:',exact=False).first),('results',page.get_by_role('table'))]:
            boxes[key]=loc.bounding_box()
        (ui/'boxes.json').write_text(json.dumps(boxes,indent=2))
        phone=b.new_page(viewport={'width':390,'height':844},device_scale_factor=1)
        phone.goto('https://chalkback.amplify.app/play/DEMO',wait_until='networkidle')
        phone.screenshot(path=str(ui/'phone.png'))
        page.get_by_role('button',name='End session',exact=True).click()
        page.get_by_role('alertdialog').get_by_role('button',name='End session',exact=True).click()
        page.wait_for_timeout(500)
        page.screenshot(path=str(ui/'summary.png'))
        page.emulate_media(media='print')
        page.pdf(path=str(ui/'summary.pdf'),format='A4',print_background=True)
        b.close()
    print('Captured production landing, demo board, 390px join form and demo summary. No records created.')

if __name__=='__main__': main()
