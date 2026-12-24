// Cutting Chai: drawing, sound, rules and screens. No libraries.
import{G,TIER,ROUNDS,today,dateOf,plan}from'/cutting-chai/daily.js';
import{registerOffline}from'/assets/forge.js';

const $=i=>document.getElementById(i),cv=$('c'),TAU=Math.PI*2;
let X=cv.getContext('2d');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,ease=t=>1-(1-clamp(t,0,1))**3,io=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const back=t=>{t=clamp(t,0,1)-1;return 1+2.7*t*t*t+1.7*t*t};
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const mem={},store={get(k){try{const v=localStorage.getItem('chai_'+k);return v===null&&k in mem?mem[k]:v}catch{return k in mem?mem[k]:null}},set(k,v){mem[k]=String(v);try{localStorage.setItem('chai_'+k,v)}catch{}},json(k){try{const o=JSON.parse(store.get(k));return o&&typeof o==='object'&&!Array.isArray(o)?o:{}}catch{return{}}},int(k){const n=Math.floor(+store.get(k));return n>0&&n<1e6?n:0}};

/* ---------- sound: everything is synthesised ---------- */
let A=null,master,pourG,pourF,noise,muted=store.get('mute')==='1',nextN=0,stepN=0;
function audio(){
  if(A){if(A.state!=='running')A.resume().catch(()=>{});return}
  try{
    A=new (window.AudioContext||window.webkitAudioContext)();
    master=A.createGain();master.gain.value=muted?0:.9;
    const comp=A.createDynamicsCompressor();master.connect(comp).connect(A.destination);
    noise=A.createBuffer(1,A.sampleRate*2,A.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const s=A.createBufferSource();s.buffer=noise;s.loop=true;pourF=A.createBiquadFilter();pourF.type='bandpass';pourF.Q.value=2.2;pourF.frequency.value=500;
    pourG=A.createGain();pourG.gain.value=0;s.connect(pourF).connect(pourG).connect(master);s.start();nextN=A.currentTime+.1;A.resume().catch(()=>{});
  }catch{A=null}
}
function tone(f,t=0,dur=.5,vol=.2,type='sine',to){if(!A)return;const n=A.currentTime+t,o=A.createOscillator(),g=A.createGain();o.type=type;o.frequency.setValueAtTime(f,n);if(to)o.frequency.exponentialRampToValueAtTime(to,n+dur);g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(vol,n+.006);g.gain.exponentialRampToValueAtTime(.0001,n+dur);o.connect(g).connect(master);o.start(n);o.stop(n+dur+.02)}
const pluck=(f,t,v)=>{tone(f,t,.7,v,'triangle');tone(f*2.005,t,.35,v*.4);tone(f*3.01,t,.16,v*.2)};
const clinkS=()=>[2093,3322,4710,6230].forEach((f,i)=>tone(f*rnd(.99,1.01),i*.004,.9-i*.17,.13-i*.025));
const good=p=>(p?[587,740,880,1175,1480]:[587,740,880]).forEach((f,i)=>pluck(f,.1+i*.075,.17));
const bad=()=>[440,392,311].forEach((f,i)=>tone(f,i*.17,.42,.17,'triangle',f*.94));
const buzz=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch{}};
const TUNE=[0,,4,,2,,4,5,,4,,2,0,,1,,0,,2,,4,,7,5,,4,2,,1,,0,,],SC=[293.7,329.6,370,440,493.9,587.3,659.3,740];
function music(){if(!A||A.state!=='running')return;if(nextN<A.currentTime-.3)nextN=A.currentTime+.05;while(nextN<A.currentTime+.12){const t=nextN-A.currentTime,n=TUNE[stepN%32];if(n!==undefined)pluck(SC[n],t,.032);if(stepN%8===0)tone(98,t,.3,.075,'sine',62);if(stepN%8===5)tone(190,t,.1,.035,'sine',140);stepN++;nextN+=.21}}

const GN={cutting:'Cutting',tall:'Lamba',fat:'Mota',cone:'Martini',bowl:'Matka',waist:'Damru',flask:'Lab wala',tulip:'Tulip',step:'Seedhi',wave:'Lehar',bell:'Pahaad'};
/* ---------- cast ---------- */
const CAST=[
  {n:'Bunty',skin:'#b9774a',hair:'#25151a',cut:'short',shirt:'#ffc53d',tache:1},
  {n:'Meera',skin:'#c98a5b',hair:'#2a1420',cut:'long',shirt:'#e5387a',bindi:1},
  {n:'Harpreet',skin:'#c58553',hair:'#2b1a18',cut:'turban',shirt:'#f4f1ea',wrap:'#f26a21',beard:1},
  {n:'Dadi',skin:'#d29a6c',hair:'#eeeef2',cut:'bun',shirt:'#8c5bd6',specs:1,bindi:1},
  {n:'Joseph',skin:'#7e4a2e',hair:'#1b1114',cut:'curly',shirt:'#33b6d8'},
  {n:'Chacha',skin:'#bd7f52',hair:'#8d8a90',cut:'bald',shirt:'#5fae57',specs:1,tache:1},
  {n:'Zoya',skin:'#d9a577',hair:'#5a2718',cut:'bun',shirt:'#ff7a50'}];
const MOOD={idle:[.45,0,.1,1],wait:[.15,0,.25,1.08],tense:[-.1,.28,.55,1.28],happy:[1,.8,.35,.72],sad:[-.9,0,.8,.9],cross:[-.8,0,-.9,.8],smug:[.75,0,.15,.55]};

const SAY={cross:['Arre!','Bas itna?','Yeh kya hai?','Hain?!','Mera kam hai!'],smug:['Mast!','Hehe','Shukriya!','Chalta hai'],happy:['Wah!','Badhiya!','Ekdum sahi','Mazza aa gaya'],tap:['Chai?','Kadak!','Jaldi!','Namaste!','Ek aur!']};
/* ---------- saved days ---------- */
const okRec=r=>r&&['m','o','v'].every(k=>Array.isArray(r[k])&&r[k].length<=ROUNDS&&r[k].every(Number.isFinite))&&r.m.length===r.o.length&&r.m.length===r.v.length&&r.m.every(x=>x===0||x===1||x===2);
let days=store.json('days');for(const k in days)if(!/^[1-9]\d{0,5}$/.test(k)||!okRec(days[k]))delete days[k];
const done=n=>days[n]&&days[n].m.length===ROUNDS,sum=a=>a.reduce((x,y)=>x+y,0);
function streaks(){let k=today(),c=0,b=0,run=0,prev=-9;if(!(done(k)&&days[k].t))k--;while(done(k)&&days[k].t){c++;k--}for(const n of Object.keys(days).map(Number).sort((a,b)=>a-b)){if(!(done(n)&&days[n].t))continue;run=n===prev+1?run+1:1;prev=n;b=Math.max(b,run)}return[c,b]}
const LEFT=()=>{const d=new Date(),s=Math.max(0,Math.ceil((new Date(d.getFullYear(),d.getMonth(),d.getDate()+1)-d)/1000)),p=v=>String(v).padStart(2,'0');return`${p(s/3600|0)}:${p((s/60|0)%60)}:${p(s%60)}`};
const hourSky=()=>{const h=new Date().getHours();return h<5||h>=19?1:h<10?3:h<16?4:0};
const FEST={'12-24':'xmas','12-25':'xmas','12-31':'fire','1-1':'fire','1-26':'flag','8-15':'flag','2027-3-22':'holi','2027-10-29':'diya'},fest=()=>{const d=new Date(),k=d.getMonth()+1+'-'+d.getDate();return FEST[d.getFullYear()+'-'+k]||FEST[k]||''};
let party=fest(),mode='endless',dayN=1,rec=null,mine=store.json('glass'),bars=store.int('bars'),skin=0;
const KET=[{n:'Steel',c:['#8996a6','#f3f7fa','#c4ced8','#93a0af','#697687'],a:'#8a97a6',l:'#dfe6ec',ok:()=>true},
  {n:'Copper',c:['#9a4a22','#ffd3ac','#de8450','#b05a2c','#7a3516'],a:'#b05a2c',l:'#f2ab7a',ok:()=>streaks()[1]>=3,how:'3-day streak'},
  {n:'Enamel',c:['#12408f','#9cc8ff','#2f6fd6','#1f55b0','#123a80'],a:'#1f55b0',l:'#6aa2f0',dots:1,ok:()=>best>=10,how:'10 in Endless'},
  {n:'Gold',c:['#b0780f','#fff2b8','#f5c542','#d29a1f','#93640a'],a:'#d29a1f',l:'#ffe58a',dots:2,ok:()=>bars>=25,how:'25 Barabars'}];
/* ---------- state ---------- */
let W,H,S,cy,D,st='title',t0=0,now=0,round=0,score=0,best=store.int('best'),bis=0,held=false,paused=false,group=[],old=null,cur=1,target=80,tol=.18,rate=36,q=0;
let slide=1,kx=0,ky=0,kr=0,kLift=0,zoom=1,camY=0,shake=0,verdict=null,mlT=0,sky=hourSky(),skyTo=sky,skyT=1,parts=[],hist=new Float32Array(64),hi=0,spill=0,lastCast=[],firstEver=store.get('seen')!=='1',overAt=0,simAcc=0;
const DELAY=26,STEP=1/120;
const U=n=>Math.min(S/(n*10.4+1.2),H*.285/12.6),gx=(i,n)=>W/2+(i-(n-1)/2)*Math.min(S/n,U(n)*12);
const set=s=>{st=s;t0=now;$('home').classList.toggle('on',s==='ready'||s==='enter')};
function size(){W=innerWidth||360;H=innerHeight||640;S=Math.min(W,600);cy=Math.round(H*.775);D=Math.min(devicePixelRatio||1,2.5);cv.width=W*D;cv.height=H*D;bgs.length=0;for(const g of[group,old||[]])for(const f of g){f.u=U(g.length);f.x=gx(f.i,g.length)}}

