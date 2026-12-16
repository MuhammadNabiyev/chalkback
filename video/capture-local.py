"""Capture the real local app; never contacts a production host."""
import json,sys,time,re
sys.stdout.reconfigure(encoding='utf-8')
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'video-out'
UI=OUT/'ui'
BASE='http://localhost:3002'
CHROME='C:/Users/AzComp/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe'
STATE=OUT/'teacher-state.json'
NAMES=['Aysel','Murad','Leyla','Elvin','Nigar','Tural']
PUBLIC='https://chalkback.amplify.app/play'

def shot(page,name,full=False):
    page.evaluate('document.fonts.ready')
    audit=page.evaluate('''() => ({
      text: document.body.innerText,
      fields: [...document.querySelectorAll('input:not([type=password]),textarea')].map(e=>e.value),
      labels: [...document.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')),
      joinLinks: [...document.querySelectorAll('.join-address a')].map(e=>({text:e.innerText,href:e.href})),
      qrLabels: [...document.querySelectorAll('.join-qr [aria-label],.join-qr[aria-label]')].map(e=>e.getAttribute('aria-label'))
    })''')
    assert not re.search(r'localhost|test lesson|\bTest ',json.dumps(audit),re.I),f'Forbidden captured text in {name}'
    for link in audit['joinLinks']:
        assert link['href']==PUBLIC,link
    for label in audit['qrLabels']:
        assert re.fullmatch(re.escape('QR code that opens '+PUBLIC+'/')+r'[A-Z]{4}',label),label
    (UI/f'{name}.dom.json').write_text(json.dumps(audit,indent=2,ensure_ascii=False),encoding='utf-8')
    page.screenshot(path=str(UI/f'{name}.png'),animations='disabled',full_page=full,style='nextjs-portal {display:none !important}')
    print('CAPTURE',name,page.url,flush=True)

def describe(page):
    print(page.locator('body').inner_text(),flush=True)
    print('INPUTS',page.locator('input,textarea').evaluate_all('(els)=>els.map(e=>({tag:e.tagName,type:e.type,name:e.name,placeholder:e.placeholder,value:e.value}))'),flush=True)
    print('BUTTONS',page.get_by_role('button').all_text_contents(),flush=True)

