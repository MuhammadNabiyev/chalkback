/**
 * The student page, as one self-contained HTML document: no framework, no
 * webfonts, no images, no build step. It is served by a route handler so the
 * browser downloads about 6 KB (about 2.5 KB gzipped) and nothing else, which
 * is what a 3G connection and an old Android Chrome need. The script is plain
 * ES5 (var, XMLHttpRequest, no arrow functions) for the same reason.
 *
 * Answers are written to localStorage first and sent in order from a small
 * queue that retries, so a dropped connection never loses an answer.
 */
export const STUDENT_PAGE_VERSION = "1";

const CSS = `
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:#f0f3f4;color:#14161a;font:18px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",Arial,sans-serif}
header{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;font-weight:800;font-size:17px;letter-spacing:-.01em}
header b{background:linear-gradient(transparent 58%,#e3ee45 58%);padding:0 2px}
#st{font-size:13px;font-weight:600;color:#4b505a}
#st.off{color:#a8200f}
main{max-width:30rem;margin:0 auto;padding:6px 18px 40px}
h1{font-size:26px;line-height:1.2;margin:18px 0 20px;font-weight:800;letter-spacing:-.015em;overflow-wrap:anywhere}
p{margin:0 0 14px}
.sub{color:#4b505a}
label{display:block;font-weight:700;margin:0 0 6px;font-size:16px}
input{width:100%;font:inherit;font-size:20px;padding:13px 14px;border:2px solid #14161a;border-radius:10px;background:#fff;color:#14161a;margin:0 0 16px}
input.code{font-size:34px;font-weight:800;letter-spacing:.3em;text-transform:uppercase;text-align:center;padding-left:.3em}
input:focus,button:focus{outline:3px solid #d8321f;outline-offset:2px}
h1:focus{outline:0}
button{display:block;width:100%;font:inherit;font-weight:800;text-align:left;cursor:pointer;border-radius:10px;border:2px solid #14161a;background:#fff;color:#14161a;padding:14px;min-height:58px;margin:0 0 12px;-webkit-tap-highlight-color:transparent}
button:active{background:#e3ee45}
button.go{background:#d8321f;border-color:#d8321f;color:#fff;text-align:center;font-size:19px}
button.go:active{background:#b02616}
.ch{display:flex;align-items:center;gap:14px}
.ch i{flex:none;display:flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:8px;background:#e3ee45;font-style:normal;font-weight:800}
.ch span{overflow-wrap:anywhere;font-weight:700}
.bar{height:8px;background:#d5dce0;border-radius:4px;overflow:hidden;margin:2px 0 0}
.bar div{height:100%;background:#14161a;transition:width .25s}
.err{color:#a8200f;font-weight:700;margin:-6px 0 14px}
.big{font-size:56px;font-weight:800;letter-spacing:-.02em;margin:6px 0}
`;