function friend(c,s,i,n,v){return{c,s,i,x:gx(i,n),u:U(n),v,rot:0,lift:0,dx:0,mood:'idle',m:[.45,0,.1,1],lx:0,ly:0,lean:0,say:'',sayT:9,till:0,bob:rnd(6),blink:rnd(1,4),w:new Float32Array(22),wv:new Float32Array(22),slosh:0,sv:0,ml:0,line:0,arm:0,bisc:0}}
function deal(){
  if(mode==='daily'){const p=plan(dayN)[round];target=p.t;tol=p.tol;rate=p.rate;return seat(p.p.map(i=>CAST[i]),p.g.map(k=>G[k]))}
  const n=round>=6&&round%3===0?3:2,pool=TIER.slice(0,1+Math.min(3,Math.floor((round+1)/2.5))).flat();
  let names;
  if(round===0)names=['cutting','cutting'];else if(round===1)names=['tall','cutting'];else{
    names=[];while(names.length<n){const k=(!names.length||Math.random()<.35)&&round>3?pick(TIER[Math.min(3,Math.floor((round+1)/2.5))]):pick(pool);if(!names.includes(k))names.push(k)}}
  const sh=names.map(k=>G[k]),cap=Math.min(...sh.map(s=>s.cap));
  target=clamp(cap*rnd(.42,.78),42,150);
  const people=CAST.filter(c=>!lastCast.includes(c)).sort(()=>Math.random()-.5).slice(0,n);lastCast=people;
  tol=Math.max(.06,.18*.93**round);rate=Math.min(62,36+round*1.7);seat(people,sh)}
function seat(people,sh){
  const n=people.length;old=group.length?group:null;group=people.map((c,i)=>friend(c,sh[i],i,n,i?0:target));
  slide=calm?1:0;cur=1;verdict=null;mlT=0;hist.fill(0);q=0;spill=0;
  $('tol').textContent=mode==='daily'?'ml off, round '+(round+1)+' of '+ROUNDS:'Within '+Math.round(tol*100)+'%';
  const w=(hourSky()+(mode==='daily'?0:Math.floor(score/4)))%5;if(w!==skyTo){sky=skyTo;skyTo=w;skyT=0}
  set('enter')}
function startDaily(n){n=clamp(n,1,today());shut();dayN=n;if(done(n)){audio();mode='daily';rec=days[n];return showDay()}mode='daily';rec=days[n]||{m:[],o:[],v:[],t:n===today()?1:0};start('daily')}
function start(m){mode=m==='daily'?m:'endless';audio();shut();paused=false;held=false;clearTimeout(nudge);const dl=mode==='daily';score=dl?sum(rec.o):0;round=dl?rec.m.length:0;bis=0;hudB();$('bis').style.display=dl?'none':'';$('score').textContent=score;$('title').classList.add('off');$('over').classList.remove('on');$('over').setAttribute('aria-hidden','true');$('hud').classList.remove('off');document.activeElement&&document.activeElement.blur();deal();pluck(587,0,.15);pluck(880,.07,.12)}
const BISC='<svg viewBox="0 0 36 30" class="CLS"><rect x="2" y="3" width="32" height="24" rx="5" fill="#8f4a17"/><rect x="2" y="2" width="32" height="23" rx="5" fill="#f0b45b"/><rect x="6" y="6" width="24" height="15" rx="3" fill="none" stroke="#c07a2a" stroke-width="1.600"/><g fill="#a8621d"><circle cx="12" cy="10.500" r="1.300"/><circle cx="18" cy="10.500" r="1.300"/><circle cx="24" cy="10.500" r="1.300"/><circle cx="12" cy="16.500" r="1.300"/><circle cx="18" cy="16.500" r="1.300"/><circle cx="24" cy="16.500" r="1.300"/></g></svg>';
function hudB(){$('bis').innerHTML=[0,1].map(i=>BISC.replace('CLS',i<bis?'':'no')).join('')}
const hint=s=>{const h=$('hint');if(s)h.textContent=s;h.classList.toggle('off',!s)};
const pop=(e,k=1.35)=>!calm&&e.animate&&e.animate([{transform:`scale(${k})`},{transform:'scale(1)'}],{duration:420,easing:'cubic-bezier(.2,1.6,.4,1)'});

/* ---------- input ---------- */
function press(x=0){
  audio();if(paused){paused=false;last=performance.now();if(st==='pour')held=true;return}
  if(st==='ready'||(st==='enter'&&slide>.85)){held=true;if(st==='enter')slide=1;set('pour');hint('');buzz(8)}
  else if(st==='over'&&mode==='endless'&&now-overAt>.7)start();
  else if(st==='title')poke(x);
}
function release(){if(!held)return;held=false;if(st==='pour'){set('tail');buzz(8)}}
let pid=null;cv.addEventListener('pointerdown',e=>{e.preventDefault();if(e.button>0||(held&&pid!==null))return;pid=e.pointerId;try{cv.setPointerCapture(pid)}catch{}press(e.clientX)});
for(const k of['pointerup','pointercancel'])addEventListener(k,e=>{if(e.pointerId===pid){pid=null;release()}});addEventListener('blur',()=>{pid=null;release()});
cv.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if(e.key==='Escape'){if(open)shut();else if(st==='ready'||st==='over')goHome();return}if(open){if(e.key==='Tab'){const b=[...open.querySelectorAll('button:not(:disabled)')],a=b[0],z=b[b.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}return}if((e.code==='Space'||e.code==='Enter')&&!e.target.closest?.('button,textarea')){e.preventDefault();if(!e.repeat)st==='title'?startDaily(today()):press()}});
addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='Enter')release()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(st!=='title'&&st!=='over')paused=true;pid=null;if(st!=='pour')held=false;A&&A.suspend().catch(()=>{})}else if(A)A.resume().catch(()=>{})});
$('play').addEventListener('click',()=>start());$('daily').addEventListener('click',()=>startDaily(today()));
$('again').addEventListener('click',()=>{if(now-overAt<.25)return;mode==='daily'?share():start()});
$('home').addEventListener('click',goHome);$('ohome').addEventListener('click',goHome);$('scrim').addEventListener('click',()=>shut());
$('helpb').addEventListener('click',()=>show3('help'));$('bpast').addEventListener('click',()=>{drawPast();show3('past')});$('bshelf').addEventListener('click',()=>{drawShelf();show3('shelf')});
document.querySelectorAll('.x').forEach(b=>b.addEventListener('click',()=>shut()));
$('plist').addEventListener('click',e=>{const b=e.target.closest('.day');if(b)startDaily(+b.dataset.n)});
$('sbody').addEventListener('click',e=>{const b=e.target.closest('button.cell');if(b){audio();skin=+b.dataset.k;store.set('skin',skin);pluck(587+skin*110,0,.14);$('sbody').querySelectorAll('button.cell').forEach(c=>c.setAttribute('aria-pressed',+c.dataset.k===skin))}});
$('snd').classList.toggle('mute',muted);$('snd').setAttribute('aria-pressed',!muted);
$('snd').addEventListener('click',()=>{audio();muted=!muted;store.set('mute',muted?1:0);$('snd').classList.toggle('mute',muted);$('snd').setAttribute('aria-pressed',!muted);if(master)master.gain.setTargetAtTime(muted?0:.9,A.currentTime,.03)});

/* ---------- rules ---------- */
function judge(){
  const f=group[cur],d=f.v-target,e=Math.abs(d)/target;
  if(e>tol&&f.v<target*.14&&!spill){set('ready');return}
  mlT=.0001;set('judge');f.err=e;f.diff=d;f.off=Math.abs(Math.round(f.v)-Math.round(target));f.mk=spill?0:e<=.025?2:e<=tol?1:0;
  if(mode==='daily'){rec.m.push(f.mk);rec.o.push(f.off);rec.v.push(Math.round(f.v*10)/10);days[dayN]=rec;store.set('days',JSON.stringify(days))}
  if(f.mk===2){mine[f.s.k]=(+mine[f.s.k]||0)+1;store.set('glass',JSON.stringify(mine));store.set('bars',++bars)}
  group.forEach(g=>g.mood='tense')}
function resolve(){
  const f=group[cur],perfect=f.mk===2,fair=f.mk>0,dl=mode==='daily';if(dl){score=sum(rec.o);$('score').textContent=score;if(f.off)pop($('score'))}
  const less=f.diff<0?f:group[0],more=less===f?group[0]:f,ml=Math.max(1,f.off);
  if(fair){
    verdict={t:0,s:f.off===0?'Exact!':perfect?'Barabar!':'Fair',c:perfect?'#ffc53d':'#fff'};group.forEach(g=>g.mood='happy');good(perfect);buzz(perfect?[12,40,24]:14);
    if(perfect){petals();speak(pick(group),'happy');if(!dl&&bis<2){bis++;hudB();pop($('bis').children[bis-1],1.8)}}
    set(cur<group.length-1?'nod':'clink');
  }else if(!dl&&bis>0&&!spill){
    bis--;hudB();less.mood='cross';verdict={t:0,s:'Biscuit?',c:'#ffc53d'};less.bisc=.001;tone(330,0,.25,.15,'triangle',250);set('bribe');
  }else{
    less.mood='cross';more.mood=spill?'sad':'smug';if(spill){f.mood='cross';group[0].mood='smug'}
    verdict={t:0,s:spill?'Spilled!':'Not fair',c:'#fff'};bad();buzz([30,50,60]);shake=calm?0:1;speak(spill?f:less,'cross');if(!spill)setTimeout(()=>group.includes(more)&&speak(more,'smug'),650);
    if(dl)return $('live').textContent=verdict.s+', '+ml+' ml off',set('sulk');
    $('why').textContent=spill?f.c.n+'’s glass overflowed.':less.c.n+' got '+ml+' ml less.';
    $('tip').textContent=spill?'Let go sooner. The stream keeps falling for a moment.':f.err>.4&&f.diff<0?'Keep holding until both have the same.':(more.s.max>less.s.max+.4?'Wide glasses hold more than they look.':more.s.H>less.s.H+1?'Taller isn’t always more.':f.diff>0?'Let go a touch early. The stream keeps falling.':'So close. Hold on a little longer.');
    set('fail')}
  $('live').textContent=verdict.s}
