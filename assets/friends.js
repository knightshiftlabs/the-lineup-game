// The people of The Game Forge: who they are, their moods, and how to draw them. Used by Cutting Chai and The Lineup.
// paintFriend(ctx, friend, { cy, now, W }) draws one, standing behind a counter at cy, on any canvas.
const TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v;
let X,cy=0,now=0,W=0;
export const CAST=[
  {n:'Bunty',skin:'#b9774a',hair:'#25151a',cut:'short',shirt:'#d9a441',tache:1},
  {n:'Meera',skin:'#c98a5b',hair:'#2a1420',cut:'long',shirt:'#b8476f',bindi:1},
  {n:'Harpreet',skin:'#c58553',hair:'#2b1a18',cut:'turban',shirt:'#e6e1d8',wrap:'#d0662f',beard:1},
  {n:'Dadi',skin:'#d29a6c',hair:'#eeeef2',cut:'bun',shirt:'#6f6596',specs:1,bindi:1},
  {n:'Joseph',skin:'#7e4a2e',hair:'#1b1114',cut:'curly',shirt:'#4b8ea6'},
  {n:'Chacha',skin:'#bd7f52',hair:'#8d8a90',cut:'bald',shirt:'#6d8f63',specs:1,tache:1},
  {n:'Zoya',skin:'#d9a577',hair:'#5a2718',cut:'bun',shirt:'#c9694c'}];
export const MOOD={idle:[.45,0,.1,1],wait:[.15,0,.25,1.08],tense:[-.1,.28,.55,1.28],happy:[1,.8,.35,.72],sad:[-.9,0,.8,.9],cross:[-.8,0,-.9,.8],smug:[.75,0,.15,.55]};

