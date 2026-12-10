/**
 * The student page, as one self-contained HTML document: no framework, no
 * webfonts, no images, no build step. It is served by a route handler so the
 * browser downloads about 8.5 KB before compression and nothing else, which
 * is what a 3G connection and an old Android Chrome need. The script is plain
 * ES5 (var, XMLHttpRequest, no arrow functions) for the same reason.
 *
 * Answers are written to localStorage first and sent in order from a small
 * queue that retries, so a dropped connection never loses an answer.
 */
export const STUDENT_PAGE_VERSION = "1";

const CSS = `
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;background:#edf2f3}body{margin:0;background:#edf2f3;color:#142f3b;font:16px/1.5 Verdana,Arial,sans-serif}::selection{background:#d5ed76;color:#142f3b}header{background:#142f3b;color:white;padding:20px 24px;display:flex;align-items:center;justify-content:space-between;gap:16px;font-size:14px}header b{text-transform:lowercase;font-size:24px;letter-spacing:-.03em}header b:after{content:'.';color:#d5ed76}#st{font-size:13px;color:#d4e1e6}#st.off{color:#d5ed76}main{max-width:480px;margin:48px auto;padding:0 24px 40px}h1{font-size:36px;letter-spacing:-.025em;line-height:1.14;margin:0 0 20px;overflow-wrap:anywhere}p{margin:0 0 24px}.sub{color:#4c626b;font-size:14px}label{display:block;font-weight:700;font-size:14px;margin:24px 0 8px}input{font:inherit;width:100%;min-height:52px;border:1px solid #4c626b;border-radius:4px;padding:12px;color:#142f3b;background:white;caret-color:#142f3b}input::placeholder{color:#4c626b;opacity:1}input.code{font-size:28px;font-weight:700;letter-spacing:.18em;text-transform:uppercase}input:focus,button:focus-visible{outline:3px solid #006a8a;outline-offset:4px}h1:focus{outline:0}button{font:700 16px/1.5 Verdana,Arial,sans-serif;min-height:52px;width:100%;padding:14px 20px;border:1px solid #4c626b;border-radius:4px;background:white;color:#142f3b;cursor:pointer;margin-top:24px;touch-action:manipulation}button:hover{background:#edf2f3}button:disabled{background:#b5c4c9;color:#142f3b;cursor:wait}button.go{background:#142f3b;color:white;border-color:#142f3b}button.go:hover{background:#294b5b}.ch{display:flex;align-items:center;gap:16px;min-height:60px;margin:12px 0;padding:14px 16px;text-align:left;font-size:18px;font-weight:400}.ch:active{background:#d5ed76;border-color:#142f3b}.ch i{flex:none;display:grid;place-items:center;width:22px;height:22px;border:1px solid #4c626b;border-radius:50%;font-style:normal;font-size:12px}.ch span{overflow-wrap:anywhere}.bar{height:4px;background:#b5c4c9;margin:16px 0 32px}.bar div{height:100%;background:#142f3b}.err{color:#994522;font-weight:700;margin:16px 0}.big{font-size:56px;font-weight:700;letter-spacing:-.025em;margin:6px 0}@media(max-width:600px){main{margin:32px auto}h1{font-size:32px}}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}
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
    '<meta name="theme-color" content="#142f3b"><meta name="robots" content="noindex">' +
    "<title>Join your class - Chalkback</title>" +
    `<style>${CSS.replace(/\n/g, "")}</style></head><body>` +
    '<header><b>Chalkback</b><span id="st" role="status" aria-live="polite"></span></header>' +
    '<main id="app"><noscript><h1>Chalkback needs JavaScript.</h1></noscript></main>' +
    `<script>${JS}</script></body></html>`
  );
}