function advance(){round++;if(round>1&&firstEver){firstEver=false;store.set('seen','1')}hint('');if(mode==='daily'&&round>=ROUNDS)finish();else deal()}
const speak=(f,k)=>{f.say=pick(SAY[k]);f.sayT=0};
function poke(x){const f=group.reduce((a,b)=>Math.abs(b.x-x)<Math.abs(a.x-x)?b:a);if(Math.abs(f.x-x)>f.u*6)return;f.mood='happy';f.till=now+1.1;f.sv+=.12;speak(f,'tap');pluck(pick([587,740,880]),0,.13);buzz(8)}
let nudge=0;const unl=()=>KET.map((k,i)=>k.ok()?i:-1).filter(i=>i>=0);
function unlocks(){const had=(store.get('unl')||'0').split(','),nw=unl().filter(i=>!had.includes(String(i)));if(nw.length){store.set('unl',unl().join());nudge=setTimeout(()=>{toast('New on your shelf: '+KET[nw[0]].n+' kettle');pluck(880,0,.13);pluck(1175,.09,.13)},900)}}
let toastT=0;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2600)}
/* small svg glass, same curves as the game */
function mini(k,v,line){const s=G[k],p=(h,o=0)=>Math.max(.05,s.r(h/s.H)-o).toFixed(2),y=h=>(-s.stem-h).toFixed(2),N=24,side=(top,o)=>{let a='',b='';for(let i=0;i<=N;i++){const h=top*i/N;a+=`L${p(h,o)} ${y(h)}`;b=`L-${p(h,o)} ${y(h)}`+b}return'M'+(a+b).slice(1)+'Z'},l=s.level(v);
  return`<svg viewBox="-5.600 -13.400 11.200 14" aria-hidden="true">${s.stem?`<path d="M0 0V${-s.stem}M-2 -.1H2" stroke="#b9c9cf" stroke-width=".5" stroke-linecap="round"/>`:''}<path d="${side(s.H,0)}" fill="#dcebee" fill-opacity=".45"/>${v>.5?`<path class="fill" d="${side(l,.2)}" fill="#b8692d"/>`:''}<path d="${side(s.H,0)}" fill="none" stroke="#9fb4bb" stroke-width=".35" stroke-linejoin="round"/>${line?`<path d="M-5.300 ${y(s.level(line))}H5.300" stroke="#3a1420" stroke-width=".42" stroke-dasharray=".9 .7"/>`:''}</svg>`}
const MSG=t=>t===0?'Not one drop out. Unreal.':t<=12?'Steady hands. Hire this chaiwala.':t<=30?'Everyone’s happy enough.':t<=60?'A few long faces at the table.':t<=120?'Dadi has some notes.':'They’ve all gone for coffee.';
function finish(){petals();good(true);buzz([12,40,12,40,24]);unlocks();showDay()}
function showDay(){
  const t=sum(rec.o),P=plan(dayN),[c]=streaks(),old1=!rec.t;$('title').classList.add('off');$('hud').classList.add('off');
  $('why').textContent=t+' ml off';$('tip').textContent=MSG(t);
  $('minis').innerHTML=P.map((p,i)=>`<div class="${rec.m[i]?'':'bad'}">${mini(p.g[1],rec.v[i],p.t)}${rec.o[i]?rec.o[i]+' ml':'Exact'}</div>`).join('');
  $('os').textContent='#'+dayN;$('osl').textContent=old1?'past day':'today’s chai';if(!old1&&dayN!==today())$('osl').textContent='chai';$('ob').textContent=c;$('obl').textContent='day streak';
  mlT=0;$('again').textContent=canShare?'Share result':'Copy result';$('next').textContent=' ';sheet();if(verdict)verdict=null}
