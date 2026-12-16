"""Frame real 1920px app captures at readable size; no UI reconstruction."""
import html,json,re
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'video-out'
LAYERS=OUT/'layers'
UI=OUT/'ui'
CHROME='C:/Users/AzComp/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe'

def crop(name,source,box,size=(1920,1080)):
    im=Image.open(UI/f'{source}.png').convert('RGB')
    x,y,w,h=box
    assert x>=0 and y>=0 and x+w<=im.width and y+h<=im.height,(source,box,im.size)
    audit=(UI/f'{source}.dom.json').read_text(encoding='utf-8')
    assert not re.search(r'localhost|test lesson|\bTest ',audit,re.I),source
    (LAYERS/f'{name}.dom.json').write_text(audit,encoding='utf-8')
    im.crop((x,y,x+w,y+h)).resize(size,Image.Resampling.LANCZOS).save(LAYERS/f'{name}.png')

def main():
    LAYERS.mkdir(exist_ok=True)
    crop('intro','home',(320,110,1280,720))
    crop('upload-top','upload',(340,170,1240,698))
    crop('upload-bottom','upload',(340,500,1240,698))
    crop('extraction-loading','extraction-loading',(380,1010,660,371))
    crop('extraction-result','extraction-result',(340,275,1240,698))
    crop('review','review',(590,45,1000,562))
    crop('review-short','review-save',(340,375,1240,698))
    crop('start-save','review-save',(340,375,1240,698))
    crop('start','board-empty',(285,90,1360,765))
    crop('results','board-results',(285,90,1360,765))
    crop('results-detail-capture','board-results',(575,185,1060,415),size=(1920,752))
    crop('results-lower','board-results',(285,375,1360,765))
    crop('summary','summary',(450,190,1020,574))
    crop('summary-results','summary',(450,550,1020,574))
    crop('summary-print','summary-print',(450,205,1020,574))
    crop('close','home',(320,590,1280,720))
    css=(ROOT.parent/'design/tokens.css').read_text(encoding='utf-8')+'''
    @font-face{font-family:'Barlow Condensed';src:url('../fonts/barlow-condensed-700-latin.woff2');font-weight:700}
    *{box-sizing:border-box}body{margin:0;width:1920px;height:1080px;overflow:hidden;background:var(--color-ink);color:white;font:28px Arial}
    h1,h2{font-family:'Barlow Condensed';font-weight:700;line-height:1.05;margin:0}h1{font-size:64px}h2{font-size:44px}
    .lime{color:var(--color-accent)} .bar{position:absolute;left:0;right:0;bottom:0;background:var(--color-ink);height:64px;padding:14px 42px;font-size:28px;display:flex;justify-content:space-between}
    .full{width:1920px;height:1080px;object-fit:cover;position:absolute;inset:0}
    .code{position:absolute;left:70px;right:70px;top:122px;bottom:40px;border-top:1px solid var(--color-projector-border);padding-top:22px}
    pre{margin:0;white-space:pre-wrap;font:26px/1.22 Consolas,monospace;color:var(--color-projector-muted)}
    .file{margin:0 0 22px;color:var(--color-accent);font:26px Consolas,monospace}
    '''
    config=(ROOT/'amplify.jsonc').read_text(encoding='utf-8')
    sql=(ROOT/'migrations/20261210093413_chalkback_schema.sql').read_text(encoding='utf-8').splitlines()
    rls='\n'.join(f'{i+1:3}  {sql[i]}' for i in range(29,40))
    rls2='\n'.join(f'{i+1:3}  {sql[i]}' for i in range(63,75))
    documents={
      'intro': '<img class="full" src="intro.png"><div class="bar"><span>chalkback.</span><span class="lime">AWS Amplify Your Ideas</span></div>',
      'close': '<img class="full" src="close.png"><div class="bar" style="height:122px;display:block;padding:20px 44px"><h2 class="lime">chalkback.amplify.app</h2><div style="margin-top:9px;font-size:25px">AWS Amplify Your Ideas</div></div>',
      'architecture-config': '<h1 style="margin:28px 70px">How it is built <span class="lime">/ AWS Amplify Gen 3</span></h1><div class="code"><p class="file">amplify.jsonc · complete project configuration</p><pre>'+html.escape(config)+'</pre></div>',
      'architecture-rls': '<h1 style="margin:28px 70px">Teacher-owned lessons <span class="lime">/ Row level security</span></h1><div class="code"><p class="file">migrations/20261210093413_chalkback_schema.sql · lines 30–40, 64–75</p><pre>'+html.escape(rls)+'</pre><div style="height:28px"></div><pre>'+html.escape(rls2)+'</pre></div>',
      'results-detail': '<h1 style="margin:40px 50px">A specific question to explain again.</h1><img src="results-detail-capture.png" style="position:absolute;left:0;top:175px;width:1920px;height:752px">',
    }
    crop('join-board','board-empty',(285,85,1360,940),size=(1500,1037))
    documents['join']='<img src="join-board.png" style="position:absolute;left:0;top:0;width:1500px;height:1037px"><div style="position:absolute;left:1515px;top:35px;font-size:24px" class="lime">Student view · 390 px</div><img src="../ui/student-join.png" style="position:absolute;left:1515px;top:100px;width:390px;height:844px">'
    phones=['student-question','student-short','student-done']
    titles=['Choose an answer','Write an answer','Look up at the board']
    phonehtml=''
    for i,(src,title) in enumerate(zip(phones,titles)):
        crop('phone-'+str(i),src,(0,0,390,700),size=(550,987))
        phonehtml+=f'<h2 style="position:absolute;left:{75+i*610}px;top:22px;font-size:32px">{title}</h2><img src="phone-{i}.png" style="position:absolute;left:{75+i*610}px;top:78px;width:550px;height:987px">'
    documents['answer']=phonehtml
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=CHROME)
        page=b.new_page(viewport={'width':1920,'height':1080},device_scale_factor=1)
        for name,body in documents.items():
            if name in ('intro','close'):
                (LAYERS/f'{name}-capture.png').write_bytes((LAYERS/f'{name}.png').read_bytes())
                body=body.replace(f'src="{name}.png"',f'src="{name}-capture.png"')
            path=LAYERS/f'{name}.html'
            path.write_text('<!doctype html><meta charset="utf-8"><style>'+css+'</style>'+body,encoding='utf-8')
            page.goto(path.as_uri())
            page.evaluate('document.fonts.ready')
            text=page.locator('body').inner_text()
            assert not re.search(r'localhost|test lesson|\bTest ',text,re.I),name
            (LAYERS/f'{name}.dom.json').write_text(json.dumps({'text':text},indent=2),encoding='utf-8')
            page.screenshot(path=str(LAYERS/f'{name}.png'))
        b.close()
    print('Prepared real UI crops, mobile composites, and two source frames.')

if __name__=='__main__': main()
