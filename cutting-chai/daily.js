// Cutting Chai: the glasses and the day generator. No page code here, so the hub and the tests can use it too.
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,io=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};

/* ---------- glasses: real volumes of revolution, 1 unit = 1 cm, so volume is ml ---------- */
export function shape(H,pts,o={}){
  const r=t=>{t=clamp(t,0,1);let i=1;while(i<pts.length-1&&pts[i][0]<t)i++;const a=pts[i-1],b=pts[i],k=(t-a[0])/(b[0]-a[0]);return lerp(a[1],b[1],o.lin?k:io(k))};
  const N=240,cum=[0];for(let i=1;i<=N;i++)cum[i]=cum[i-1]+Math.PI*r((i-.5)/N)**2*H/N;
  const s={H,r,cap:cum[N],stem:o.stem||0,ribs:o.ribs,max:Math.max(...pts.map(p=>p[1]))};
  s.level=v=>{if(v<=0)return 0;if(v>=s.cap)return H;let a=0,b=N;while(b-a>1){const m=a+b>>1;cum[m]<=v?a=m:b=m}return(a+(v-cum[a])/(cum[b]-cum[a]))/N*H};
  return s}
export const G={
  cutting:shape(8.6,[[0,2.1],[1,3]],{lin:1,ribs:1}),
  tall:shape(12.6,[[0,1.9],[1,2.15]],{lin:1}),
  fat:shape(4.9,[[0,3.7],[1,4.2]],{lin:1}),
  cone:shape(7.4,[[0,.3],[1,4.7]],{lin:1,stem:2.9}),
  bowl:shape(6.6,[[0,2.1],[.22,3.7],[.5,4.3],[.8,3.7],[1,3]],{}),
  waist:shape(10.2,[[0,3.3],[.2,3],[.5,1.3],[.8,3],[1,3.5]],{}),
  flask:shape(10.4,[[0,4.2],[.1,4.2],[.68,1.5],[1,1.5]],{}),
  tulip:shape(8,[[0,.8],[.32,3.1],[.75,2.4],[1,3.1]],{stem:2}),
  step:shape(9,[[0,1.7],[.46,1.7],[.56,3.8],[1,3.8]],{}),
  wave:shape(10.4,[[0,2.4],[.17,3.2],[.34,1.9],[.51,3.2],[.68,1.9],[.85,3.2],[1,2.6]],{}),
  bell:shape(8.8,[[0,4],[1,1.7]],{lin:1})};
export const TIER=[['cutting','tall','fat'],['cone','bowl','bell'],['tulip','flask','step'],['waist','wave']];

/* ---------- the day's chai ----------
   LAUNCH is day #1. Everything about a day comes from its number, so there is no server.
   Once a day has been played in public, do not change LAUNCH, G, TIER, PEOPLE, plan() or the pour timing in game.js:
   any of them rewrites past days. tests/chai-daily.test.mjs fails if a day moves. */
export const LAUNCH=[2026,11,24],ROUNDS=5,PEOPLE=7;
export const dayOf=d=>Math.max(1,Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(...LAUNCH))/864e5)+1),today=()=>dayOf(new Date()),dateOf=n=>new Date(LAUNCH[0],LAUNCH[1],LAUNCH[2]+n-1,12);
const seeded=a=>()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export function plan(n){
  const R=seeded(Math.imul(n,2654435761)^0xC4A1),of=a=>a[Math.floor(R()*a.length)],wd=(dateOf(n).getDay()+6)%7,out=[],seen=new Set();let prev=[];
  for(let i=0;i<ROUNDS;i++){
    const top=Math.min(3,Math.floor((i+wd*.7)/2)),pool=TIER.slice(0,top+1).flat();let a,b,t,g=0;
    do{a=of(TIER[top]);b=of(pool);if(R()<.5)[a,b]=[b,a];t=Math.round(clamp(Math.min(G[a].cap,G[b].cap)*(.42+R()*.36),42,150)*10)/10}while((a===b||Math.abs(G[a].level(t)+G[a].stem-G[b].level(t)-G[b].stem)<1||seen.has([a,b].sort().join())&&g<30)&&++g<200);
    seen.add([a,b].sort().join());
    const free=Array.from({length:PEOPLE},(_,k)=>k).filter(k=>!prev.includes(k)),p=free.splice(Math.floor(R()*free.length),1)[0],q2=free[Math.floor(R()*free.length)];prev=[p,q2];
    out.push({g:[a,b],p:prev,t,rate:38+wd*1.5+i*2,tol:.15-wd*.01})}
  return out}
for(const k in G)G[k].k=k;