function shareText(){const site=/thegameforge/.test(location.hostname)?'\n'+location.origin+location.pathname:'';return`Cutting Chai #${dayN}\n${rec.m.map(m=>['😠','☕','🍪'][m]).join('')}\n${sum(rec.o)} ml off${site}`}
const canShare=top===self&&!!navigator.share&&matchMedia('(pointer:coarse)').matches;
async function share(){const t=shareText();
  if(canShare){try{await navigator.share({text:t});return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(t);toast('Copied. Paste it anywhere.')}catch{let a=$('raw');if(!a){a=document.createElement('textarea');a.id='raw';a.readOnly=true;a.setAttribute('aria-label','Your result');a.addEventListener('blur',()=>setTimeout(()=>a.remove(),0));document.body.append(a)}a.value=t;a.focus();a.select();let ok=false;try{ok=document.execCommand('copy')}catch{}if(ok){a.remove();toast('Copied. Paste it anywhere.')}else toast('Select the text below and copy it.')}}
function sheet(){$('over').setAttribute('aria-hidden','false');$('over').classList.add('on');$('hud').classList.add('off');overAt=now;set('over')}
/* panels */
let open=null,back2=null;
function show3(id){audio();back2=document.activeElement;open=$(id);open.classList.add('on');$('scrim').classList.add('on');$('title').inert=true;open.querySelector('.x').focus({preventScroll:true})}
function shut(){if(!open)return;open.classList.remove('on');$('scrim').classList.remove('on');$('title').inert=false;open=null;back2&&back2.focus({preventScroll:true})}
function drawPast(){const T=today(),[c,b]=streaks(),D=Object.keys(days).map(Number).filter(done),tot=D.map(n=>sum(days[n].o));
  let h=`<div class="stats"><div><b>${D.length}</b><span>played</span></div><div><b>${c}</b><span>streak</span></div><div><b>${b}</b><span>longest</span></div><div><b>${D.length?Math.round(sum(tot)/D.length):'0'}</b><span>average ml off</span></div></div><h3>Every day so far</h3>`;
  for(let n=T;n>Math.max(0,T-400);n--){const r=days[n],d=dateOf(n).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'}),s=done(n)?sum(r.o)+' ml':r?'Finish':'Play';
    h+=`<button class="day" data-n="${n}" aria-label="Day ${n}, ${d}, ${done(n)?s+' off':s}"><span>#${n} &nbsp;${n===T?'Today':d}</span><span class="dots">${[0,1,2,3,4].map(i=>`<i class="${r&&i in r.m?'m'+r.m[i]:''}"></i>`).join('')}</span><b>${s}</b></button>`}
  $('plist').innerHTML=h}
function drawShelf(){const ok=unl(),got=Object.keys(G).filter(k=>mine[k]>0).length;
  $('sbody').innerHTML=`<h3>Kettles</h3><div class="grid">${KET.map((k,i)=>`<button class="cell" data-k="${i}" aria-pressed="${i===skin}" ${ok.includes(i)?'':'disabled'}><canvas width="252" height="198"></canvas>${k.n}<small>${ok.includes(i)?'Ready':k.how}</small></button>`).join('')}</div><h3>Glasses mastered: ${got} of ${Object.keys(G).length}</h3><p>Pour a Barabar in a glass to put it on your shelf.</p><div class="grid">${Object.keys(G).map((k,i)=>{const c=+mine[k]||0;return`<div class="cell${c?'':' no'}">${mini(k,c?G[k].cap*.6:0,0)}${c?GN[k]:'Not yet'}<small>${c?c+(c===1?' Barabar':' Barabars'):'&nbsp;'}</small></div>`}).join('')}</div>`;
  const keep=X;$('sbody').querySelectorAll('canvas').forEach((c,i)=>{X=c.getContext('2d');X.scale(3,3);drawKettle(7.6,76,28,0,i)});X=keep}
function titleSet(){target=88;cur=1;group=[friend(CAST[1],G.tulip,0,2,88),friend(CAST[0],G.fat,1,2,88)];old=null;slide=1;verdict=null;mlT=0;q=0;hist.fill(0);spill=0;held=false;paused=false}
function goHome(){if(['pour','tail','judge'].includes(st))return;clearTimeout(nudge);$('over').classList.remove('on');$('over').setAttribute('aria-hidden','true');$('hud').classList.add('off');hint('');titleSet();const w=hourSky();if(w!==skyTo){sky=skyTo;skyTo=w;skyT=0}party=fest();set('title');$('title').classList.remove('off');titleText()}
function titleText(){const T=today(),r=days[T],[c]=streaks(),f=done(T);$('daily').textContent=f?'See today’s result':r?'Finish today’s chai':'Today’s chai';
  $('tbest').textContent=f?`#${T} done. Next chai in ${LEFT()}`:`Chai #${T}`+(c?`, ${c}-day streak`:'')}
setInterval(()=>{if(document.hidden)return;if(st==='title')titleText();else if(st==='over'&&mode==='daily')$('next').textContent=done(today())?'Next chai in '+LEFT():'Today’s chai is ready'},500);
function gameOver(){
  const nb=score>best;if(nb){best=score;store.set('best',best)}$('minis').innerHTML='';$('next').textContent='';$('osl').textContent='rounds';$('obl').textContent='best';$('again').textContent='Again';unlocks();
  $('os').textContent=score;$('ob').textContent=best;sheet();if(nb&&score){petals();good(true);pop($('ob'),1.6)}}
function petals(){for(let i=0;i<(calm?10:46);i++)parts.push({k:'petal',x:W/2+rnd(-S*.3,S*.3),y:cy-H*.42+rnd(-30,30),vx:rnd(-190,190),vy:rnd(-330,-40),g:420,l:0,m:rnd(1.4,2.3),r:rnd(6),vr:rnd(-7,7),s:rnd(5,10),c:pick(party==='flag'?['#ff9a2e','#fff','#1f9d4d']:party==='holi'?['#ff2f92','#22c3e6','#ffe03a','#7a3cff','#35d06a']:['#ffb01f','#ff7a1a','#ffd766','#ff4f7b'])})}
function sparks(x,y,n=16){for(let i=0;i<n;i++){const a=rnd(TAU),v=rnd(90,330);parts.push({k:'star',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,g:300,l:0,m:rnd(.35,.7),s:rnd(3,8),c:pick(['#fff','#ffe08a'])})}for(let i=0;i<10;i++)drop(x,y,220)}
function drop(x,y,v){parts.push({k:'drop',x,y,vx:rnd(-v,v)*.6,vy:-rnd(v*.4,v),g:1100,l:0,m:.7,s:rnd(1.6,3.6),c:'#b8672c'})}

/* ---------- simulation ---------- */
function sub(){ // fixed 120 Hz, so the pour behaves the same on every screen
  const on=st==='pour'&&held;q+=((on?1:0)-q)*(on?.07:.135);if(!on&&q<.02)q=0;
  hi=(hi+1)&63;hist[hi]=q;
  const f=group[cur],arr=hist[(hi-DELAY)&63];
  if(f&&arr>0&&(st==='pour'||st==='tail')){
    f.v+=arr*rate*STEP;f.wv[11]+=rnd(.2,1)*arr*1.6;f.wv[10]+=rnd(-.6,.6)*arr;f.wv[(rnd(3,19))|0]+=rnd(-.5,.5)*arr;
    if(f.v>=f.s.cap*.985){f.v=f.s.cap*.985;spill+=STEP;const u=f.u,r=f.s.r(1)*u;for(const s of[-1,1])if(Math.random()<.5)parts.push({k:'drop',x:f.x+s*r,y:cy-(f.s.H+f.s.stem)*u,vx:s*rnd(10,60),vy:rnd(-40,20),g:1100,l:0,m:.6,s:rnd(2,4.5),c:'#b8672c'});if(spill>.22&&st==='pour'){held=false;set('tail')}}}
  for(const g of[group,old||[]])for(const f of g){const w=f.w,v=f.wv;for(let i=0;i<22;i++){const l=w[i?i-1:0],r=w[i<21?i+1:21];v[i]+=((l+r-2*w[i])*.16-w[i]*.012);v[i]*=.975}for(let i=0;i<22;i++)w[i]=clamp(w[i]+v[i]*.35,-7,7);f.sv+=-f.slosh*.012;f.sv*=.985;f.slosh+=f.sv}}
function tick(dt){
  simAcc+=dt;while(simAcc>=STEP){sub();simAcc-=STEP}
  const el=now-t0,n=group.length;
  if(st==='enter'){const p=slide;slide=Math.min(1,slide+dt/.62);const kick=(io(slide)-io(p))*9;for(const f of group)f.sv-=kick*.05;if(slide>=1){old=null;set('ready');if(round===0)hint(firstEver?'Hold anywhere to pour. Let go when both have the same.':'Hold to pour');else if(round===1&&firstEver&&mode==='endless')hint('Different glass, same amount of chai')}}
  else if(st==='tail'){if(el>.52&&q===0)judge()}
  else if(st==='judge'){if(el>.72)resolve()}
  else if(st==='nod'){if(el>.95){cur++;mlT=0;verdict=null;hist.fill(0);group.forEach(g=>{g.mood='wait'});set('ready')}}
  else if(st==='bribe'){const l=group.find(g=>g.bisc>0);if(l){l.bisc=Math.min(1,l.bisc+dt/.7);if(l.bisc>=1&&l.mood==='cross'){l.mood='happy';pluck(740,0,.15);pluck(988,.08,.15);buzz(12)}}if(el>1.35){group.forEach(g=>g.mood='happy');set(cur<n-1?'nod':'clink')}}
  else if(st==='clink'){
    const hit=.42,a=el<hit?io(el/hit):1-io((el-hit-.06)/.42);
    group.forEach((f,i)=>{const side=n===2?(i?1:-1):i-1,u=f.u,edge=f.s.r(.8)*u,to=n===2?W/2+side*(edge+1):W/2+side*u*8.4;f.dx=(to-f.x)*a;f.lift=a*u*2.6;f.rot=-side*.17*a;f.arm=clamp(a*1.6,0,1)});
    if(!group.hit&&el>=hit){group.hit=1;clinkS();buzz(18);sparks(W/2,cy-group[0].u*9);group.forEach((f,i)=>{f.sv+=(i?-1:1)*.35});if(mode==='endless'){score++;$('score').textContent=score;pop($('score'))}}
    if(el>1.25)advance()}
  else if(st==='sulk'){if(el>1.9)advance()}
  else if(st==='fail'){if(el>1.15)gameOver()}
  if(st==='ready'||st==='pour'||st==='tail')group.forEach((f,i)=>f.mood=i===cur?(st==='ready'?'wait':'tense'):st==='pour'&&f.i===0?'wait':'idle');
  if(mlT>0)mlT=Math.min(1,mlT+dt/.5);
  if(verdict)verdict.t+=dt;if(skyT<1)skyT=Math.min(1,skyT+dt/1.6);
  /* faces */
  const K=1-Math.exp(-dt*11),pf=group[cur];
  for(const g of[group,old||[]])for(const f of g){
    const m=MOOD[f.mood];for(let k=0;k<4;k++)f.m[k]+=(m[k]-f.m[k])*K;
    f.blink-=dt;if(f.blink<-.13)f.blink=rnd(1.6,4.6);f.bob+=dt;
    let lx=0,ly=.15,le=0;const active=g===group&&f===pf&&(st==='ready'||st==='pour'||st==='tail');
    if(g===group&&pf&&st!=='title'){if(st==='ready'||st==='pour'||st==='tail'){lx=active?-.25*Math.sign(f.x-W/2||1)*1.6:Math.sign(pf.x-f.x);ly=active?1:.7}else if(st==='judge'||st==='fail'||st==='sulk'||st==='over'){const o=f===pf?group[0]:pf;lx=Math.sign(o.x-f.x);ly=.9}else ly=0}
    if(active)le=f.x<W/2-5?-1:1;
    f.sayT+=dt;if(f.till&&now>f.till){f.till=0;if(st==='title')f.mood='idle'}
    if((st==='fail'||st==='over'||st==='sulk')&&f.mood==='cross')le=.45*Math.sign(f.x-W/2||1);
    f.lx+=(lx-f.lx)*K*.8;f.ly+=(ly-f.ly)*K*.8;f.lean+=(le-f.lean)*(1-Math.exp(-dt*7));
    f.line+=((g===group&&f===pf&&['judge','fail','over','bribe','sulk'].includes(st)?1:0)-f.line)*K;
    if(f.v>15&&Math.random()<dt*2.4)parts.push({k:'steam',f,x:rnd(-1,1)*f.s.r(f.s.level(f.v)/f.s.H)*f.u*.6,y:0,vx:rnd(-5,5),vy:-rnd(18,30),g:0,l:0,m:rnd(1.6,2.6),s:rnd(9,17)})}
  /* kettle */
  const tu=U(n||2),hR=tu*2.7,tipY=cy-11.4*tu-hR-4.4*tu,pouring=st==='pour'||q>.05,vis=['enter','ready','pour','tail','judge','nod'].includes(st)&&!(st==='nod'&&cur>=n-1);
  const tx=pf?(st==='nod'?group[Math.min(n-1,cur+1)].x:pf.x)-tu*.75:W/2,ka=1-Math.exp(-dt*(pouring?16:9));
  const go=vis?0:-W*.5-tu*10;kx+=((tx+go)-kx)*(1-Math.exp(-dt*(vis?8:5)));kLift+=((st==='pour'?1:0)-kLift)*(1-Math.exp(-dt*1.6));
  ky+=((tipY-(pouring?kLift*tu*1.6:tu*.9))-ky)*ka;kr+=((pouring?.56:-.1+Math.sin(now*1.7)*.02)-kr)*ka;
  /* camera */
  const cz=calm?1:st==='pour'||st==='tail'?1.035:st==='judge'?1.075:st==='clink'?1.05:st==='fail'||st==='sulk'?1.06:1;zoom+=(cz-zoom)*(1-Math.exp(-dt*(st==='pour'?1.4:6)));
  const cyT=st==='over'?-Math.min(cy*.46,Math.max(0,$('over').offsetHeight-(H-cy)+(H<640?84:98))):0;camY+=(cyT-camY)*(1-Math.exp(-dt*8));shake*=Math.exp(-dt*7);
  for(const p of parts){p.l+=dt;p.vy+=p.g*dt;if(p.k==='petal'){p.vx*=.985;p.vy=Math.min(p.vy,130);p.x+=Math.sin(p.l*4+p.r)*.7}p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.vr)p.r+=p.vr*dt;if(p.k==='drop'&&p.y>cy+4&&p.vy>0)p.l=9}
  if(!calm){if(party==='xmas'&&Math.random()<dt*5)parts.push({k:'flake',x:rnd(W),y:-5,vx:rnd(-8,8),vy:rnd(22,48),g:0,l:0,m:cy/24,s:rnd(1.3,3)});
    if(party==='fire'&&Math.random()<dt*.7){const x=rnd(W*.1,W*.9),y=rnd(H*.16,H*.4),c=pick(['#ffd766','#ff6fa0','#7ff0e0','#fff']);for(let i=0;i<22;i++){const a=i/22*TAU;parts.push({k:'star',x,y,vx:Math.cos(a)*95,vy:Math.sin(a)*95,g:50,l:0,m:1.1,s:4,c})}}
    if(party==='holi'&&Math.random()<dt*.8){const x=rnd(W),c=pick(['#ff2f92','#22c3e6','#ffe03a','#7a3cff']);for(let i=0;i<9;i++)parts.push({k:'dust',x:x+rnd(-20,20),y:cy-rnd(H*.2),vx:rnd(-30,30),vy:rnd(-50,-10),g:0,l:0,m:2,s:rnd(10,24),c})}}
  if(parts.length)parts=parts.filter(p=>p.l<p.m);
  if(A&&pourG){const a=hist[(hi-DELAY)&63],lv=pf?pf.s.level(pf.v)/pf.s.H:0;pourG.gain.setTargetAtTime(a*.32,A.currentTime,.02);pourF.frequency.setTargetAtTime(480+lv*1500+rnd(-60,60),A.currentTime,.03);music()}}