const JS = `
(function(){
var KEY='cb1',app=document.getElementById('app'),st=document.getElementById('st'),busy=false,S;
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function wipe(){while(app.firstChild)app.removeChild(app.firstChild)}
function status(t,off){st.textContent=t||'';st.className=off?'off':''}
function post(u,d,ok,bad){var x=new XMLHttpRequest();x.open('POST',u,true);x.setRequestHeader('Content-Type','application/json');x.timeout=15000;
x.onload=function(){var b={};try{b=JSON.parse(x.responseText)}catch(e){}(x.status===200?ok:bad)(b,x.status)};
x.onerror=x.ontimeout=function(){bad(null,0)};x.send(JSON.stringify(d))}
function focusH(h){h.setAttribute('tabindex','-1');try{h.focus()}catch(e){}}
function again(){try{localStorage.removeItem(KEY)}catch(e){}S={};join('')}
function join(msg,code){
wipe();var f=el('form');var h=el('h1',0,'Join your class');f.appendChild(h);
var l1=el('label',0,'Class code (4 letters on the board)');l1.setAttribute('for','c');f.appendChild(l1);
var c=el('input','code');c.id='c';c.maxLength=4;c.value=code||'';c.setAttribute('autocapitalize','characters');c.setAttribute('autocomplete','off');c.setAttribute('autocorrect','off');c.setAttribute('spellcheck','false');f.appendChild(c);
var l2=el('label',0,'Your first name');l2.setAttribute('for','n');f.appendChild(l2);
var n=el('input');n.id='n';n.maxLength=24;n.setAttribute('autocomplete','off');n.value=S.name||'';f.appendChild(n);
if(msg)f.appendChild(el('p','err',msg));
var b=el('button','go','Join');b.type='submit';f.appendChild(b);
f.onsubmit=function(e){e.preventDefault();var cv=c.value.replace(/[^a-zA-Z0-9]/g,'').toUpperCase(),nv=n.value.replace(/\\s+/g,' ').replace(/^ | $/g,'');
if(cv.length!==4)return join('Type the 4 letters shown on the board.',cv);
if(!nv)return join('Type your first name.',cv);
b.disabled=true;b.textContent='Joining...';
post('/api/play/join',{code:cv,name:nv},function(r){S={code:cv,pid:r.pid,name:r.name,title:r.title,qs:r.questions,a:{},sent:{}};save();quiz()},
function(r,s){var e=r&&r.error;join(e==='no_session'?'No live class with that code. Check the 4 letters on the board.':e==='full'?'This class is full. Tell your teacher.':e==='name'?'Type your first name.':s===0?'No signal. Try again in a moment.':'Something went wrong. Try again.',cv)})};
app.appendChild(f);if(c.value)n.focus();else c.focus();status('')}
function next(){for(var i=0;i<S.qs.length;i++)if(S.a[S.qs[i].id]==null)return i;return -1}
function quiz(){
var i=next();if(i<0)return done();
var q=S.qs[i];wipe();
app.appendChild(el('p','sub','Question '+(i+1)+' of '+S.qs.length));
var bar=el('div','bar');var fill=el('div');fill.style.width=Math.round(i/S.qs.length*100)+'%';bar.appendChild(fill);app.appendChild(bar);
var h=el('h1',0,q.prompt);app.appendChild(h);
if(q.type==='choice'){for(var k=0;k<q.choices.length;k++)(function(k){var b=el('button','ch');b.type='button';b.appendChild(el('i',0,String.fromCharCode(65+k)));b.appendChild(el('span',0,q.choices[k]));
b.onclick=function(){answer(q.id,String(k))};app.appendChild(b)})(k)}
else{var f=el('form');var l=el('label',0,'Your answer');l.setAttribute('for','a');f.appendChild(l);var inp=el('input');inp.id='a';inp.maxLength=120;
inp.setAttribute('autocomplete','off');inp.setAttribute('autocapitalize','off');inp.setAttribute('autocorrect','off');inp.setAttribute('spellcheck','false');f.appendChild(inp);
var b=el('button','go','Send answer');b.type='submit';f.appendChild(b);f.onsubmit=function(e){e.preventDefault();var v=inp.value.replace(/^\\s+|\\s+$/g,'');if(v)answer(q.id,v)};app.appendChild(f)}
focusH(h);window.scrollTo(0,0)}
function answer(id,r){if(S.a[id]!=null)return;S.a[id]=r;save();pump();quiz()}
function pending(){var n=0;for(var i=0;i<S.qs.length;i++){var id=S.qs[i].id;if(S.a[id]!=null&&!S.sent[id])n++}return n}
function pump(){if(busy)return;var id=null;for(var i=0;i<S.qs.length;i++){var q=S.qs[i].id;if(S.a[q]!=null&&!S.sent[q]){id=q;break}}
if(id===null){status('');return}
busy=true;status('Saving...');
post('/api/play/answer',{pid:S.pid,qid:id,response:S.a[id]},function(r){S.sent[id]=1;if(r.score)S.score=r.score;save();busy=false;pump();if(next()<0)done()},
function(r,s){busy=false;if(s===410)return ended();if(s===404){return again()}
if(s===400){S.sent[id]=1;save();return pump()}
status('No signal. Your answers are saved and will send.',1);setTimeout(pump,3000)})}
function done(){
wipe();var h=el('h1',0,'All answered, '+S.name+'.');app.appendChild(h);
if(S.score){app.appendChild(el('div','big',S.score.correct+' / '+S.score.total));app.appendChild(el('p','sub','correct. Look up: your teacher is putting the class results on the board.'))}
else app.appendChild(el('p','sub',pending()?'Sending your answers...':'Look up: your teacher is putting the class results on the board.'));
var b=el('button',0,'Join a different class');b.type='button';b.onclick=again;app.appendChild(b);focusH(h)}
function ended(){wipe();var h=el('h1',0,'This class has ended.');app.appendChild(h);app.appendChild(el('p','sub','Your answers were saved. Ask your teacher for the results.'));
var b=el('button',0,'Join a different class');b.type='button';b.onclick=again;app.appendChild(b);status('');focusH(h)}
S=load();
var m=location.pathname.match(/\\/play\\/([A-Za-z0-9]{4})\\/?$/),pc=m?m[1].toUpperCase():'';
if(pc&&S.code&&S.code!==pc){try{localStorage.removeItem(KEY)}catch(e){}S={}}
if(S.pid&&S.qs){quiz();pump();
post('/api/play/join',{code:S.code,pid:S.pid},function(r){for(var k in r.answered){S.a[k]=r.answered[k];S.sent[k]=1}S.qs=r.questions;save();if(next()<0)done()},
function(r,s){if(s===404&&r&&r.error==='no_session')ended()})}
else join('',pc);
})();
`;

/** The whole page. The same bytes for every class code: the script reads the code from the URL. */
export function studentHtml(): string {
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="theme-color" content="#f0f3f4"><meta name="robots" content="noindex">' +
    "<title>Join your class - Chalkback</title>" +
    `<style>${CSS.replace(/\n/g, "")}</style></head><body>` +
    '<header><b>Chalkback</b><span id="st" role="status" aria-live="polite"></span></header>' +
    '<main id="app"><noscript><h1>Chalkback needs JavaScript.</h1></noscript></main>' +
    `<script>${JS}</script></body></html>`
  );
}
