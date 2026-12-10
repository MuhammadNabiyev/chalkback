"""1080p film, adapted from Rules Scout's scene/ffmpeg/audio mixing pipeline.
Uses edge-tts word timings, scene leads/tails and loudness normalization.
Cuts only, no music. Exports actual encoded frames and word-timed subtitles.
"""
import json,math,subprocess
from concurrent.futures import ThreadPoolExecutor
import imageio_ffmpeg
from scenes import OUT,SCENES,LEAD,TAIL
FF=imageio_ffmpeg.get_ffmpeg_exe()
FPS=30
def run(args): subprocess.run([FF,'-hide_banner','-loglevel','error','-y',*args],check=True)
def stamp(t):
    ms=round(t*1000);return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'
def main():
    dur=json.loads((OUT/'narration/durations.json').read_text())
    clips=OUT/'scenes';clips.mkdir(exist_ok=True)
    frames=OUT/'frames';frames.mkdir(exist_ok=True)
    tl=[];total=0
    for s in SCENES:
        length=math.ceil((LEAD+dur[s['id']]+TAIL)*FPS)/FPS
        tl.append(dict(id=s['id'],start=total,length=length));total+=length
    assert total<180, f'Video exceeds rules: {total}'
    def encode(e):
        sid=e['id']
        run(['-loop','1','-framerate',str(FPS),'-i',str(OUT/f'layers/{sid}.png'),
             '-t',str(e['length']),'-c:v','libx264','-preset','fast','-threads','2',
             '-crf','18','-pix_fmt','yuv420p','-r',str(FPS),str(clips/f'{sid}.mp4')])
        run(['-ss','3','-i',str(clips/f'{sid}.mp4'),'-frames:v','1',str(frames/f'{sid}.png')])
        print(sid,round(e['length'],2),'seconds',flush=True)
    with ThreadPoolExecutor(max_workers=3) as pool: list(pool.map(encode,tl))
    listing=clips/'list.txt'
    listing.write_text(''.join(f"file '{(clips/(e['id']+'.mp4')).as_posix()}'\n" for e in tl))
    inputs=[];chains=[]
    for i,e in enumerate(tl):
        inputs+=['-i',str(OUT/f"narration/{e['id']}.mp3")]
        ms=round((e['start']+LEAD)*1000)
        chains.append(f'[{i+1}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay={ms}|{ms}[a{i}]')
    mix=''.join(f'[a{i}]' for i in range(len(tl)))+f'amix=inputs={len(tl)}:normalize=0:dropout_transition=0,loudnorm=I=-16:TP=-1.5:LRA=9,apad,atrim=0:{total:.3f}[a]'
    final=OUT/'chalkback-demo.mp4'
    run(['-f','concat','-safe','0','-i',str(listing),*inputs,'-filter_complex',';'.join(chains+[mix]),
         '-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000','-movflags','+faststart',str(final)])
    subtitles=[]
    for e in tl:
        words=json.loads((OUT/f"narration/{e['id']}.words.json").read_text())
        for n in range(0,len(words),9):
            group=words[n:n+9]
            a=e['start']+LEAD+group[0]['start'];z=e['start']+LEAD+group[-1]['end']
            subtitles.append(f"{len(subtitles)+1}\n{stamp(a)} --> {stamp(z)}\n"+' '.join(w['text'] for w in group)+'\n')
    (OUT/'chalkback-demo.srt').write_text('\n'.join(subtitles),encoding='utf-8')
    (OUT/'timeline.json').write_text(json.dumps(dict(total=total,scenes=tl),indent=2))
    info=subprocess.run([FF,'-hide_banner','-i',str(final)],capture_output=True,text=True).stderr
    (OUT/'verification.txt').write_text(info,encoding='utf-8')
    print(final,round(total,3),'seconds',flush=True)
if __name__=='__main__': main()