/* ---------- drawing ---------- */
const SKY=[ // top, bottom, sun, far, near, lit windows
  ['#c93a5e','#ffb25e','#ffe3a3','#e2655f','#a8355a','#ffd98a'],
  ['#1b1650','#6a3f9c','#f6efd2','#3d2a7a','#261a5c','#ffcf5c'],
  ['#2f5870','#8fb6bd','#b9d3d4','#5f8f9c','#3c6a7c','#ffe3a0'],
  ['#ff9d6b','#ffe39c','#fff6d0','#f9a56c','#dd7252','#fff0b8'],
  ['#2fb1cf','#c6f0e2','#fffbe0','#74cbd0','#2f97ab','#e6fbf5']];
const bgs=[];
function bg(k){
  if(bgs[k])return bgs[k];for(let i=0;i<5;i++)if(i!==sky&&i!==skyTo)bgs[i]=null;const B=W>900?Math.min(D,1.5):D,c=document.createElement('canvas');c.width=W*B;c.height=H*B;const g=c.getContext('2d');g.scale(B,B);const p=SKY[k];
  let s=k*77+5;const R=(a,b)=>{s=(s*16807+11)%2147483647;return a+(s%10000)/10000*(b-a)};
  let gr=g.createLinearGradient(0,0,0,cy);gr.addColorStop(0,p[0]);gr.addColorStop(1,p[1]);g.fillStyle=gr;g.fillRect(-W,-H,W*3,H*3);g.fillRect(0,0,W,H);
  const sr=Math.min(W,H)*.2,sx=W/2+S*.2,sy=cy-H*.36;g.globalAlpha=k===2?.25:.22;g.fillStyle=p[2];for(const m of[1.7,1.32,1]){if(m===1)g.globalAlpha=k===2?.35:.95;g.beginPath();g.arc(sx,sy,sr*m,0,TAU);g.fill()}
  g.globalAlpha=1;if(k===1)for(let i=0;i<60;i++){g.fillStyle='rgba(255,255,255,'+R(.3,.9)+')';g.beginPath();g.arc(R(0,W),R(0,cy*.55),R(.5,1.5),0,TAU);g.fill()}
  const cloud=(x,y,r,a)=>{g.globalAlpha=a;g.fillStyle='#fff';g.beginPath();g.arc(x,y,r,Math.PI,0);g.arc(x+r*1.1,y,r*.7,Math.PI,0);g.arc(x-r*1.1,y,r*.6,Math.PI,0);g.fill();g.globalAlpha=1};
  if(k!==1)for(let i=0;i<Math.max(3,W/160);i++)cloud(R(0,W),R(H*.17,H*.4),R(16,34),k===2?.22:.38);
  const row=(col,base,h0,h1,win,w0,w1)=>{g.fillStyle=col;for(let x=-10;x<W+10;){const w=R(w0,w1),h=R(h0,h1),t=R(0,1);g.fillStyle=col;g.fillRect(x,base-h,w+1,h+4);
      if(t<.26){g.beginPath();g.arc(x+w/2,base-h,w*.34,Math.PI,0);g.fill();g.fillRect(x+w/2-1,base-h-w*.34-9,2,10)}else if(t<.6){g.fillRect(x+w*.2,base-h-13,w*.32,9);g.fillRect(x+w*.24,base-h-5,2,6);g.fillRect(x+w*.46,base-h-5,2,6)}else if(t<.8){g.fillRect(x+w*.7,base-h-20,1.6,20);g.fillRect(x+w*.7-6,base-h-17,13,1.6)}
      if(win){g.fillStyle=p[5];for(let yy=base-h+11;yy<base-16;yy+=17)for(let xx=x+8;xx<x+w-10;xx+=13)if(R(0,1)<win){g.globalAlpha=R(.35,.95);g.fillRect(xx,yy,5,8)}g.globalAlpha=1}x+=w+R(0,5)}};
  row(p[3],cy,H*.2,H*.36,0,34,66);row(p[4],cy,H*.08,H*.23,k===1?.55:.2,48,92);
  return bgs[k]=c}
const puff=document.createElement('canvas');puff.width=puff.height=64;{const g=puff.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,.5)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)}
const circ=(x,y,r,c)=>{X.fillStyle=c;X.beginPath();X.arc(x,y,Math.max(0,r),0,TAU);X.fill()},oval=(x,y,a,b,c,r=0)=>{X.fillStyle=c;X.beginPath();X.ellipse(x,y,Math.max(0,a),Math.max(0,b),r,0,TAU);X.fill()};
const line=(w,c,f)=>{X.lineWidth=w;X.strokeStyle=c;X.lineCap='round';X.lineJoin='round';X.beginPath();f();X.stroke()};
function shade(hex,k){const n=parseInt(hex.slice(1),16),f=v=>Math.round(k<0?v*(1+k):v+(255-v)*k);return`rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`}