function shade(hex,k){const n=parseInt(hex.slice(1),16),f=v=>Math.round(k<0?v*(1+k):v+(255-v)*k);return`rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`}
const circ=(x,y,r,c)=>{X.fillStyle=c;X.beginPath();X.arc(x,y,Math.max(0,r),0,TAU);X.fill()},oval=(x,y,a,b,c,r=0)=>{X.fillStyle=c;X.beginPath();X.ellipse(x,y,Math.max(0,a),Math.max(0,b),r,0,TAU);X.fill()};
const line=(w,c,f)=>{X.lineWidth=w;X.strokeStyle=c;X.lineCap='round';X.lineJoin='round';X.beginPath();f();X.stroke()};
const grad=(x0,y0,x1,y1,...c)=>{const g=X.createLinearGradient(x0,y0,x1,y1);c.forEach((k,i)=>g.addColorStop(i/(c.length-1),k));return g};
function drawFriend(f){
  const u=f.u,R=u*2.7,c=f.c,hy=cy-11.2*u+Math.sin(f.bob*1.9)*u*.1-(f.mood==='happy'?Math.abs(Math.sin(now*8+f.i))*u*.34:0)+(f.mood==='cross'?u*.35:0),lean=f.lean*u*2.6,x=f.x+lean*1.05,sk2=shade(c.skin,-.16);
  /* body: one soft form, lit from the sun's side */
  const by=hy+R*1.12,bw=R*1.62;X.fillStyle=grad(f.x-bw,by,f.x+bw,cy,shade(c.shirt,.1),c.shirt,shade(c.shirt,-.34));X.beginPath();X.moveTo(f.x-bw,cy+4);X.bezierCurveTo(f.x-bw+lean*.4,by+R*.6,x-R*1.25,by+R*.05,x-R*.42,by);X.lineTo(x+R*.42,by);X.bezierCurveTo(x+R*1.25,by+R*.05,f.x+bw+lean*.4,by+R*.6,f.x+bw,cy+4);X.closePath();X.fill();
  X.fillStyle=grad(0,by-R*.4,0,by+R*.4,shade(c.skin,-.34),sk2);X.beginPath();X.moveTo(x-R*.34,hy+R*.6);X.lineTo(x-R*.4,by+R*.02);X.quadraticCurveTo(x,by+R*.5,x+R*.4,by+R*.02);X.lineTo(x+R*.34,hy+R*.6);X.fill();
  X.save();X.translate(x,hy);X.rotate(f.lean*.13+(f.mood==='cross'?.06*Math.sign(f.x-W/2||1):0));
  const hair=grad(-R,-R*1.3,R,R*.9,shade(c.hair,.17),c.hair,shade(c.hair,-.3));
  if(c.cut==='long'){X.fillStyle=hair;X.beginPath();X.moveTo(-R*1.05,-R*.1);X.bezierCurveTo(-R*1.2,-R*1.35,R*1.2,-R*1.35,R*1.05,-R*.1);X.bezierCurveTo(R*1.2,R*.8,R*1.1,R*1.2,R*.86,R*1.38);X.lineTo(-R*.86,R*1.38);X.bezierCurveTo(-R*1.1,R*1.2,-R*1.2,R*.8,-R*1.05,-R*.1);X.fill()}
  if(c.cut==='bun'){circ(0,-R*1.1,R*.38,hair)}
  if(c.cut==='curly')for(let a=0;a<9;a++){const q=Math.PI+a/8*Math.PI;circ(Math.cos(q)*R*.84,Math.sin(q)*R*.78-R*.14,R*.33,hair)}
  circ(-R*.88,R*.1,R*.18,sk2);circ(R*.88,R*.1,R*.18,shade(c.skin,-.3));
  const skin=X.createRadialGradient(-R*.36,-R*.42,R*.1,0,0,R*1.25);skin.addColorStop(0,shade(c.skin,.16));skin.addColorStop(.5,c.skin);skin.addColorStop(1,shade(c.skin,-.36));oval(0,0,R*.9,R,skin);
  X.save();X.beginPath();X.ellipse(0,0,R*.9,R,0,0,TAU);X.clip();
  if(c.beard){X.fillStyle=hair;X.beginPath();X.moveTo(-R,-R*.05);X.quadraticCurveTo(-R*.62,R*.38,-R*.4,R*.3);X.quadraticCurveTo(0,R*.12,R*.4,R*.3);X.quadraticCurveTo(R*.62,R*.38,R,-R*.05);X.lineTo(R,R*1.2);X.lineTo(-R,R*1.2);X.fill()}
  X.fillStyle=hair;
  if(c.cut==='short'){X.beginPath();X.moveTo(-R,R*.02);X.quadraticCurveTo(-R*.76,-R*.42,-R*.5,-R*.44);X.quadraticCurveTo(R*.1,-R*.3,R*.56,-R*.6);X.quadraticCurveTo(R*.8,-R*.4,R,R*.02);X.lineTo(R,-R*1.2);X.lineTo(-R,-R*1.2);X.fill()}
  if(c.cut==='bun'||c.cut==='long'){X.beginPath();X.moveTo(-R,R*.12);X.quadraticCurveTo(-R*.72,-R*.42,0,-R*.7);X.quadraticCurveTo(R*.72,-R*.42,R,R*.12);X.lineTo(R,-R*1.2);X.lineTo(-R,-R*1.2);X.fill()}
  if(c.cut==='curly'){X.beginPath();X.ellipse(0,-R*.95,R*.95,R*.5,0,0,TAU);X.fill()}
  if(c.cut==='bald'){X.beginPath();X.ellipse(-R*.95,-R*.12,R*.24,R*.36,0,0,TAU);X.ellipse(R*.95,-R*.12,R*.24,R*.36,0,0,TAU);X.fill()}
  X.restore();
  if(c.cut==='turban'){X.fillStyle=grad(-R,-R*1.2,R,0,shade(c.wrap,.2),c.wrap,shade(c.wrap,-.32));X.beginPath();X.moveTo(-R*.99,-R*.2);X.bezierCurveTo(-R*1.35,-R*1.5,R*1.35,-R*1.5,R*.99,-R*.2);X.quadraticCurveTo(R*.5,-R*.5,0,-R*.76);X.quadraticCurveTo(-R*.5,-R*.5,-R*.99,-R*.2);X.fill();for(const k of[.25,.5,.75])line(R*.035,shade(c.wrap,-.24),()=>{X.moveTo(-R*.99+R*.08*k,-R*.2-R*.5*k);X.quadraticCurveTo(-R*.2,-R*(.62+.45*k),R*.95*(1-k*.25),-R*(.32+.7*k))})}
  /* face */
  const[mc,mo,br,eo]=f.m,px=f.lx*R*.085,py=f.ly*R*.075,bl=f.blink<0?.08:1,fx=f.lx*R*.05,dark='#24161a';
  for(const s of[-1,1]){const ex=s*R*.33+fx,ey=-R*.05,h=R*.165*Math.min(1.3,eo)*bl;
    if(bl<1)line(R*.05,dark,()=>{X.moveTo(ex-R*.13,ey);X.quadraticCurveTo(ex,ey+R*.05,ex+R*.13,ey)});
    else{oval(ex,ey,R*.145,h,'#fbf7f2');X.save();X.beginPath();X.ellipse(ex,ey,R*.145,h,0,0,TAU);X.clip();circ(ex+px,ey+py,R*.1,dark);circ(ex+px-R*.03,ey+py-R*.04,R*.03,'#fff');if(eo<.95){X.fillStyle=c.skin;X.fillRect(ex-R*.2,ey-h-1,R*.4,h*(1-eo)*1.6)}X.restore()}
    line(R*.06,c.hair==='#eeeef2'?'#aaa5ac':shade(c.hair,-.1),()=>{const yo=-R*.33-Math.max(0,br)*R*.05;X.moveTo(ex-s*R*.15,yo-br*R*.1);X.quadraticCurveTo(ex,yo-R*.055,ex+s*R*.17,yo+br*R*.065)})}
  if(c.specs)for(const s of[-1,1]){line(R*.034,'#2d2226',()=>{X.arc(s*R*.33+fx,-R*.04,R*.25,0,TAU)});if(s>0)line(R*.034,'#2d2226',()=>{X.moveTo(-R*.08+fx,-R*.06);X.quadraticCurveTo(fx,-R*.11,R*.08+fx,-R*.06)})}
  if(c.bindi)circ(fx,-R*.4,R*.048,'#a5193b');
  oval(fx*1.6,R*.2,R*.1,R*.07,shade(c.skin,-.2));
  const cheek=clamp(mc,0,1);if(cheek>.3){X.globalAlpha=cheek*.2;oval(-R*.54,R*.3,R*.17,R*.11,'#e8564f');oval(R*.54,R*.3,R*.17,R*.11,'#e8564f');X.globalAlpha=1}
  const my=R*.53-mc*R*.05,mw=R*(.24+Math.abs(mc)*.06),cv2=mc*R*.19;
  if(mo>.12){X.fillStyle='#4a1420';X.beginPath();if(mc>.3){X.moveTo(-mw+fx,my-cv2*.3);X.quadraticCurveTo(fx,my-cv2*.1,mw+fx,my-cv2*.3);X.quadraticCurveTo(fx+mw*.8,my+R*.33*mo,fx,my+R*.33*mo);X.quadraticCurveTo(fx-mw*.8,my+R*.33*mo,-mw+fx,my-cv2*.3)}else X.ellipse(fx,my,R*.09,R*.31*mo,0,0,TAU);X.fill();if(mc>.3){X.save();X.clip();oval(fx,my+R*.31*mo,mw*.6,R*.11,'#d9626b');X.restore()}}
  else line(R*.052,'#4a1420',()=>{X.moveTo(-mw+fx,my-cv2*.4);X.quadraticCurveTo(fx,my+cv2*1.1,mw+fx,my-cv2*.4)});
  if(c.tache){X.fillStyle=hair;X.beginPath();X.moveTo(fx,R*.3);X.bezierCurveTo(R*.16+fx,R*.24,R*.32,R*.33,R*.42,R*.29);X.bezierCurveTo(R*.36,R*.46,R*.16+fx,R*.44,fx,R*.39);X.bezierCurveTo(-R*.16+fx,R*.44,-R*.36,R*.46,-R*.42,R*.29);X.bezierCurveTo(-R*.32,R*.33,-R*.16+fx,R*.24,fx,R*.3);X.fill()}
  X.restore()}

export function paintFriend(ctx,f,at){X=ctx;cy=at.cy;now=at.now;W=at.W;drawFriend(f)}
