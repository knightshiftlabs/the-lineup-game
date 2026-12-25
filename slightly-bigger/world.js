// The world: one 3D scene that zooms without end. Every frame is worked out from S, the true size in metres of the thing in front of you.
// Distances run from atoms to the universe, so positions are kept in ordinary numbers here and handed to the graphics card
// relative to the camera, in units of S.
import * as T from "./lib/three.js?v=6";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const EARTH = 6.371e6;

// ── the light, by size: [log10 metres, sky top, sky low, ground, ground 2, light] ──
const MOOD = [
  [-10, "#251a5e", "#6a4cc0", "#3a2a86", "#5b45b8", "#cfc4ff"],
  [-6, "#1d4d74", "#57b7c9", "#1f6d88", "#3aa0b0", "#d8fbff"],
  [-3.6, "#b97a4e", "#efc698", "#b87642", "#d79a62", "#fff0da"],
  [-1.6, "#c99a6c", "#f3dcc0", "#b67a49", "#d19a68", "#fff4e4"],
  [-.45, "#a9bcc4", "#efe6d6", "#b98a5e", "#cfa67a", "#fff8ee"],
  [.35, "#6fb9ea", "#dcf0fa", "#6fae4d", "#93c765", "#fffbea"],
  [1.6, "#4a9fe2", "#cfe9f8", "#5d9f48", "#86b95a", "#fff8e2"],
  [3, "#3f92dd", "#cfe8f8", "#5b8f52", "#93a963", "#fff3dd"],
  [4.3, "#2467b8", "#a9d2f0", "#3f7a5c", "#8c9a62", "#ffefdc"],
  [5.3, "#0f3a80", "#6fb0e6", "#1f5a86", "#5d8a63", "#fff2e4"],
  [6.1, "#050d2a", "#1b4a94", "#123f72", "#3f7a62", "#fff6ec"],
  [6.9, "#03050f", "#0a1330", "#0b1c3c", "#0b1c3c", "#ffffff"],
  [9, "#04030c", "#0c0a22", "#000", "#000", "#ffffff"],
  [13, "#070312", "#1a0c33", "#000", "#000", "#ffffff"],
  [19, "#0a0418", "#2a1147", "#000", "#000", "#ffffff"],
  [27, "#050208", "#1b0b2e", "#000", "#000", "#ffffff"],
].map(r => [r[0], ...r.slice(1).map(c => { const h = c.length === 4 ? c.replace(/\w/g, "$&$&") : c; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); })]);
function mood(l, k, out) { let i = 0; while (i < MOOD.length - 2 && l > MOOD[i + 1][0]) i++; const t = step(0, 1, (l - MOOD[i][0]) / (MOOD[i + 1][0] - MOOD[i][0])); for (let c = 0; c < 3; c++) out[c] = lerp(MOOD[i][k][c], MOOD[i + 1][k][c], t); return out; }