function drawFriend(f){
  const u=f.u,R=u*2.7,c=f.c,hy=cy-11.2*u+Math.sin(f.bob*1.9)*u*.1-(f.mood==='happy'?Math.abs(Math.sin(now*9+f.i))*u*.45:0)+(f.mood==='cross'?u*.35:0),lean=f.lean*u*2.6,x=f.x+lean*1.05,sk2=shade(c.skin,-.17);
  /* body */
  X.fillStyle=c.shirt;X.beginPath();const by=hy+R*1.12,bw=R*1.62;X.moveTo(f.x-bw,cy+4);X.bezierCurveTo(f.x-bw+lean*.4,by+R*.6,x-R*1.25,by+R*.05,x-R*.42,by);X.lineTo(x+R*.42,by);X.bezierCurveTo(x+R*1.25,by+R*.05,f.x+bw+lean*.4,by+R*.6,f.x+bw,cy+4);X.closePath();X.fill();
  X.save();X.clip();X.fillStyle='rgba(40,10,40,.14)';X.beginPath();X.moveTo(f.x+bw*.35,cy+5);X.quadraticCurveTo(x+R*.7,by+R,x+R*.5,by-4);X.lineTo(f.x+bw*2,by-4);X.lineTo(f.x+bw*2,cy+5);X.fill();X.restore();
  X.fillStyle=sk2;X.beginPath();X.moveTo(x-R*.36,hy+R*.6);X.lineTo(x-R*.4,by+R*.02);X.quadraticCurveTo(x,by+R*.55,x+R*.4,by+R*.02);X.lineTo(x+R*.36,hy+R*.6);X.fill();
  X.save();X.translate(x,hy);X.rotate(f.lean*.13+(f.mood==='cross'?.06*Math.sign(f.x-W/2||1):0));
  /* hair behind */
  if(c.cut==='long'){X.fillStyle=c.hair;X.beginPath();X.moveTo(-R*1.05,-R*.1);X.bezierCurveTo(-R*1.2,-R*1.35,R*1.2,-R*1.35,R*1.05,-R*.1);X.bezierCurveTo(R*1.2,R*.8,R*1.15,R*1.2,R*.9,R*1.4);X.lineTo(-R*.9,R*1.4);X.bezierCurveTo(-R*1.15,R*1.2,-R*1.2,R*.8,-R*1.05,-R*.1);X.fill()}
  if(c.cut==='bun'){circ(0,-R*1.12,R*.4,c.hair);circ(R*.1,-R*1.06,R*.3,shade(c.hair,-.14));circ(-R*.3,-R*1.02,R*.11,'#ff7a1a');circ(-R*.36,-R*1.17,R*.11,'#ffb01f')}
  if(c.cut==='curly')for(let a=0;a<9;a++){const q=Math.PI+a/8*Math.PI;circ(Math.cos(q)*R*.86,Math.sin(q)*R*.8-R*.14,R*.34,c.hair)}
  /* head */
  circ(-R*.9,R*.1,R*.2,sk2);circ(R*.9,R*.1,R*.2,sk2);oval(0,0,R*.9,R,c.skin);
  X.save();X.beginPath();X.ellipse(0,0,R*.9,R,0,0,TAU);X.clip();X.fillStyle='rgba(60,10,40,.12)';X.beginPath();X.ellipse(-R*.34,-R*.08,R*1.02,R*1.12,0,0,TAU);X.rect(R*2,-R*2,-R*4,R*4);X.fill('evenodd');
  if(c.beard){X.fillStyle=c.hair;X.beginPath();X.moveTo(-R,-R*.05);X.quadraticCurveTo(-R*.62,R*.38,-R*.4,R*.3);X.quadraticCurveTo(0,R*.12,R*.4,R*.3);X.quadraticCurveTo(R*.62,R*.38,R,-R*.05);X.lineTo(R,R*1.2);X.lineTo(-R,R*1.2);X.fill()}
  X.fillStyle=c.hair;
  if(c.cut==='short'){X.beginPath();X.moveTo(-R,R*.02);X.quadraticCurveTo(-R*.76,-R*.42,-R*.5,-R*.44);X.quadraticCurveTo(R*.1,-R*.3,R*.56,-R*.6);X.quadraticCurveTo(R*.8,-R*.4,R,R*.02);X.lineTo(R,-R*1.2);X.lineTo(-R,-R*1.2);X.fill()}
  if(c.cut==='bun'||c.cut==='long'){X.beginPath();X.moveTo(-R,R*.12);X.quadraticCurveTo(-R*.72,-R*.42,0,-R*.7);X.quadraticCurveTo(R*.72,-R*.42,R,R*.12);X.lineTo(R,-R*1.2);X.lineTo(-R,-R*1.2);X.fill()}
  if(c.cut==='curly'){X.beginPath();X.ellipse(0,-R*.95,R*.95,R*.5,0,0,TAU);X.fill()}
  if(c.cut==='bald'){X.beginPath();X.ellipse(-R*.95,-R*.12,R*.24,R*.36,0,0,TAU);X.ellipse(R*.95,-R*.12,R*.24,R*.36,0,0,TAU);X.fill();X.fillStyle='rgba(255,255,255,.3)';X.beginPath();X.ellipse(-R*.3,-R*.74,R*.24,R*.09,-.4,0,TAU);X.fill()}
  X.restore();
  if(c.cut==='turban'){X.fillStyle=c.wrap;X.beginPath();X.moveTo(-R*.99,-R*.2);X.bezierCurveTo(-R*1.35,-R*1.5,R*1.35,-R*1.5,R*.99,-R*.2);X.quadraticCurveTo(R*.5,-R*.5,0,-R*.76);X.quadraticCurveTo(-R*.5,-R*.5,-R*.99,-R*.2);X.fill();for(const k of[.25,.5,.75])line(R*.05,shade(c.wrap,-.2),()=>{X.moveTo(-R*.99+R*.08*k,-R*.2-R*.5*k);X.quadraticCurveTo(-R*.2,-R*(.62+.45*k),R*.95*(1-k*.25),-R*(.32+.7*k))})}
  /* face */
  const[mc,mo,br,eo]=f.m,px=f.lx*R*.1,py=f.ly*R*.09,bl=f.blink<0?.08:1,fx=f.lx*R*.05;
  for(const s of[-1,1]){const ex=s*R*.34+fx,ey=-R*.06,h=R*.2*Math.min(1.3,eo)*bl;
    oval(ex,ey,R*.17,h,'#fff');if(bl===1){X.save();X.beginPath();X.ellipse(ex,ey,R*.17,h,0,0,TAU);X.clip();circ(ex+px,ey+py,R*.105,'#2a1018');circ(ex+px-R*.035,ey+py-R*.045,R*.034,'#fff');if(eo<.95){X.fillStyle=c.skin;X.fillRect(ex-R*.2,ey-h-1,R*.4,h*(1-eo)*1.6)}X.restore()}
    line(R*.085,c.hair==='#eeeef2'?'#b9b5bd':shade(c.hair,-.1),()=>{const yo=-R*.36-Math.max(0,br)*R*.06;X.moveTo(ex-s*R*.16,yo-br*R*.11);X.quadraticCurveTo(ex,yo-R*.06,ex+s*R*.18,yo+br*R*.07)})}
  if(c.specs)for(const s of[-1,1]){line(R*.05,'#3a1d2b',()=>{X.arc(s*R*.34+fx,-R*.05,R*.265,0,TAU)});if(s>0)line(R*.05,'#3a1d2b',()=>{X.moveTo(-R*.08+fx,-R*.07);X.quadraticCurveTo(fx,-R*.13,R*.08+fx,-R*.07)})}
  if(c.bindi)circ(fx,-R*.42,R*.062,'#d3123f');
  oval(fx*1.6,R*.2,R*.11,R*.085,sk2);
  const cheek=clamp(mc,0,1);if(cheek>.3){X.globalAlpha=cheek*.35;oval(-R*.56,R*.3,R*.17,R*.11,'#ff5a5a');oval(R*.56,R*.3,R*.17,R*.11,'#ff5a5a');X.globalAlpha=1}
  const my=R*.53-mc*R*.05,mw=R*(.27+Math.abs(mc)*.06),cv2=mc*R*.2;
  if(mo>.12){X.fillStyle='#5e1424';X.beginPath();if(mc>.3){X.moveTo(-mw+fx,my-cv2*.3);X.quadraticCurveTo(fx,my-cv2*.1,mw+fx,my-cv2*.3);X.quadraticCurveTo(fx+mw*.8,my+R*.36*mo,fx,my+R*.36*mo);X.quadraticCurveTo(fx-mw*.8,my+R*.36*mo,-mw+fx,my-cv2*.3)}else X.ellipse(fx,my,R*.11,R*.36*mo,0,0,TAU);X.fill();if(mc>.3){X.save();X.clip();oval(fx,my+R*.32*mo,mw*.6,R*.12,'#ff6f7d');X.restore()}}
  else line(R*.075,'#5e1424',()=>{X.moveTo(-mw+fx,my-cv2*.4);X.quadraticCurveTo(fx,my+cv2*1.1,mw+fx,my-cv2*.4)});
  if(c.tache){X.fillStyle=c.hair;X.beginPath();X.moveTo(fx,R*.29);X.bezierCurveTo(R*.16+fx,R*.22,R*.36,R*.32,R*.48,R*.27);X.bezierCurveTo(R*.42,R*.5,R*.16+fx,R*.47,fx,R*.4);X.bezierCurveTo(-R*.16+fx,R*.47,-R*.42,R*.5,-R*.48,R*.27);X.bezierCurveTo(-R*.36,R*.32,-R*.16+fx,R*.22,fx,R*.29);X.fill()}
  X.restore()}

function drawGlass(f){
  const s=f.s,u=f.u,n=36,ste=s.stem*u;X.save();X.translate(f.x+f.dx,cy-f.lift);
  if(!f.lift){X.globalAlpha=.24;oval(u*.5,1,(s.stem?2.3:s.r(0))*u*1.25,u*.42,'#2a0d1a');X.globalAlpha=1}
  X.rotate(f.rot);
  const y=h=>-ste-h*u,wall=.13*u,base=.42*u;
  const outer=()=>{X.beginPath();for(let i=0;i<=n;i++)X.lineTo(s.r(i/n)*u,y(s.H*i/n));for(let i=n;i>=0;i--)X.lineTo(-s.r(i/n)*u,y(s.H*i/n));X.closePath()};
  if(s.stem){X.fillStyle='rgba(255,255,255,.55)';X.fillRect(-u*.2,-ste-2,u*.4,ste);oval(0,-u*.16,u*2.2,u*.34,'rgba(255,255,255,.55)')}
  const rt=s.r(1)*u;oval(0,y(s.H),rt,rt*.15,'rgba(255,255,255,.22)');
  outer();X.fillStyle='rgba(235,250,255,.2)';X.fill();
  /* chai */
  const lv=s.level(f.v);
  if(f.v>.3){
    const ly=y(lv)-base*(1-lv/s.H),bot=y(0)-base*.6,lr=Math.max(1,s.r(lv/s.H)*u-wall),ry=lr*.15,tilt=-Math.tan(f.rot)-f.slosh*.5;
    const wv=x=>{const p=clamp((x/lr+1)/2*21,0,20.99),i=p|0;return lerp(f.w[i],f.w[i+1],p-i)*Math.min(1,lr/26)*.8+x*clamp(tilt,-.4,.4)};
    const top=Math.max(1,bot-ly);X.beginPath();X.moveTo(0,bot);
    for(let i=0;i<=n;i++){const h=lv*i/n;X.lineTo(Math.max(.5,s.r(h/s.H)*u-wall),bot-top*i/n)}
    for(let i=0;i<=24;i++){const a=i/24*Math.PI,x=Math.cos(a)*lr;X.lineTo(x,ly+Math.sin(a)*ry+wv(x))}
    for(let i=n;i>=0;i--){const h=lv*i/n;X.lineTo(-Math.max(.5,s.r(h/s.H)*u-wall),bot-top*i/n)}X.closePath();
    const g=X.createLinearGradient(-lr,0,lr,0);g.addColorStop(0,'#c57a3a');g.addColorStop(.35,'#b8692d');g.addColorStop(1,'#8b451b');X.fillStyle=g;X.fill();
    X.beginPath();for(let i=0;i<=40;i++){const a=i/40*TAU,x=Math.cos(a)*lr;X.lineTo(x,ly+Math.sin(a)*ry+wv(x))}X.closePath();X.fillStyle='#dc9b5b';X.fill();line(Math.max(1,u*.09),'#f3c993',()=>{for(let i=0;i<=40;i++){const a=i/40*TAU,x=Math.cos(a)*lr*.96;X.lineTo(x,ly+Math.sin(a)*ry*.92+wv(x))}});
    for(let i=0;i<5;i++){const a=i*2.4+f.i,x=Math.cos(a)*lr*.7;circ(x,ly+Math.sin(a)*ry*.6+wv(x),u*(.07+.05*(i%3)),'#f7d9ae')}
    f.sy=ly}
  else f.sy=y(0)-base*.6;
  /* glass front */
  outer();X.save();X.clip();X.fillStyle='rgba(255,255,255,.34)';X.fillRect(-20*u,y(0)-base*.55,40*u,base);
  if(s.ribs)for(let i=-3;i<=3;i++)line(1.2,'rgba(255,255,255,.3)',()=>{X.moveTo(i*.29*s.r(0)*u,y(.6));X.lineTo(i*.29*s.r(1)*u,y(s.H*.62))});
  X.restore();
  line(u*.24,'rgba(255,255,255,.62)',()=>{for(let i=5;i<=n-4;i++)X.lineTo(-s.r(i/n)*u*.74,y(s.H*i/n))});
  line(u*.1,'rgba(255,255,255,.4)',()=>{for(let i=8;i<=n-10;i++)X.lineTo(s.r(i/n)*u*.8,y(s.H*i/n))});
  line(Math.max(1,u*.26),'rgba(58,20,32,.2)',()=>{for(let i=0;i<=n;i++)X.lineTo(s.r(i/n)*u+.6,y(s.H*i/n))});
  line(Math.max(1.4,u*.15),'rgba(255,255,255,.92)',()=>{for(let i=n;i>=0;i--)X.lineTo(-s.r(i/n)*u,y(s.H*i/n));for(let i=0;i<=n;i++)X.lineTo(s.r(i/n)*u,y(s.H*i/n))});
  line(Math.max(1.4,u*.13),'rgba(255,255,255,.95)',()=>X.ellipse(0,y(s.H),rt,rt*.15,0,0,TAU));
  if(f.line>.02){const l=s.level(target),yy=y(l)-base*(1-l/s.H),r=s.r(l/s.H)*u+u*.7;X.globalAlpha=f.line;X.setLineDash([u*.42,u*.42]);line(Math.max(2,u*.17),'#3a1420',()=>{X.moveTo(-r*f.line,yy);X.lineTo(r*f.line,yy)});X.setLineDash([]);X.globalAlpha=1;for(const k of[-1,1]){X.fillStyle='#ffc53d';X.beginPath();X.moveTo(k*r*f.line,yy);X.lineTo(k*(r*f.line+u*.8),yy-u*.5);X.lineTo(k*(r*f.line+u*.8),yy+u*.5);X.fill()}}
  X.restore()}