def main():
    phase=sys.argv[1] if len(sys.argv)>1 else 'upload'
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=CHROME)
        c=b.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1,locale='en-GB',storage_state=str(STATE),record_video_dir=str(OUT/'recordings'),record_video_size={'width':1920,'height':1080})
        page=c.new_page()
        if phase=='home':
            page.goto(BASE,wait_until='networkidle')
            shot(page,'home',True)
            page.goto(BASE+'/teach',wait_until='networkidle')
            describe(page)
        elif phase=='measure':
            meta=json.loads((OUT/'capture-session.json').read_text(encoding='utf-8'))
            page.goto(BASE+meta['path']+'/summary',wait_until='networkidle')
            print('SUMMARY BOXES',page.locator('h1,h2,h3,table,section').evaluate_all('(els)=>els.map(e=>({tag:e.tagName,text:e.textContent.slice(0,100),x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y+scrollY,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}))'),flush=True)
            page.emulate_media(media='print')
            print('PRINT BOXES',page.locator('h1,h2,h3,table,section').evaluate_all('(els)=>els.map(e=>({tag:e.tagName,text:e.textContent.slice(0,100),x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y+scrollY,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}))'),flush=True)
            page.emulate_media(media='screen')
            page.goto(BASE+'/teach',wait_until='networkidle')
            page.get_by_role('link',name='Edit',exact=True).first.click()
            page.locator('textarea').nth(2).wait_for()
            area=page.locator('textarea').nth(2)
            print('Q3 PARENT',area.evaluate('(e)=>[e.parentElement.tagName,e.parentElement.className,e.parentElement.parentElement.tagName,e.parentElement.parentElement.className]'),flush=True)
            area.scroll_into_view_if_needed()
            shot(page,'review-q3',True)
            print('EDITOR BOXES',page.locator('h2,h3,textarea').evaluate_all('(els)=>els.map(e=>({text:e.textContent.slice(0,100),x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y+scrollY,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}))'),flush=True)
        elif phase=='upload':
            page.goto(BASE+'/teach/new',wait_until='networkidle')
            page.locator('input[type=file]').set_input_files(str(OUT/'worksheet-photo-1600.jpg'))
            shot(page,'upload',True)
            describe(page)
        elif phase=='extract':
            page.goto(BASE+'/teach/new',wait_until='networkidle')
            page.locator('input[type=file]').set_input_files(str(OUT/'worksheet-photo-1600.jpg'))
            shot(page,'upload',True)
            page.get_by_role('button',name='Extract questions',exact=True).click()
            page.get_by_role('progressbar').scroll_into_view_if_needed()
            shot(page,'extraction-loading',True)
            page.get_by_text('Sample extraction',exact=True).wait_for(timeout=90000)
            shot(page,'extraction-result')
            page.get_by_label('Quiz title',exact=True).fill('Fractions and decimals, Grade 6')
            page.locator('textarea').first.fill('Which fraction is equivalent to 0.75?')
            page.locator('textarea').first.focus()
            shot(page,'review')
            page.get_by_role('button',name='Save and start session',exact=True).scroll_into_view_if_needed()
            shot(page,'review-save')
            page.get_by_role('button',name='Save and start session',exact=True).click()
            page.wait_for_url('**/teach/live/*',timeout=60000)
            page.get_by_role('button',name='End session',exact=True).wait_for()
            page.wait_for_timeout(1500)
            shot(page,'board-empty')
            (OUT/'capture-session.json').write_text(json.dumps({'path':page.url.replace(BASE,''),'body':page.locator('body').inner_text()},indent=2),encoding='utf-8')
            describe(page)
        elif phase=='student-probe':
            meta=json.loads((OUT/'capture-session.json').read_text(encoding='utf-8'))
            code=re.search(r'Join on your phone\n([A-Z]{4})',meta['body'])[1]
            phone=b.new_page(viewport={'width':390,'height':844},device_scale_factor=1,locale='en-GB')
            phone.goto(BASE+'/play',wait_until='networkidle')
            phone.locator('input').nth(0).fill(code)
            phone.locator('input').nth(1).fill(NAMES[0])
            shot(phone,'student-join')
            phone.get_by_role('button',name='Join',exact=True).click()
            phone.get_by_text('Which fraction is equivalent to 0.75?',exact=True).wait_for()
            describe(phone)
            shot(phone,'student-question')
            (OUT/'student-aysel-state.json').write_text(json.dumps(phone.context.storage_state()),encoding='utf-8')
            print('CODE',code)
        elif phase=='students':
            meta=json.loads((OUT/'capture-session.json').read_text(encoding='utf-8'))
            code=re.search(r'Join on your phone\n([A-Z]{4})',meta['body'])[1]
            page.goto(BASE+meta['path'],wait_until='networkidle')
            names=NAMES
            for i,name in enumerate(names):
                opts={'storage_state':str(OUT/'student-aysel-state.json')} if i==0 else {}
                sc=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,locale='en-GB',**opts)
                phone=sc.new_page()
                phone.goto(BASE+'/play',wait_until='networkidle')
                if i:
                    phone.locator('input').nth(0).fill(code)
                    phone.locator('input').nth(1).fill(name)
                    phone.get_by_role('button',name='Join',exact=True).click()
                phone.get_by_text('Which fraction is equivalent to 0.75?',exact=True).wait_for()
                if i==0: shot(phone,'student-question')
                with phone.expect_response(lambda r:'/api/play/answer' in r.url and r.request.method=='POST') as response:
                    phone.get_by_role('button').nth(1 if i<2 else 0).click()
                assert response.value.status==200
                phone.get_by_text('What is 2/5 + 1/5?',exact=True).wait_for()
                phone.wait_for_function("document.getElementById('st').textContent === ''")
                if i==0:
                    shot(phone,'student-answer')
                    describe(phone)
                sc.storage_state(path=str(OUT/f'student-{name.lower()}-state.json'))
                sc.close()
                print('ANSWERED Q1',name,flush=True)
            page.bring_to_front()
            page.get_by_text('6/6 answered',exact=True).wait_for(timeout=30000)
            shot(page,'board-results',True)
            describe(page)
        elif phase=='finish-students':
            meta=json.loads((OUT/'capture-session.json').read_text(encoding='utf-8'))
            page.goto(BASE+meta['path'],wait_until='networkidle')
            for i,name in enumerate(NAMES):
                sc=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,locale='en-GB',storage_state=str(OUT/f'student-{name.lower()}-state.json'))
                phone=sc.new_page()
                phone.goto(BASE+'/play',wait_until='networkidle')
                phone.get_by_text('What is 2/5 + 1/5?',exact=True).wait_for()
                phone.wait_for_function("document.getElementById('st').textContent === ''")
                answers=[1 if i<3 else 0,'0.5' if i<5 else '0.2',0,1 if i<4 else 0,'25' if i<3 else '10',1 if i<4 else 0,'2/3' if i<5 else '3/2']
                for qi,a in enumerate(answers,2):
                    phone.get_by_text(f'Question {qi} of 8',exact=True).wait_for()
                    with phone.expect_response(lambda r:'/api/play/answer' in r.url and r.request.method=='POST') as response:
                        if isinstance(a,int): phone.locator('button.ch').nth(a).click()
                        else:
                            phone.get_by_label('Your answer',exact=True).fill(a)
                            phone.get_by_role('button',name='Send answer',exact=True).click()
                    assert response.value.status==200
                    phone.wait_for_function("document.getElementById('st').textContent === ''")
                    if i==0 and qi==2: shot(phone,'student-short')
                phone.get_by_text('All answered, '+name+'.',exact=True).wait_for()
                if i==0: shot(phone,'student-done')
                sc.storage_state(path=str(OUT/f'student-{name.lower()}-state.json'))
                sc.close()
                print('FINISHED',name,flush=True)
            page.bring_to_front()
            page.wait_for_function("document.body.innerText.includes('6 finished')",timeout=30000)
            shot(page,'board-results',True)
            describe(page)
        elif phase=='end':
            meta=json.loads((OUT/'capture-session.json').read_text(encoding='utf-8'))
            page.goto(BASE+meta['path'],wait_until='networkidle')
            page.get_by_role('button',name='End session',exact=True).click()
            shot(page,'end-confirm')
            page.get_by_role('alertdialog').get_by_role('button',name='End session',exact=True).click()
            page.wait_for_url('**/summary')
            page.get_by_role('button',name=re.compile('Print')).wait_for()
            shot(page,'summary',True)
            page.emulate_media(media='print')
            shot(page,'summary-print',True)
            page.pdf(path=str(UI/'summary.pdf'),format='A4',print_background=True)
            describe(page)
        else:
            meta=json.loads((OUT/'capture-session.json').read_text())
            page.goto(BASE+meta['path'],wait_until='networkidle')
            describe(page)
        c.close()
        print('RECORDING',page.video.path(),flush=True)
        b.close()

if __name__=='__main__': main()
