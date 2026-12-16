"""1080p/30 direct-cut film. Each scene is an independent audio/video segment.

python video/build-video.py [scene-id ...]
Selected scenes are rebuilt and the final film is re-concatenated without
re-encoding other scenes. Extraction can be swapped on its own.
"""
import json,math,subprocess,sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import imageio_ffmpeg
from scenes import OUT,SCENES,SHOTS,LEAD,TAIL
FF=imageio_ffmpeg.get_ffmpeg_exe()
FPS=30

def run(args):
    subprocess.run([FF,'-hide_banner','-loglevel','error','-y',*args],check=True)

def stamp(t):
    ms=round(t*1000)
    return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'

def main():
    durations=json.loads((OUT/'narration/durations.json').read_text())
    clips=OUT/'scenes'
    frames=OUT/'frames'
    shotsdir=OUT/'shots'
    for d in [clips,frames,shotsdir]: d.mkdir(exist_ok=True)
    timeline=[]
    total=0
    for scene in SCENES:
        length=math.ceil((LEAD+durations[scene['id']]+TAIL)*FPS)/FPS
        timeline.append(dict(id=scene['id'],start=total,length=length))
        total+=length
    assert 135<=total<=165,f'Runtime outside requested range: {total}'
    selected=set(sys.argv[1:])

    def encode(e):
        sid=e['id']
        if selected and sid not in selected: return
        lengths=[]
        remaining=round(e['length']*FPS)
        for i,(shot,fraction) in enumerate(SHOTS[sid]):
            n=round(e['length']*FPS*fraction) if i<len(SHOTS[sid])-1 else remaining
            remaining-=n
            seconds=n/FPS
            lengths.append(seconds)
            # A restrained 1.2% camera push. Composite phone views and source
            # frames stay still so their complete text remains in view.
            motion=sid not in ('join','answer','architecture','close','intro')
            if motion:
                vf=f"scale=3840:2160,zoompan=z='1+0.012*on/{max(1,n-1)}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={n}:s=1920x1080:fps=30,setsar=1"
                inputs=['-i',str(OUT/f'layers/{shot}.png')]
            else:
                vf='setsar=1'
                inputs=['-loop','1','-framerate','30','-i',str(OUT/f'layers/{shot}.png')]
            run([*inputs,'-vf',vf,'-t',str(seconds),'-an','-c:v','libx264','-preset','fast','-threads','2','-crf','18','-pix_fmt','yuv420p','-r','30',str(shotsdir/f'{sid}-{i}.mp4')])
            run(['-ss',str(seconds/2),'-i',str(shotsdir/f'{sid}-{i}.mp4'),'-frames:v','1',str(shotsdir/f'{sid}-{i}.png')])
        listing=shotsdir/f'{sid}.txt'
        listing.write_text(''.join(f"file '{(shotsdir/f'{sid}-{i}.mp4').as_posix()}'\n" for i in range(len(lengths))))
        run(['-f','concat','-safe','0','-i',str(listing),'-i',str(OUT/f'narration/{sid}.mp3'),'-filter_complex',f'[1:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=350|350,loudnorm=I=-16:TP=-1.5:LRA=9,apad,atrim=0:{e["length"]}[a]','-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000','-t',str(e['length']),'-movflags','+faststart',str(clips/f'{sid}.mp4')])
        run(['-ss',str(min(3,e['length']/2)),'-i',str(clips/f'{sid}.mp4'),'-frames:v','1',str(frames/f'{sid}.png')])
        print(sid,round(e['length'],2),'seconds',flush=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(encode,timeline))
    listing=clips/'list.txt'
    listing.write_text(''.join(f"file '{(clips/(e['id']+'.mp4')).as_posix()}'\n" for e in timeline))
    final=OUT/'chalkback-demo.mp4'
    run(['-f','concat','-safe','0','-i',str(listing),'-map','0:v','-map','0:a','-c','copy','-movflags','+faststart',str(final)])
    subtitles=[]
    for e in timeline:
        words=json.loads((OUT/f"narration/{e['id']}.words.json").read_text())
        for n in range(0,len(words),9):
            group=words[n:n+9]
            a=e['start']+LEAD+group[0]['start']
            z=e['start']+LEAD+group[-1]['end']
            subtitles.append(f"{len(subtitles)+1}\n{stamp(a)} --> {stamp(z)}\n"+' '.join(w['text'] for w in group)+'\n')
    (OUT/'chalkback-demo.srt').write_text('\n'.join(subtitles),encoding='utf-8')
    (OUT/'timeline.json').write_text(json.dumps(dict(total=total,scenes=timeline),indent=2))
    extraction=next(e for e in timeline if e['id']=='extraction')
    words=json.loads((OUT/'narration/extraction.words.json').read_text())
    final_durations=json.loads((OUT/'narration-final/durations.json').read_text())
    today=next(s['say'] for s in SCENES if s['id']=='extraction')
    final_script=json.loads((Path(__file__).parent/'narration-final.json').read_text(encoding='utf-8'))
    final_text=next(s['say'] for s in final_script if s['id']=='extraction')
    notes=[
        "Chalkback extraction replacement / today's honest sample narration",
        f"Film segment start: {stamp(extraction['start'])} ({extraction['start']:.6f} s)",
        f"Film segment end (exclusive): {stamp(extraction['start']+extraction['length'])} ({extraction['start']+extraction['length']:.6f} s)",
        f"Film segment duration: {extraction['length']:.6f} s at {FPS} fps",
        f"Video frame range (zero-based, end exclusive): {round(extraction['start']*FPS)}..{round((extraction['start']+extraction['length'])*FPS)}",
        f"Today's spoken words start: {stamp(extraction['start']+LEAD+words[0]['start'])}",
        f"Today's spoken words end: {stamp(extraction['start']+LEAD+words[-1]['end'])}",
        f"Today audio file: video-out/narration/extraction.mp3 ({durations['extraction']:.3f} s)",
        f"Bedrock audio file: video-out/narration-final/extraction.mp3 ({final_durations['extraction']:.3f} s)",
        f"Audio placement: {LEAD:.3f} s lead; minimum {TAIL:.3f} s tail; rebuild recalculates the duration.",
        'Replace extraction scene visuals and narration together when the Bedrock capture is ready.',
        'Current MP4 uses narration.json / narration.txt only. Bedrock wording is retained for the later swap.',
        'Rebuild the extraction clip and concatenate with matching parameters; regenerate timeline and subtitles if its duration changes.',
        '', 'Today: '+today, '', 'Future Bedrock: '+final_text,
    ]
    (OUT/'chalkback-demo-final-audio-check.txt').write_text('\n'.join(notes)+'\n',encoding='utf-8')
    info=subprocess.run([FF,'-hide_banner','-i',str(final)],capture_output=True,text=True).stderr
    (OUT/'verification.txt').write_text(info,encoding='utf-8')
    print(final,round(total,3),'seconds',flush=True)

if __name__=='__main__': main()