function drawArm(f){if(f.arm<.02||f.lift<1)return;const u=f.u,side=f.x>W/2?1:f.x<W/2?-1:1,s=f.s,gh=s.H*.42,hx=f.x+f.dx+side*s.r(.42)*u,hy=cy-f.lift-(s.stem+gh)*u;
  line(u*1.55,shade(f.c.shirt,-.13),()=>{X.moveTo(f.x+side*u*3.6,cy-u*4.4);X.quadraticCurveTo(f.x+side*u*4.6,cy-u*1.4,lerp(f.x,hx,.75)+side*u*1.7,hy+u*1.1)});circ(hx+side*u*.5,hy+u*.15,u*1.02,f.c.skin);for(let i=0;i<3;i++)line(u*.52,shade(f.c.skin,-.07),()=>{X.moveTo(hx+side*u*.3,hy-u*.5+i*u*.56);X.lineTo(hx-side*u*.75,hy-u*.42+i*u*.56)})}
function drawBiscuit(f){const p=f.bisc;if(!p)return;const u=f.u,a=back(p),x0=30,y0=70,x=lerp(x0,f.x+f.lean*u*2.6,a),y=lerp(y0,cy-8.5*u,a)-Math.sin(p*Math.PI)*u*2,s=u*(1.7+Math.sin(p*Math.PI)*.8);X.save();X.translate(x,y);X.rotate((1-p)*-2.4);X.fillStyle='#8f4a17';X.beginPath();X.roundRect(-s,-s*.62,s*2,s*1.4,s*.25);X.fill();X.fillStyle='#f0b45b';X.beginPath();X.roundRect(-s,-s*.72,s*2,s*1.36,s*.25);X.fill();for(let i=0;i<6;i++)circ((i%3-1)*s*.5,(i>2?.22:-.28)*s,s*.08,'#a8621d');X.restore()}
function drawKettle(u,x0=kx,y0=ky,r0=kr,k=skin){
  if(x0<-u*3)return;const K=KET[k],C=K.c;X.save();X.translate(x0,y0);X.rotate(r0);X.scale(u,u);
  const m=X.createLinearGradient(-8.5,0,-2,0);[0,.22,.45,.8,1].forEach((p,i)=>m.addColorStop(p,C[i]));
  line(.42,C[4],()=>{X.moveTo(-7.7,0);X.bezierCurveTo(-8.3,-4.9,-2.5,-4.9,-3.1,0)});line(.78,'#2b1a22',()=>{X.moveTo(-6.8,-3.35);X.bezierCurveTo(-6,-3.9,-4.8,-3.9,-4,-3.35)});
  X.fillStyle=K.a;X.beginPath();X.moveTo(-3.2,.9);X.bezierCurveTo(-1.7,1,-1.5,-.1,-.35,-.42);X.lineTo(.12,.12);X.bezierCurveTo(-.7,.7,-1,2.9,-2.9,3.4);X.closePath();X.fill();line(.13,'rgba(255,255,255,.75)',()=>{X.moveTo(-2.7,1.3);X.bezierCurveTo(-1.6,1.2,-1.4,.2,-.5,-.12)});
  X.fillStyle=m;X.beginPath();X.moveTo(-7.7,4.4);X.bezierCurveTo(-9.3,2.4,-8.2,-.9,-6.8,-1);X.lineTo(-4,-1);X.bezierCurveTo(-2.6,-.9,-1.5,2.4,-3.1,4.4);X.quadraticCurveTo(-5.4,4.95,-7.7,4.4);X.fill();
  X.save();X.clip();X.fillStyle='rgba(40,30,70,.2)';X.fillRect(-10,3.4,10,3);line(.09,'rgba(40,30,50,.35)',()=>{X.moveTo(-9,.5);X.quadraticCurveTo(-5.4,.95,-1.5,.5)});if(K.dots)for(let i=0;i<4;i++){const x=-7.4+i*1.35,y=2.35+Math.sin(i/3*Math.PI)*.2;for(let a=0;a<5;a++)circ(x+Math.cos(a*TAU/5)*.3,y+Math.sin(a*TAU/5)*.3,.21,K.dots===1?'#fff':'#c4203c');circ(x,y,.19,K.dots===1?'#ffc53d':'#fff2b8')}X.fillStyle='rgba(255,255,255,.75)';X.beginPath();X.ellipse(-7.2,1.5,.3,1.15,.12,0,TAU);X.fill();X.restore();
  X.fillStyle=C[2];X.beginPath();X.ellipse(-5.4,-1,1.75,.62,0,Math.PI,0);X.fill();X.fillStyle=K.l;X.beginPath();X.ellipse(-5.4,-1,1.75,.24,0,0,TAU);X.fill();X.fillStyle='#2b1a22';X.beginPath();X.arc(-5.4,-1.85,.4,0,TAU);X.fill();X.restore()}
function drawStream(u){
  const f=group[cur];if(!f)return;const x0=kx,y0=ky,x1=f.x,y1=cy+f.sy+2,L=[],Rr=[];let any=0;
  for(let i=0;i<=DELAY;i++){const s=i/DELAY,a=hist[(hi-i)&63],w=a>.02?Math.sqrt(a)*u*lerp(.42,.25,s)*(1+.13*Math.sin(i*1.15-now*46)):0;if(w)any=1;const x=lerp(x0,x1,1-(1-s)**2.2),y=lerp(y0,y1,.3*s+.7*s*s);L.push([x-w,y]);Rr.push([x+w,y])}
  if(!any)return;X.beginPath();L.forEach(p=>X.lineTo(...p));Rr.reverse().forEach(p=>X.lineTo(...p));X.closePath();X.fillStyle='#b8692d';X.fill();
  line(u*.11,'rgba(255,214,160,.85)',()=>{let pen=0;L.forEach((p,i)=>{const r=Rr[DELAY-i];if(r[0]-p[0]>1){pen?X.lineTo(p[0]*.65+r[0]*.35,p[1]):X.moveTo(p[0]*.65+r[0]*.35,p[1]);pen=1}else pen=0})});
  if(hist[(hi-DELAY)&63]>.3){oval(x1,y1,u*.75+Math.sin(now*40)*u*.1,u*.2,'#f7d9ae');if(Math.random()<.35)parts.push({k:'drop',x:x1,y:y1,vx:rnd(-50,50),vy:rnd(-150,-60),g:1100,l:0,m:.24,s:rnd(1,2.2),c:'#d08a4a'})}}

function drawStall(){
  /* counter */
  X.fillStyle='#0b6470';X.fillRect(-W,cy,W*3,H*2);const pw=64,c0=W/2;
  X.fillStyle='#0f7683';for(let i=-Math.ceil(W/pw);i<=Math.ceil(W/pw);i++){const x=c0+i*pw,y=cy+Math.max(96,(H-cy)*.72);X.beginPath();X.moveTo(x,y-26);X.quadraticCurveTo(x+8,y-8,x+26,y);X.quadraticCurveTo(x+8,y+8,x,y+26);X.quadraticCurveTo(x-8,y+8,x-26,y);X.quadraticCurveTo(x-8,y-8,x,y-26);X.fill()}
  X.fillStyle='#ffc53d';X.fillRect(-W,cy-2,W*3,13);X.fillStyle='#ffe08e';X.fillRect(-W,cy-2,W*3,4);X.fillStyle='#d98a15';X.fillRect(-W,cy+11,W*3,4);X.fillStyle='rgba(20,5,30,.22)';X.fillRect(-W,cy+15,W*3,7)}
