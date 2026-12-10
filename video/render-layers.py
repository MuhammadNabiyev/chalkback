"""Chromium typographic layers, adapted from the Rules Scout video pipeline.

Uses the final Chalkback tokens and font directly. All app imagery is a real
browser capture. Unavailable captures are explicitly identified, never mocked.
"""
import base64,html,json,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'video-out'
CHROME='C:/Users/AzComp/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe'
DESIGN=ROOT.parent/'design'
def esc(s): return html.escape(s)
def image(path):
    return 'data:image/png;base64,'+base64.b64encode(Path(path).read_bytes()).decode()
def source(path,start,end):
    return '\n'.join(Path(path).read_text(encoding='utf-8').splitlines()[start-1:end])

def main():
    layers=OUT/'layers'; layers.mkdir(exist_ok=True)
    fonts=OUT/'fonts'; fonts.mkdir(exist_ok=True)
    shutil.copyfile(DESIGN/'assets/fonts/barlow-condensed-700-latin.woff2',fonts/'barlow-condensed-700-latin.woff2')
    css=(DESIGN/'tokens.css').read_text()+"""
    @font-face{font-family:'Barlow Condensed';src:url('../fonts/barlow-condensed-700-latin.woff2');font-weight:700}
    *{box-sizing:border-box} body{margin:0;width:1920px;height:1080px;background:var(--color-ink);color:white;font:28px Arial;overflow:hidden}
    header{position:absolute;top:45px;left:80px;right:80px;display:flex;justify-content:space-between;color:var(--color-projector-muted);font-size:25px;border-bottom:1px solid var(--color-projector-border);padding-bottom:22px}
    h1,h2{font-family:var(--font-display);font-weight:700;letter-spacing:-.025em;margin:0;line-height:1.04}
    h1{font-size:112px} h2{font-size:68px} .lime{color:var(--color-accent)}
    main{position:absolute;top:175px;left:100px;right:100px;bottom:160px} p{line-height:1.5;margin:30px 0;font-size:36px;max-width:1450px}
    footer{position:absolute;left:80px;right:80px;bottom:38px;border-top:1px solid var(--color-projector-border);padding-top:24px;font-size:29px;color:var(--color-projector-muted)}
    pre{white-space:pre-wrap;font:27px/1.5 Consolas,monospace;color:var(--color-projector-muted);margin:25px 0}
    .terminal{border:1px solid var(--color-projector-border);padding:28px;background:var(--color-ink);border-radius:4px}
    .note{font-size:26px;color:var(--color-accent)} .browser{position:absolute;left:70px;top:125px;width:1780px;border:1px solid var(--color-projector-border)}
    .address{height:44px;background:var(--color-canvas);color:var(--color-ink);font:22px Arial;padding:9px 20px}
    .browser img{display:block;width:1780px;height:801px;object-fit:cover;object-position:top}
    .row{display:flex;gap:42px}.cell{flex:1}.metric{font-family:var(--font-display);font-size:126px;color:var(--color-accent)}
    .rule{border-top:1px solid var(--color-projector-border);padding-top:24px;margin-top:30px}
    """
    skill=Path('C:/Users/AzComp/.claude/skills/aws-amplify')
    skill_header=source(skill/'SKILL.md',1,7)
    metadata=(skill/'.aws-skill-metadata').read_text().strip()
    extraction=source(ROOT/'src/app/teach/new/page.tsx',425,430)
    bedrock=source(ROOT/'src/lib/server/bedrock.ts',39,49)
    config=(ROOT/'amplify.jsonc').read_text()
    contents={
      'problem': '<h1>Thirty sheets.<br>One evening of marking.</h1><p>A regional school in Azerbaijan.<br>The worksheet is familiar. The feedback arrives too late.</p><div class="rule lime">Chalkback · Education · #social-good</div>',
      'extraction':f'<div class="row"><img src="{image(OUT/"worksheet-flat.png")}" style="width:470px;height:660px;object-fit:contain;background:white"><div class="cell"><h2>The extraction step</h2><p class="lime">Sample extraction</p><p>Bedrock account access is blocked.<br>The app uses labelled sample questions.</p><p class="note">Sample worksheet rendered from the app fixture.<br>Upload capture pending local Docker access.</p></div></div>',
      'review':f'<h2>The teacher reviews the answer key</h2><p>Questions and proposed answers stay editable.</p><div class="terminal"><div class="lime">src/app/teach/new/page.tsx · actual fallback label</div><pre>{esc(extraction)}</pre></div><div class="note">Source walkthrough · review screen capture pending local Docker access</div>',
      'architecture':'<h1>AWS Amplify Gen 3</h1><div class="row rule"><div class="cell"><h2>Managed Postgres</h2><p>Row-level security<br>Teacher-owned lessons</p></div><div class="cell"><h2>Amplify sign-in</h2><p>Teachers sign in<br>Students need no accounts</p></div></div><div class="terminal"><pre class="lime">$ aws amplifygen3 deploy</pre><div>One command for hosting and backend · documented command, not a deploy log</div></div>',
      'bedrock':f'<h2>Bedrock stays on the server</h2><div class="terminal"><div class="lime">src/lib/server/bedrock.ts · real implementation</div><pre>{esc(bedrock)}</pre></div><p class="note">Nova Lite integration configured · account access blocked · no live extraction shown</p>',
      'skill':f'<h2>AWS Agent Toolkit · installed evidence</h2><div class="terminal"><div class="lime">~/.claude/skills/aws-amplify/SKILL.md</div><pre>{esc(skill_header)}</pre><div class="lime">~/.claude/skills/aws-amplify/.aws-skill-metadata</div><pre>{esc(metadata)}</pre></div><p>README documents how the skill guided the build.</p>',
      'cost':'<h1>Classroom-scale cost</h1><div class="row rule"><div class="cell"><div class="metric">$0</div><h2>Within Basic plan limits</h2><p>Hosting, sign-in, managed Postgres.<br>Idle backend pauses after 7 days.</p></div><div class="cell"><div class="metric">~$0.50</div><h2>Per 1,000 worksheets</h2><p>Nova Lite estimate, once enabled.<br>Not a measured bill.</p></div></div><div class="note">Source: repository README · Running cost · estimates, subject to AWS limits and pricing</div>',
      'close':'<h1>Know what to teach again.<br><span class="lime">During the lesson.</span></h1><p class="lime" style="font-size:54px">chalkback.amplify.app</p><p style="font-size:36px">github.com/MuhammadNabiyev/chalkback</p><div class="rule">AWS Amplify Your Ideas · #social-good</div>'
    }
    captions={e['id']:e['scene'] for e in json.loads((ROOT/'video/narration.json').read_text(encoding='utf-8'))}
    with sync_playwright() as p:
      b=p.chromium.launch(executable_path=CHROME)
      page=b.new_page(viewport={'width':1920,'height':1080})
      for sid in captions:
        if sid in ('join','results','summary'):
          ui='summary' if sid=='summary' else 'board'
          addr='https://chalkback.amplify.app/demo'
          if sid=='join':
            body=f'<div style="position:absolute;left:60px;top:130px;width:1370px"><div class="address">{addr}</div><img src="{image(OUT/"ui/board.png")}" style="width:1370px;height:771px"></div><div style="position:absolute;right:50px;top:130px;width:390px"><div class="address">/play/DEMO · 390 px</div><img src="{image(OUT/"ui/phone.png")}" style="width:390px;height:760px;object-fit:cover;object-position:top"></div>'
          else:
            body=f'<div class="browser"><div class="address">{addr} · '+('printable demo summary' if sid=='summary' else 'public demo · simulated class')+f'</div><img style="object-fit:contain" src="{image(OUT/f"ui/{ui}.png")}"></div>'
          if sid=='results':
            boxes=json.loads((OUT/'ui/boxes.json').read_text())
            r=boxes['reteach']; scale=801/1080
            body+=f'<div style="position:absolute;left:{70+(1780-1920*scale)/2+r["x"]*scale-7}px;top:{169+r["y"]*scale-7}px;width:{r["width"]*scale+14}px;height:{r["height"]*scale+14}px;border:3px solid white;border-radius:4px"></div>'
        else: body='<main>'+contents[sid]+'</main>'
        foot=captions[sid]
        doc=f'<!doctype html><meta charset="utf-8"><style>{css}</style><header><span>chalkback.</span><span>AWS Amplify Your Ideas · #social-good</span></header>{body}<footer>{esc(foot)}</footer>'
        path=layers/f'{sid}.html';path.write_text(doc,encoding='utf-8')
        page.goto(path.as_uri());page.evaluate('document.fonts.ready');page.screenshot(path=str(layers/f'{sid}.png'))
      b.close()
    print('Rendered 11 scenes with Chalkback design tokens.')
if __name__=='__main__': main()