const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(mod(p,6283.))*4375.85)*2.-1.;}
float gn(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);return .5+.72*mix(mix(dot(h2(i),f),dot(h2(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(h2(i+vec2(0,1)),f-vec2(0,1)),dot(h2(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn3(vec3 x){x+=37.3;vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn3(p);p=p*2.02+11.;a*=.5;}return s;}
float dith(vec2 p){return (fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5)/255.;}
`;

const SKY_FS = `precision highp float;varying vec2 uv0;uniform vec3 top,low,light;uniform float L,time,hor,asp,pan,cloud,stars,bokeh,gal,go;
${NOISE}
void main(){vec2 p=uv0;if(p.y<hor-.04&&stars<.01){gl_FragColor=vec4(low,1.);return;}float y=clamp((p.y-hor)/(1.05-hor),0.,1.);vec3 c=mix(low,top,pow(y,.72));vec2 q=vec2((p.x-.5)*asp,p.y);
 float sun=length(q-vec2(-.30*asp-pan*.02,.93));c+=light*(1.-stars)*(.13*exp(-sun*sun*5.)+.05*exp(-sun*1.4))*smoothstep(0.,.35,p.y-hor);
 if(cloud>.01&&p.y>hor-.02){float d=max(p.y-hor,0.)+.09;vec2 w=vec2(q.x/d*.55+pan*.35+time*.006,1.1/d);float n=fbm(w*vec2(1.1,1.));float m=smoothstep(.50,.78,n)*smoothstep(0.,.16,p.y-hor)*cloud;float s=fbm(w*vec2(1.1,1.)+vec2(.16,-.12));c=mix(c,mix(low*.92,vec3(1.),smoothstep(-.12,.2,n-s+.05)),m*.88);}
 if(bokeh>.01){for(int i=0;i<11;i++){float f=float(i)+2.;vec2 b=vec2((h1(vec2(f,3.))-.5)*asp*1.5-pan*.05*(1.+h1(vec2(f,8.))),hor+.12+h1(vec2(f,7.))*.62);float r=.035+.085*h1(vec2(f,5.));float e=length(q-b)/r;vec3 t=mix(vec3(1.,.97,.88),vec3(1.,.84,.62),h1(vec2(f,9.)));c=mix(c,t,bokeh*(.42*smoothstep(1.,.86,e)+.10*smoothstep(1.02,.95,e)*smoothstep(.8,1.,e)));}}
 if(stars>.01){for(int k=0;k<3;k++){float s=26.+float(k)*22.;vec2 g=q*s+vec2(pan*(.7+float(k)*.5),go*(.2+float(k)*.1));vec2 i=floor(g),f=fract(g)-.5;float r=h1(i+float(k)*31.);if(r>.82){vec2 o=vec2(h1(i+1.7),h1(i+9.1))-.5;float d=length(f-o*.7);float tw=.65+.35*sin(time*(1.+r*3.)+r*90.);float z=.045+.06*pow(h1(i+4.4),6.);c+=mix(vec3(.75,.85,1.),vec3(1.,.9,.75),h1(i+2.2))*smoothstep(z,0.,d)*tw*stars*(.55+.45*h1(i));}}
  float n=fbm(q*2.1+vec2(pan*.12,3.)),m=fbm(q*3.6-vec2(pan*.1,9.)+n);c+=stars*(.05+gal)*(vec3(.36,.20,.75)*smoothstep(.45,.95,n)+vec3(.10,.42,.72)*smoothstep(.5,1.,m)+vec3(.8,.28,.45)*smoothstep(.62,1.05,n*m*2.));}
 gl_FragColor=vec4(c+dith(gl_FragCoord.xy),1.);}`;

const GROUND_VS = `uniform float bend;varying vec3 w;varying float far;void main(){vec3 p=vec3(position.x,0.,position.y);float r2=dot(p.xz,p.xz);p.y=-r2*bend;w=position;w.z=0.;far=sqrt(r2);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
const GROUND_FS = `precision highp float;varying vec3 w;varying float far;uniform vec3 a,b,sky,light;uniform float f,wood,grass,town,sea,alpha,fog;uniform vec2 off[8];uniform float seed[8];
${NOISE}
void main(){vec2 p=w.xy;float n=0.,t=0.,fine=0.;
 for(int i=0;i<8;i++){float c=exp2(float(i)-f-5.);float v=float(i)-f;float k=smoothstep(-.2,1.2,v)*(1.-smoothstep(5.6,7.,v));k*=1.-smoothstep(c*16.,c*70.,far);if(k<.004)continue;
  vec2 q=p/c+off[i];float an=.7+float(i)*1.1;vec2 g=mat2(cos(an),-sin(an),sin(an),cos(an))*q;float s=wood>.99?0.:gn(g+seed[i]*7.);if(wood>.01){g=mix(g,vec2(q.x*.10,q.y),step(.5,wood));s=mix(s,vn(vec2(q.x*.10,q.y)+seed[i]*7.),wood);}n+=(s-.5)*k;t+=k;if(i<4)fine+=(gn(g*2.7+seed[i])-.5)*k;}
 n=n/max(t,.8)*1.5;float m=clamp(.5+n*1.15+fine*.10,0.,1.);
 vec3 c=mix(a,b,m);
 if(wood>.01){float u=exp2(1.-f);vec2 q=p/u;float s=abs(fract(q.y*.5+.13)-.5);float px=far/u*.012+.012;c*=1.-wood*.22*(1.-smoothstep(0.,px,abs(s-.5)))*(1.-smoothstep(5.,16.,far/u));}
 if(grass>.01){c=mix(c,c*(.80+.45*gn(mat2(.8,-.6,.6,.8)*vec2(2.2,.7)*(p/exp2(2.-f-5.)+off[2])+3.)),grass*(1.-smoothstep(2.,9.,far))*.5);}
 if(town>.01){for(int i=4;i<7;i++){float u=exp2(float(i)-f-5.);float v=float(i)-f;float k=clamp(1.-abs(v-4.9),0.,1.);vec2 q=p/u+off[i];q.x+=.5*h1(vec2(floor(q.y),seed[i]));vec2 id=floor(q);vec2 e=abs(fract(q)-.5);float r=h1(id+seed[i]);vec3 fld=mix(mix(a,b,r),mix(vec3(.80,.74,.45),vec3(.42,.62,.36),h1(id+5.+seed[i])),.55);float ln=smoothstep(.5,.485,max(e.x,e.y));c=mix(c,mix(fld*1.12+.05,fld*(.92+.16*vn(q*vec2(1.,14.))),.55+.45*ln),town*k*.8*(1.-smoothstep(u*14.,u*52.,far)));}}
 if(sea>.01){float d=smoothstep(.50,.53,m+(fine*.04));vec3 wat=mix(vec3(.05,.24,.47),vec3(.10,.42,.62),smoothstep(.40,.51,m));vec3 lan=mix(vec3(.30,.48,.26),vec3(.72,.65,.46),smoothstep(.55,.80,m+fine*.2));c=mix(c,mix(wat,lan,d),sea);}
 c*=mix(vec3(1.),light,.6);float shade=1.-.10*exp(-far*far*.8);c*=shade;
 float fg=1.-exp(-pow(far*fog,1.35));gl_FragColor=vec4(mix(c,sky,clamp(fg,0.,1.))+dith(gl_FragCoord.xy),alpha);}`;

const ITEM_VS = `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const ITEM_FS = `precision highp float;varying vec2 v;uniform sampler2D map;uniform vec3 tint;uniform float o,night,flip,fresh;void main(){vec4 c=texture2D(map,v);float a=c.a*o*(flip>.5?(1.-smoothstep(0.,.55,v.y))*.5:1.);if(a<.004)discard;vec3 k=c.rgb*mix(vec3(1.),tint,.32);k=mix(k,k*vec3(.80,.86,1.06),night*.35);k*=mix(1.,.90+.12*v.y,1.);k+=fresh*.16;gl_FragColor=vec4(k,a);}`;
const SHADOW_FS = `precision highp float;varying vec2 v;uniform sampler2D map;uniform float o,soft;void main(){float s=0.;float r=(.006+.030*v.y)*soft;for(int i=0;i<8;i++){float a=float(i)*.785;s+=texture2D(map,v+vec2(cos(a),sin(a))*r,2.).a;}s=s/8.;gl_FragColor=vec4(.10,.05,.10,s*o*(1.-v.y*.85));}`;
const BLOB_FS = `precision highp float;varying vec2 v;uniform float o;void main(){float d=length(v-.5)*2.;gl_FragColor=vec4(.07,.03,.07,o*pow(max(0.,1.-d),1.7));}`;
const PUFF_VS = `attribute vec3 vel;attribute float r;uniform float t,sz;varying float a;void main(){float k=1.-exp(-t*4.);vec3 p=position+vel*k;p.y+=.03*k-.05*t*t;a=(1.-smoothstep(.15,1.,t))*step(0.,t);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=sz*r*(.5+k)/-m.z;}`;
const PUFF_FS = `precision highp float;uniform vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c,a*.42*smoothstep(1.,.1,d));}`;

// ── worlds and stars, drawn from noise ──
const KIND = { moon: 0, mercury: 1, venus: 2, earth: 3, mars: 4, jupiter: 5, saturn: 6, uranus: 7, neptune: 8, pluto: 9, sun: 10, blue: 11, red: 12, io: 13, europa: 14, titan: 15, ice: 16, rock: 17, dark: 18, red2: 19 };
const GLOBE_VS = `varying vec3 n,l,e;uniform float spin;void main(){l=position;n=normalize(mat3(modelMatrix)*position);vec4 m=modelMatrix*vec4(position,1.);e=normalize(cameraPosition-m.xyz);gl_Position=projectionMatrix*viewMatrix*m;}`;
const GLOBE_FS = `precision highp float;varying vec3 n,l,e;uniform float kind,time,o;uniform sampler2D land;uniform vec3 sun;
${NOISE}
float crater(vec3 p,float s){vec3 q=p*s,i=floor(q);float m=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=i+vec3(x,y,z);vec3 c=g+vec3(h3(g),h3(g+7.),h3(g+13.));float r=.18+.42*h3(g+3.);float d=length(q-c)/r;if(d<1.25)m+=mix(-.7,.0,smoothstep(.0,.85,d))+.9*smoothstep(.72,.95,d)*(1.-smoothstep(.95,1.25,d));}return m;}
void main(){vec3 p=normalize(l);vec3 N=normalize(n);float lat=asin(p.y),lon=atan(p.z,p.x);vec3 c;float glow=0.,rough=1.;vec3 rim=vec3(.6,.75,1.);float rimk=.10;int k=int(kind+.5);
 if(k==0||k==1||k==9||k>=16){float a=fbm3(p*2.4),b=fbm3(p*9.),q=crater(p,4.)*.5+crater(p,9.)*.35;vec3 u=vec3(.86,.84,.80),d=vec3(.46,.45,.46);if(k==1){u=vec3(.74,.68,.62);d=vec3(.42,.37,.34);}if(k==9){u=vec3(.95,.86,.74);d=vec3(.55,.36,.26);}if(k==16){u=vec3(.95,.98,1.);d=vec3(.68,.78,.86);q*=.35;}if(k==17){u=vec3(.80,.77,.73);d=vec3(.48,.45,.43);}if(k==18){u=vec3(.50,.47,.45);d=vec3(.24,.23,.23);}if(k==19){u=vec3(.86,.52,.40);d=vec3(.48,.24,.18);}c=mix(d,u,smoothstep(.32,.62,a*.75+b*.25))+q*.16;}
 else if(k==2){float a=fbm3(vec3(p.x*2.,p.y*5.+fbm3(p*3.),p.z*2.));c=mix(vec3(.80,.56,.27),vec3(.98,.88,.66),a*1.25);rimk=.3;rim=vec3(1.,.9,.7);}
 else if(k==3){float g=texture2D(land,vec2(.5-lon/6.28318,lat/3.14159+.5)).r;float h=fbm3(p*6.);vec3 s=mix(vec3(.02,.16,.42),vec3(.05,.36,.62),smoothstep(.1,.6,g)+h*.35);vec3 t=mix(vec3(.16,.40,.17),vec3(.76,.66,.42),smoothstep(.45,.65,h+.22*(1.-smoothstep(.15,.55,abs(abs(lat)-.42)))));t=mix(t,vec3(.95,.97,1.),smoothstep(1.02,1.2,abs(lat)+h*.25));c=mix(s,t,smoothstep(.4,.6,g));c=mix(c,vec3(.95,.97,1.),smoothstep(1.24,1.34,abs(lat)+h*.12));float cl=smoothstep(.50,.72,fbm3(p*vec3(3.4,5.6,3.4)+vec3(time*.012,0.,0.)));c=mix(c,vec3(1.),cl*.82);rimk=.85;rim=vec3(.35,.65,1.);}
 else if(k==4){float a=fbm3(p*3.),b=fbm3(p*10.);c=mix(vec3(.50,.22,.13),vec3(.90,.52,.31),a*.9+b*.35)+crater(p,6.)*.05;c=mix(c,vec3(.97,.95,.93),smoothstep(1.30,1.38,abs(lat)+b*.12));rimk=.25;rim=vec3(1.,.7,.5);}
 else if(k==5||k==6){float w=fbm3(vec3(p.x*2.6,p.y*10.,p.z*2.6)+time*.01)*.42;float y=p.y*(k==5?13.:10.)+w*2.2;float b=.5+.5*sin(y)+.25*sin(y*2.7+1.);vec3 u=k==5?vec3(.96,.88,.76):vec3(.96,.87,.67),d=k==5?vec3(.70,.43,.27):vec3(.78,.62,.40);c=mix(d,u,clamp(b,0.,1.));if(k==5){vec2 z=vec2(atan(sin(lon-1.25),cos(lon-1.25))*1.5,(lat+.36)*3.2);float r=length(z);c=mix(c,vec3(.78,.30,.20)+.12*sin(r*28.),smoothstep(.46,.32,r));}rimk=.18;rim=vec3(1.,.9,.75);}
 else if(k==7){c=mix(vec3(.55,.83,.87),vec3(.76,.95,.96),smoothstep(-1.,1.,p.y+fbm3(p*2.)*.3));rimk=.4;rim=vec3(.8,1.,1.);}
 else if(k==8){float w=fbm3(vec3(p.x*2.,p.y*7.,p.z*2.));c=mix(vec3(.12,.27,.72),vec3(.36,.58,.98),w*1.2);c+=smoothstep(.66,.82,fbm3(vec3(p.x*3.,p.y*16.,p.z*3.)))*.35;rimk=.5;rim=vec3(.5,.7,1.);}
 else if(k==13){float a=fbm3(p*4.),b=vn3(p*7.);c=mix(vec3(.92,.80,.35),vec3(.98,.94,.70),a*1.3);c=mix(c,vec3(.42,.24,.12),smoothstep(.72,.82,b));}
 else if(k==14){float a=fbm3(p*3.);float v=abs(sin(p.x*9.+a*9.))*abs(sin(p.y*7.-a*11.));c=mix(vec3(.66,.42,.30),vec3(.95,.93,.88),smoothstep(.02,.22,v));}
 else if(k==15){c=mix(vec3(.80,.55,.22),vec3(.95,.76,.42),fbm3(p*2.));rimk=.6;rim=vec3(1.,.75,.4);}
 else{vec3 q=p*4.+vec3(0.,time*.05,0.);float a=fbm3(q+fbm3(q*1.7+time*.04)*1.6);vec3 u=k==10?vec3(1.,.93,.55):k==11?vec3(.88,.95,1.):vec3(1.,.62,.36),d=k==10?vec3(1.,.46,.08):k==11?vec3(.35,.60,1.):vec3(.80,.13,.05);c=mix(d,u,smoothstep(.25,.75,a));float f=max(dot(N,normalize(e)),0.);c*=.78+.5*f;gl_FragColor=vec4(c,o);return;}
 float df=dot(N,sun);float s=smoothstep(-.14,.95,df);float f=pow(1.-max(dot(N,normalize(e)),0.),3.);
 vec3 r=c*(.10+1.05*s);if(k==3){float sp=pow(max(dot(reflect(-sun,N),normalize(e)),0.),30.);r+=vec3(1.,.95,.85)*sp*.18;}r+=rim*f*rimk*smoothstep(-.35,.5,df);gl_FragColor=vec4(r,o);}`;
const HALO_FS = `precision highp float;varying vec2 v;uniform vec3 c;uniform float o,ring;void main(){float d=length(v-.5)*2.;float a=ring>.5?smoothstep(.70,.735,d)*pow(max(0.,1.-(d-.72)/.28),2.6):pow(max(0.,1.-d),2.4);gl_FragColor=vec4(c,a*o);}`;
const RING_FS = `precision highp float;varying vec2 v;varying float rr;uniform float o;${NOISE}void main(){float r=rr;float b=.55+.45*vn(vec2(r*34.,1.))*vn(vec2(r*90.,4.))*1.8;float a=smoothstep(1.24,1.30,r)*(1.-smoothstep(2.18,2.26,r))*(1.-.85*smoothstep(1.92,1.94,r)*(1.-smoothstep(1.99,2.01,r)));gl_FragColor=vec4(vec3(.93,.83,.64)*b*1.15,a*b*o);}`;
const DISC_FS = `precision highp float;varying vec2 v;uniform float time,o,kind;${NOISE}void main(){vec2 p=(v-.5)*2.;if(kind<.5){p.y*=1.9;p=mat2(.94,-.34,.34,.94)*p;float r=length(p),a=atan(p.y,p.x);float s=cos(2.*(a+log(r+.02)*3.1)-time*.05);float n=fbm(p*7.+3.);float arm=smoothstep(.1,1.,s*.55+.55*n+.25);float d=exp(-r*2.3)*(1.-smoothstep(.85,1.,r));vec3 c=mix(vec3(.45,.55,1.),vec3(1.,.62,.72),n)*arm*d*1.9+vec3(1.,.88,.66)*exp(-r*r*34.)*1.3;c+=step(.982,h1(floor(p*90.)))*d*1.6;gl_FragColor=vec4(c,clamp(max(c.r,max(c.g,c.b)),0.,1.)*o);}
 else{float r=length(p);float hole=smoothstep(.36,.38,r);vec2 q=vec2(p.x,p.y*4.6);float d=length(q);float n=fbm(vec2(atan(q.y,q.x)*3.-time*.8,d*7.));float disc=smoothstep(.45,.55,d)*(1.-smoothstep(.75,1.,d))*(.6+.8*n);float lens=smoothstep(.375,.39,r)*exp(-(r-.385)*16.);vec3 c=mix(vec3(1.,.42,.10),vec3(1.,.93,.75),n)*(disc*step(p.y,.02)+disc*hole+lens*1.3)*(1.15-.5*p.x);float a=max(1.-hole,clamp(max(c.r,c.g),0.,1.));gl_FragColor=vec4(c*mix(1.,1.,hole),a*o);}}`;

const mat = (vs, fs, u, extra = {}) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), transparent: true, depthWrite: false, depthTest: false, ...extra });
const unit = new T.PlaneGeometry(1, 1), flat = new T.PlaneGeometry(1, 1);
const V3 = a => new T.Vector3(...a);

export class World {
  constructor(canvas, { calm = false, art = "./art/", mobile = false } = {}) {
    this.cv = canvas; this.calm = calm; this.art = art; this.things = []; this.pos = 0; this.vel = 0; this.goal = 0; this.auto = null; this.time = 0; this.px = 0; this.py = 0; this.tx = 0; this.ty = 0; this.kick = 0; this.slow = 0; this.frames = 0;
    this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.r.outputColorSpace = T.LinearSRGBColorSpace; this.r.sortObjects = true;
    this.maxDpr = mobile ? 2 : 2; this.dpr = Math.min(devicePixelRatio || 1, this.maxDpr);
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(26, 1, .05, 400);
    this.sky = new T.Mesh(new T.PlaneGeometry(2, 2), mat(`varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,1.,1.);}`, SKY_FS, { top: V3([0, 0, 0]), low: V3([0, 0, 0]), light: V3([1, 1, 1]), L: 0, time: 0, hor: .4, asp: 1, pan: 0, cloud: 0, stars: 0, bokeh: 0, gal: 0, go: 0 }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -100; this.scene.add(this.sky);
    const g = new T.CircleGeometry(90, 72); { // rings packed towards the middle, where the detail is
      const R = 46, N = 72, p = [0, 0, 0], ix = []; for (let i = 1; i <= R; i++) { const r = 90 * (i / R) ** 3; for (let a = 0; a < N; a++) { const t = a / N * Math.PI * 2; p.push(Math.cos(t) * r, Math.sin(t) * r, 0); } }
      for (let i = R - 2; i >= 0; i--) for (let a = 0; a < N; a++) { const q = 1 + i * N, b = (a + 1) % N; ix.push(q + a, q + b, q + N + a, q + b, q + N + b, q + N + a); }
      for (let a = 0; a < N; a++) ix.push(0, 1 + (a + 1) % N, 1 + a);
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(p), 3)); g.deleteAttribute("uv"); g.deleteAttribute("normal"); g.setIndex(ix);
    }
    this.ground = new T.Mesh(g, mat(GROUND_VS, GROUND_FS, { bend: 0, a: V3([0, 0, 0]), b: V3([0, 0, 0]), sky: V3([0, 0, 0]), light: V3([1, 1, 1]), f: 0, wood: 0, grass: 0, town: 0, sea: 0, alpha: 1, fog: .05, off: Array.from({ length: 8 }, () => new T.Vector2()), seed: [0, 0, 0, 0, 0, 0, 0, 0] }, { side: T.DoubleSide }));
    this.ground.frustumCulled = false; this.ground.renderOrder = -90; this.scene.add(this.ground);
    this.sun = new T.Vector3(-.62, .52, .58).normalize();
    this.land = this.#image("land"); this.land.wrapS = T.RepeatWrapping; this.land.generateMipmaps = false; this.land.minFilter = T.LinearFilter;
    this.ball = new T.SphereGeometry(1, 64, 48);
    // the Earth under your feet, once it is small enough to see whole
    this.home = this.#globe("earth"); this.home.g.children.forEach(m => { m.renderOrder = -80; }); this.scene.add(this.home.g);
    const n = 26, pv = new Float32Array(n * 3), vv = new Float32Array(n * 3), rr = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, s = .34 + .34 * ((i * 7) % 5) / 5; vv.set([Math.cos(a) * s, .03 + .09 * ((i * 3) % 4) / 4, Math.sin(a) * s * .5], i * 3); rr[i] = .5 + ((i * 5) % 7) / 7; }
    const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.BufferAttribute(pv, 3)); pg.setAttribute("vel", new T.BufferAttribute(vv, 3)); pg.setAttribute("r", new T.BufferAttribute(rr, 1));
    this.puff = new T.Points(pg, mat(PUFF_VS, PUFF_FS, { t: 9, sz: 40, c: V3([1, 1, 1]) })); this.puff.frustumCulled = false; this.puff.renderOrder = 60; this.scene.add(this.puff);
    this.frame = { x: .5, ground: .7, box: .4 }; this.view = { ...this.frame };
    this.resize();
  }

  // ── pictures ──
  #image(name) { // decoded off the main thread, then handed over; until then the thing is simply not drawn
    const t = new T.Texture(); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.colorSpace = T.NoColorSpace; t.anisotropy = 4;
    const im = new Image(); im.decoding = "async"; t.ready = new Promise(res => { im.onload = () => { t.image = im; t.w = im.naturalWidth; t.h = im.naturalHeight; t.needsUpdate = true; t.ok = true; res(true); }; im.onerror = () => { t.bad = true; res(false); }; }); const url = typeof this.art === "function" ? this.art(name) : this.art + name + ".webp";
    if (window.ART_BY_FETCH) fetch(url).then(r => (r.ok ? r.blob() : Promise.reject())).then(b => { im.src = URL.createObjectURL(b); }).catch(() => { im.src = url; }); else im.src = url; // the first way is for previews that run in a sandbox
    return t;
  }
  #tex = new Map();
  texture(name) { let t = this.#tex.get(name); if (!t) { if (this.#tex.size > 90) { const used = new Set(this.things.map(x => x.t && x.t.pic)); for (const [k, v] of this.#tex) if (!used.has(k)) { v.dispose(); this.#tex.delete(k); if (this.#tex.size < 60) break; } } t = this.#image(name); this.#tex.set(name, t); } return t; }
  preload(t) { if (t && t.pic[0] !== "*") this.texture(t.pic); }

  #globe(kind) {
    const g = new T.Group(), k = KIND[kind] ?? 17, star = k >= 10 && k <= 12, m = mat(GLOBE_VS, GLOBE_FS, { kind: k, time: 0, o: 1, land: this.land, sun: this.sun, spin: 0 }, { depthTest: true, depthWrite: true });
    const ball = new T.Mesh(this.ball, m); g.add(ball); const out = { g, ball, mats: [m] };
    const halo = (c, s, ring) => { const h = new T.Mesh(unit, mat(ITEM_VS, HALO_FS, { c: V3(c), o: 1, ring }, { blending: T.AdditiveBlending, depthTest: true })); h.scale.setScalar(s); h.position.z = star ? -1.2 : -.02; g.add(h); out.mats.push(h.material); out.halo = h; return h; };
    if (star) halo(k === 10 ? [1, .62, .22] : k === 11 ? [.45, .68, 1] : [1, .32, .14], 5.2, 0);
    if (k === 3 || k === 2 || k === 15) halo(k === 3 ? [.35, .65, 1] : [1, .8, .5], 2.78, 1);
    if (k === 6) { const rg = new T.RingGeometry(1.2, 2.3, 128, 1), r = new T.Mesh(rg, mat(`varying float rr;varying vec2 v;void main(){v=uv;rr=length(position.xy);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, RING_FS, { o: 1 }, { side: T.DoubleSide, depthTest: true })); r.rotation.set(-1.28, .12, 0); g.add(r); out.mats.push(r.material); out.wide = 2.3; }
    return out;
  }

  #make(t, s) { // one thing standing in the world
    const o = { t, s, g: new T.Group(), born: this.time, squash: 0, sv: 0, y: 0, yv: 0, lean: 0, lv: 0, a: 1, space: false };
    this.scene.add(o.g);
    if (t.pic[0] === "*") { const kind = t.pic.slice(1); o.space = true;
      if (kind === "galaxy" || kind === "hole") { const m = new T.Mesh(unit, mat(ITEM_VS, DISC_FS, { time: 0, o: 1, kind: kind === "hole" ? 1 : 0 })); o.disc = m; o.g.add(m); }
      else { o.globe = this.#globe(kind); o.g.add(o.globe.g); }
    } else {
      o.space = t.s > 2e7 || /comet|asteroid/.test(t.n) && t.s > 1e4;
      const tex = this.texture(t.pic); o.tex = tex;
      o.shadow = new T.Mesh(new T.PlaneGeometry(1, 1), mat(ITEM_VS, SHADOW_FS, { map: tex, o: .3, soft: 1 }, { side: T.DoubleSide }));
      o.blob = new T.Mesh(flat, mat(ITEM_VS, BLOB_FS, { o: .4 })); o.blob.rotation.x = -Math.PI / 2;
      o.mirror = new T.Mesh(unit, mat(ITEM_VS, ITEM_FS, { map: tex, tint: V3([1, 1, 1]), o: .2, night: 0, flip: 1, fresh: 0 }, { side: T.DoubleSide }));
      o.card = new T.Mesh(unit, mat(ITEM_VS, ITEM_FS, { map: tex, tint: V3([1, 1, 1]), o: 1, night: 0, flip: 0, fresh: 0 }));
      o.g.add(o.shadow, o.blob, o.mirror, o.card);
    }
    return o;
  }
  #drop(o) { o.g.traverse(m => { if (m.material) m.material.dispose(); if (m.geometry && m.geometry !== unit && m.geometry !== flat && m.geometry !== this.ball) m.geometry.dispose(); }); this.scene.remove(o.g); }
  wide(o) { return o.tex ? (o.tex.ok ? o.tex.w / Math.max(o.tex.w, o.tex.h) : .9) : o.globe && o.globe.wide || 1; }

  // ── the line of things ──
  start(t) { this.things.forEach(o => this.#drop(o)); if (this.ghost) this.#drop(this.ghost); this.ghost = null; this.things = [this.#make(t, t.s)]; this.pos = this.vel = this.goal = 0; this.auto = null; this.last = null; }
  add(t, s = t.s, { quiet = false, as } = {}) {
    const o = this.#make(t, s); o.as = as; this.things.push(o); this.goal = this.things.length - 1;
    if (!quiet && !this.calm) { o.y = .55; o.yv = 0; o.falling = true; o.lean = (Math.random() - .5) * .25; } if (quiet) { this.pos = this.goal; this.vel = 0; }
    return o;
  }
  // something too small: it shows up at its true size beside the current thing, then tumbles away
  peek(t) { if (this.calm) return; if (this.ghost) this.#drop(this.ghost); const o = this.#make(t, t.s); o.peek = this.time; this.ghost = o; }
  fly(seconds, done) { this.auto = { t: 0, T: this.calm ? .05 : seconds, done }; this.pos = 0; this.vel = 0; this.goal = this.things.length - 1; }
  skip() { if (this.auto) this.auto.t = this.auto.T; }
  tilt(x, y) { this.tx = clamp(x, -1, 1); this.ty = clamp(y, -1, 1); }
  look(f) { Object.assign(this.frame, f); }

  resize() { const w = this.w = this.cv.clientWidth || innerWidth, h = this.h = this.cv.clientHeight || innerHeight; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; }

  // centre of each thing along the line, in metres
  #xs() { const x = [0]; for (let i = 1; i < this.things.length; i++) { const a = this.things[i - 1], b = this.things[i]; x.push(x[i - 1] + a.s * this.wide(a) / 2 + b.s * this.wide(b) / 2 + b.s * (b.space ? .2 : .1)); } return x; }

  tick(dt) {
    this.time += dt; const n = this.things.length; if (!n) return;
    if (this.auto) { const A = this.auto; A.t += dt; const q = clamp(A.t / A.T, 0, 1), e = q < .5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2; const was = Math.round(this.pos); this.pos = e * (n - 1); const is = Math.round(this.pos); if (is !== was && this.onpass) this.onpass(is); if (q >= 1) { this.auto = null; this.vel = 0; A.done && A.done(); } }
    else if (this.calm) this.pos = this.goal; else { const w = this.pace || 8.5; let k = dt; while (k > 0) { const h = Math.min(.008, k); this.vel += (w * w * (this.goal - this.pos) - 2 * w * this.vel) * h; this.pos += this.vel * h; k -= h; } }
    const p = clamp(this.pos, 0, n - 1), i = Math.min(n - 1, Math.floor(p)), j = Math.min(n - 1, i + 1), f = p - i, A = this.things[i], B = this.things[j], xs = this.#xs();
    const S = Math.exp(lerp(Math.log(A.s), Math.log(B.s), f)), cx = i === j || A.s === B.s ? lerp(xs[i], xs[j], f) : xs[i] + (xs[j] - xs[i]) * (S - A.s) / (B.s - A.s), L = Math.log10(S); this.S = S; this.L = L;
    // framing glides, so the keyboard or a sheet never makes the scene jump
    const gl = this.calm ? 1 : 1 - Math.exp(-dt * 7); for (const k in this.view) this.view[k] += (this.frame[k] - this.view[k]) * gl;
    const v = this.view, W = this.w, H = this.h, boxPx = Math.max(60, v.box * H), pm = 1 - Math.exp(-dt * 4); this.px += (this.tx - this.px) * pm; this.py += (this.ty - this.py) * pm;
    const sway = this.calm ? 0 : 1, dist = H / (2 * Math.tan(this.cam.fov * Math.PI / 360) * boxPx), ox = (this.px * .16 + Math.sin(this.time * .23) * .03) * sway, oy = .5 + (this.py * .07 + Math.sin(this.time * .31) * .012) * sway;
    const c = this.cam; c.clearViewOffset(); c.position.set(ox * dist * .32, oy + dist * .085, dist); c.lookAt(0, .42, 0); c.far = 400; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const base = V3([0, 0, 0]).project(c), sx = (base.x * .5 + .5) * W, sy = (.5 - base.y * .5) * H; c.setViewOffset(W, H, sx - v.x * W, sy - v.ground * H, W, H); c.updateMatrixWorld();
    // light and weather
    const u = this.sky.material.uniforms, tmp = [0, 0, 0], top = mood(L, 1, [0, 0, 0]), low = mood(L, 2, [0, 0, 0]), ga = mood(L, 3, [0, 0, 0]), gb = mood(L, 4, [0, 0, 0]), li = mood(L, 5, tmp);
    u.top.value.set(...top); u.low.value.set(...low); u.light.value.set(...li); u.L.value = L; u.time.value = this.calm ? 0 : this.time; u.asp.value = W / H; u.pan.value = this.px * .4 + p * .35; u.go.value = L;
    u.cloud.value = step(.0, .9, L) * (1 - step(4.6, 5.5, L)); u.stars.value = Math.max(step(5.5, 6.7, L), .0); u.bokeh.value = step(-3.4, -2.4, L) * (1 - step(-.35, .3, L)) + (1 - step(-6, -4.4, L)) * .5; u.gal.value = step(12, 18, L) * .34 + step(7, 9, L) * .06;
    const bend = Math.min(S / (2 * EARTH), 4), ball = step(5.35, 5.95, L) * (1 - step(9.2, 9.9, L)); 
    let hy = -9; for (const q of [4, 8, 14, 22, 34, 50, 70, 89]) { const hd = new T.Vector3(0, -q * q * bend, -q).project(c); if (hd.z < 1 && hd.y > hy) hy = hd.y; } const hz = clamp(hy * .5 + .5, -.4, .98); u.hor.value = L > 6.3 ? lerp(hz, -.2, step(6.3, 7, L)) : hz;
    const G = this.ground.material.uniforms; this.ground.visible = L < 6.05; if (this.ground.visible) {
      const l2 = Math.log2(S), k0 = Math.floor(l2), fr = l2 - k0; G.f.value = fr; for (let q = 0; q < 8; q++) { const cell = 2 ** (k0 + q - 5); G.off.value[q].set((cx / cell) % 512, 0); G.seed.value[q] = ((k0 + q + 900) * 13) % 97; }
      G.a.value.set(...ga); G.b.value.set(...gb); G.light.value.set(...li); G.sky.value.set(...low); G.bend.value = bend; G.wood.value = step(-3.7, -3, L) * (1 - step(-.35, .25, L)); G.grass.value = step(-.2, .3, L) * (1 - step(1.7, 2.4, L)); G.town.value = step(2.2, 2.9, L) * (1 - step(4.1, 4.8, L)); G.sea.value = step(4.35, 5.05, L); G.alpha.value = 1 - step(5.7, 6.05, L); G.fog.value = lerp(.055, .03, step(1, 4, L)) * (1 - .4 * step(5, 5.8, L)); }
    // the Earth, seen whole
    const hm = this.home; hm.g.visible = ball > .001; if (hm.g.visible) { const Rv = EARTH / S; let a = -1; for (let q = 0; q < n; q++) if (!this.things[q].space) a = q; const ax = a < 0 ? xs[0] - this.things[0].s : xs[a]; hm.g.visible = !(this.things.some(o => o.t.n === "earth") ) || L < 6.9; hm.g.position.set((ax - cx) / S, -Rv, 0); hm.g.scale.setScalar(Rv); hm.ball.rotation.set(-.55, 1.1 + (this.calm ? 0 : this.time * .012), 0); hm.mats[0].uniforms.time.value = this.time; for (const m of hm.mats) m.uniforms.o.value = ball; hm.halo.quaternion.copy(c.quaternion); }
    // the things
    const night = step(5.6, 6.6, L), wood = G.wood.value, sh = (1 - step(5, 5.7, L));
    const each = (o, x, idx) => {
      const h = o.s / S, vis = h > .0025 && h < 60 && Math.abs(x) - h < 14 * Math.max(1, W / H); o.g.visible = vis; if (!vis) return;
      if (o.falling && (!o.tex || o.tex.ok || o.tex.bad)) { let k = dt; while (k > 0) { const q = Math.min(.006, k); o.yv -= 7.5 * q; o.y += o.yv * q; k -= q; if (o.y <= 0) { o.y = 0; o.sv = o.yv * 5.2; if (!o.landed) { o.landed = true; this.puff.material.uniforms.t.value = 0; this.puffAt = o; this.onland && this.onland(o); } if (Math.abs(o.yv) < .55) { o.falling = false; o.yv = 0; } else o.yv = -o.yv * .26; } } }
      if (!this.calm) { o.sv += (-190 * o.squash - 17 * o.sv) * dt; o.squash = clamp(o.squash + o.sv * dt, -.3, .3); o.lv += (-120 * o.lean - 11 * o.lv) * dt; o.lean += o.lv * dt; }
      const br = this.calm ? 0 : Math.sin(this.time * 1.7 + idx) * .006, qs = 1 + o.squash + br, qx = 1 - o.squash * .6 - br * .5, fr = clamp((this.time - o.born) * 2.4, 0, 1), op = o.a * clamp((h - .0025) / .01, 0, 1) * (this.tall ? clamp((this.tall + .6 - h) / .6, 0, 1) : 1); // tall: on the home screen, giants wait until they won't cover the title
      o.g.position.set(x, 0, 0); o.g.renderOrder = 0;
      if (o.card) {
        const t = o.tex, ok = !!t.ok; o.card.visible = o.shadow.visible = o.blob.visible = o.mirror.visible = ok; if (!ok) return; const m = Math.max(t.w, t.h), w = h * t.w / m * qx, hh = h * t.h / m * qs, y = o.y * h, lift = clamp(1 - o.y * 1.5, 0, 1);
        const fl = o.space && night > .5 ? .5 * h - hh / 2 + Math.sin(this.time * .6 + idx) * .012 * h : 0;
        o.card.scale.set(w, hh, 1); o.card.position.set(0, hh / 2 + y - .012 * h + fl, 0); o.card.rotation.z = o.lean + (o.rot || 0); o.card.renderOrder = 10 + idx; const cu = o.card.material.uniforms; cu.o.value = op; cu.tint.value.set(...li); cu.night.value = night; cu.fresh.value = o.falling ? .5 : clamp(1 - fr, 0, 1) * .5;
        o.blob.scale.set(w * 1.12, h * .20 + w * .10, 1); o.blob.position.set(.02 * h, .001, 0); o.blob.renderOrder = -50 + idx * .01; o.blob.material.uniforms.o.value = .55 * lift * sh * op;
        const pa = o.shadow.geometry.attributes.position, b = .55 * hh, sk = .42 * hh; pa.setXYZ(0, -w / 2 + sk, .002, -b); pa.setXYZ(1, w / 2 + sk, .002, -b); pa.setXYZ(2, -w / 2, .002, .01); pa.setXYZ(3, w / 2, .002, .01); pa.needsUpdate = true; o.shadow.renderOrder = -52 + idx * .01; o.shadow.material.uniforms.o.value = .34 * lift * sh * op; o.shadow.material.uniforms.soft.value = 1 + o.y * 4; o.shadow.position.x = y * .4;
        o.mirror.visible = wood > .02; o.mirror.scale.set(w, -hh * .9, 1); o.mirror.position.set(0, -hh * .45 - y, 0); o.mirror.renderOrder = -53; o.mirror.material.uniforms.o.value = .30 * wood * lift * op;
      } else {
        const bob = this.calm ? 0 : Math.sin(this.time * .6 + idx) * .012 * h; if (o.globe) { const R = h / 2; o.globe.g.position.set(0, R + o.y * h + bob, 0); o.globe.g.scale.setScalar(R * qx); o.globe.ball.rotation.set(.25, 2.2 + idx + this.time * .05, .12); if (o.globe.halo) o.globe.halo.quaternion.copy(c.quaternion); for (const m of o.globe.mats) { if (m.uniforms.time) m.uniforms.time.value = this.time; m.uniforms.o.value = op; } o.globe.g.children.forEach((m, q) => { m.renderOrder = 10 + idx + (m === o.globe.halo && !o.globe.wide ? -.5 : q * .1); }); }
        else { o.disc.scale.set(h * 1.9, h * 1.9, 1); o.disc.position.set(0, h / 2 + bob, 0); o.disc.renderOrder = 10 + idx; o.disc.material.uniforms.time.value = this.time; o.disc.material.uniforms.o.value = op; }
      }
    };
    this.things.forEach((o, q) => { o.x = (xs[q] - cx) / S; if (this.auto || q <= Math.ceil(p) + (this.calm ? 0 : 0)) each(o, o.x, q); else o.g.visible = q === n - 1 ? (each(o, o.x, q), o.g.visible) : false; });
    if (this.ghost) { const o = this.ghost, a = this.time - o.peek, h = o.s / S, x = .5 * this.wide(this.things[n - 1]) + h * .6 + .08; if (a > 1.35) { this.#drop(o); this.ghost = null; } else { o.y = a < .25 ? 0 : 0; o.rot = a > .75 ? (a - .75) ** 2 * -9 : Math.sin(a * 26) * .10 * Math.exp(-a * 3); o.a = 1 - step(1, 1.35, a); each(o, x + (a > .75 ? (a - .75) ** 2 * 2.4 : 0), 90); if (o.card) o.card.position.y -= a > .75 ? (a - .75) ** 2 * 2.4 : 0; } }
    const P = this.puff.material.uniforms; P.t.value += dt * 1.3; this.puff.visible = P.t.value < 1 && L < 5.6 && !!this.puffAt; if (this.puff.visible) { this.puff.position.set(this.puffAt.x, 0, .06); P.sz.value = boxPx * .10 * this.dpr * dist; P.c.value.set(...ga.map((q, z) => lerp(q, 1, .55))); }
    this.r.render(this.scene, c);
    // hand back where things are on screen, for the labels
    const mark = o => { const h = o.s / S, m = o.tex && o.tex.ok ? o.tex.h / Math.max(o.tex.w, o.tex.h) : 1, q = V3([o.x, h * m + (o.y || 0) * h, 0]).project(c), b = V3([o.x, 0, 0]).project(c); return { x: (q.x * .5 + .5) * W, y: (.5 - q.y * .5) * H, h: ((q.y - b.y) * .5) * H, w: this.wide(o) * h * boxPx }; };
    this.marks = []; for (let q = Math.max(0, i - 2); q <= j; q++) { const o = this.things[q]; if (o.g.visible) this.marks.push({ i: q, o, near: q === Math.round(p), a: q > i ? f : 1, ...mark(o) }); }
  }
  // lowers the resolution if this device can't keep up, and never raises it again
  watch(ms) { this.frames++; if (this.frames < 30) return; this.slow = this.slow * .96 + ms * .04; if (this.slow > 24 && this.dpr > 1 && this.frames > 90) { this.dpr = Math.max(1, this.dpr - .35); this.resize(); this.frames = 40; this.slow = 16; } }
}