function bubble(f){const t=f.sayT;if(!f.say||t>1.7)return;const a=back(t/.24)*(1-clamp((t-1.45)/.25,0,1)),u=f.u,sz=clamp(u*1.05,12,18);if(a<=0)return;X.font=`800 ${sz}px "Baloo 2",system-ui,sans-serif`;const w=X.measureText(f.say).width+sz*1.3,h=sz*1.75,hx=f.x+f.lean*u*2.7,cx=clamp(hx+Math.sign(hx-W/2||1)*u*2.2,W/2-S/2+w/2+6,W/2+S/2-w/2-6),y=cy-11.2*u-2.7*u-h*.75-u*.7;
  X.save();X.translate(clamp(hx,cx-w/2+12,cx+w/2-12),y+h/2);X.scale(a,a);X.translate(cx-clamp(hx,cx-w/2+12,cx+w/2-12),-h/2);X.fillStyle='#fff';X.beginPath();X.roundRect(-w/2,-h/2,w,h,h/2);X.fill();const q=clamp(hx-cx,-w/2+14,w/2-14);X.beginPath();X.moveTo(q-7,h/2-3);X.lineTo(q,h/2+8);X.lineTo(q+7,h/2-3);X.fill();text(f.say,0,sz*.08,sz,'#3a1420');X.restore()}
function diyas(){const n=Math.max(4,Math.round(W/90));for(let i=0;i<n;i++){const x=(i+.5)*W/n,y=cy+(H-cy)*.52,fl=1+Math.sin(now*11+i*2)*.12;X.globalAlpha=.25;circ(x,y-8,22*fl,'#ffc53d');X.globalAlpha=1;X.fillStyle='#ffb01f';X.beginPath();X.moveTo(x-4,y-4);X.quadraticCurveTo(x-5,y-11,x,y-19*fl);X.quadraticCurveTo(x+5,y-11,x+4,y-4);X.fill();oval(x,y-7,1.8,4,'#fff6d0');X.fillStyle='#b5532a';X.beginPath();X.moveTo(x-14,y-5);X.quadraticCurveTo(x,y+14,x+14,y-5);X.fill()}}
function drawRoof(){
  const h=H<640?22:30,w=Math.max(34,W/Math.round(W/44));const night=skyTo===1?skyT:sky===1?1-skyT:0;
  /* swaying bulbs */
  const y0=h+w*.4,sag=H*.035;line(1.6,'rgba(58,20,32,.6)',()=>{for(let i=0;i<=30;i++){const t=i/30;X.lineTo(W*t,y0+Math.sin(t*Math.PI*2)**2*sag)}});
  const cols=party==='flag'?['#ff9a2e','#fff','#35b765','#fff']:['#ffd766','#ff8a5c','#8ff0e0','#ff8fb8'];for(let i=0,n=Math.round(W/46);i<n;i++){const t=(i+.5)/n,x=W*t,y=y0+Math.sin(t*Math.PI*2)**2*sag,a=Math.sin(now*1.3+i*.9)*.16;X.save();X.translate(x,y);X.rotate(a);if(night>0){X.globalAlpha=.24*night;circ(0,9,15,cols[i%4]);X.globalAlpha=1}X.fillStyle='#3a1420';X.fillRect(-2,0,4,4);if(party==='xmas'){X.fillStyle=cols[i%4];X.beginPath();for(let j=0;j<10;j++){const a=j*Math.PI/5-Math.PI/2,r=j%2?4:9;X.lineTo(Math.cos(a)*r,11+Math.sin(a)*r)}X.fill()}else oval(0,9,4.5,6,cols[i%4]);circ(-1.500,7,1.400,'rgba(255,255,255,.9)');X.restore()}
  for(let i=0;i*w<W+w;i++){X.fillStyle=i%2?'#fff4e0':'#e8334a';X.fillRect(i*w,-H,w+.6,H+h);X.beginPath();X.arc(i*w+w/2,h,w/2+.3,0,Math.PI);X.fill()}
  X.fillStyle='rgba(58,20,32,.16)';X.fillRect(0,h-5,W,5)}
function text(s,x,y,sz,c,w=800,o=0){X.font=`${w} ${sz}px "Baloo 2",system-ui,sans-serif`;X.textAlign='center';X.textBaseline='middle';if(o){X.lineWidth=o;X.lineJoin='round';X.strokeStyle='#3a1420';X.strokeText(s,x,y)}X.fillStyle=c;X.fillText(s,x,y)}

function draw(){
  X.setTransform(D,0,0,D,0,0);const fy=cy-H*.18;
  X.save();X.translate(W/2,fy);const z=1+(zoom-1)*.45;X.scale(z,z);X.translate(-W/2,-fy+camY*.25);
  X.fillStyle=SKY[skyTo][0];X.fillRect(-20,-20,W+40,H+40);X.drawImage(bg(skyT<1?sky:skyTo),0,0,W,H);if(skyT<1){X.globalAlpha=io(skyT);X.drawImage(bg(skyTo),0,0,W,H);X.globalAlpha=1}X.restore();
  const wet=(skyTo===2?skyT:0)+(sky===2&&skyT<1?1-skyT:0);if(wet>.02&&!calm){X.globalAlpha=wet*.5;line(1.3,'#e6f6f8',()=>{for(let i=0;i<W/7;i++){const x=(i*73.7+now*-90)%W,y=(i*131.3+now*(760+i%5*70))%cy;X.moveTo((x+W)%W,y);X.lineTo((x+W)%W-3,y+17)}});X.globalAlpha=1}
  X.save();X.translate(W/2+Math.sin(now*70)*shake*9,fy);X.scale(zoom,zoom);X.translate(-W/2,-fy+camY);
  const show=(g,off)=>{if(!g||!g.length)return;X.save();X.translate(off,0);g.forEach(drawFriend);X.restore()},show2=(g,off)=>{if(!g||!g.length)return;X.save();X.translate(off,0);g.forEach(drawGlass);g.forEach(drawArm);X.restore()};
  const e=io(slide),far=W/2+S/2+60;
  show(old,-e*far);show(group,(1-e)*far);drawStall();if(party==='diya')diyas();
  /* name plates and readings */
  const pl=(g,off)=>g&&g.forEach(f=>{const x=f.x+off,big=g===group&&mlT>0&&(f.i===0||f.i<=cur)&&st!=='enter',sz=H<640?15:17;if(st!=='title')text(f.c.n,x,cy+40,sz,'#fff',700);if(big){const v=Math.round(f.v*ease(mlT)),a=back(mlT*1.4);X.save();X.translate(x,cy+(H<640?64:72));X.scale(a,a);text(v+' ml',0,0,H<640?25:32,f.mood==='cross'?'#ffb3a8':'#ffdf7e');X.restore()}});
  pl(old,-e*far);pl(group,(1-e)*far);
  show2(old,-e*far);show2(group,(1-e)*far);
  const u=U(group.length||2);if(slide>=1)drawStream(u);drawKettle(u);group.forEach(drawBiscuit);if(slide>=1)group.forEach(bubble);
  for(const p of parts){const k=p.l/p.m;if(p.k==='steam'){const f=p.f;if(!group.includes(f)||slide<1)continue;X.globalAlpha=Math.sin(k*Math.PI)*.55;const s=p.s*(1+k*1.6);X.drawImage(puff,f.x+f.dx+p.x+Math.sin(p.l*2.6+p.s)*5-s,cy-f.lift+f.sy+p.y-s-4,s*2,s*2)}
    else if(p.k==='flake'){X.globalAlpha=.8*(1-k**6);circ(p.x+Math.sin(p.l+p.s*9)*12,p.y,p.s,'#fff')}
    else if(p.k==='dust'){X.globalAlpha=.3*Math.sin(k*Math.PI);circ(p.x,p.y,p.s*(1+k),p.c)}
    else if(p.k==='drop'){X.globalAlpha=1;circ(p.x,p.y,p.s,p.c)}
    else if(p.k==='petal'){X.globalAlpha=1-k**4;X.save();X.translate(p.x,p.y);X.rotate(p.r);X.scale(1,Math.cos(p.l*6+p.s));oval(0,0,p.s,p.s*.6,p.c);X.restore()}
    else{X.globalAlpha=1-k;const s=p.s*(1-k*.5);X.fillStyle=p.c;X.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?s*.35:s*1.35;X.lineTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r)}X.fill()}}
  X.globalAlpha=1;
  if(verdict&&st!=='over'){const t=verdict.t,a=back(t/.32),out=st==='clink'||st==='nod'?clamp((t-.8)/.25,0,1):st==='sulk'?clamp((t-1.5)/.25,0,1):0;X.save();X.globalAlpha=1-out;X.translate(W/2,cy-11.4*u-2.7*u-(H<640?3.2:4.6)*u-out*20);X.scale(a,a);X.rotate(-.035);text(verdict.s,0,0,Math.min(74,S*.165),verdict.c,800,12);X.restore()}
  X.restore();drawRoof();
  if(paused){X.fillStyle='rgba(58,20,32,.62)';X.fillRect(0,0,W,H);text(st==='pour'?'Hold to keep pouring':'Tap to go on',W/2,H*.45,26,'#fff')}}

/* ---------- loop ---------- */
let last=0;
function frame(ms){const dt=Math.min(.04,Math.max(0,(ms-last)/1000));last=ms;if(!paused){now+=dt;tick(dt)}draw();requestAnimationFrame(frame)}
addEventListener('resize',size);size();
{const k=store.int('skin');skin=KET[k]&&KET[k].ok()?k:0}titleSet();kx=-W;ky=cy-H*.4;titleText();hudB();
requestAnimationFrame(t=>{last=t;frame(t)});
registerOffline();
/*TEST*/
