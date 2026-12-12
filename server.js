// WarLands v2 — خريطة العالم. الخادم هو المرجع الوحيد للمنطق.
const express=require('express'),http=require('http'),{Server}=require('socket.io');
const app=express();app.use(express.static(__dirname+'/public'));
app.get('/',(q,r)=>r.sendFile(__dirname+'/index.html'));
const srv=http.createServer(app),io=new Server(srv);
// ===== إعدادات قابلة للتعديل (الأسعار والدخل) =====
const CFG={W:96,H:48,EXP:150,START_MONEY:200000,BASE_INC:1000,TILE_INC:50,MINE_INC:3000,CITY_INC:1000,
 CLAIM:10000,TRAIN:5000,TOWER:40000,CITY:100000,MINE:150000,MISSILE:500000,NUKE:1500000,MCD:8,NCD:25,WIN:.4};
const{W,H}=CFG,rooms={},COLORS=['#e03b3b','#3b82e0','#3bb85a','#e8a21a','#a64be0','#17b5b5'];
// ===== خريطة العالم: مضلعات القارات (خط الطول، خط العرض) تُرسم على شبكة =====
const POLY=[
[[-168,66],[-141,70],[-110,73],[-85,70],[-64,60],[-56,52],[-66,44],[-75,38],[-81,31],[-80,25],[-90,30],[-97,27],[-97,19],[-90,21],[-87,16],[-83,9],[-77,8],[-85,11],[-92,15],[-105,20],[-110,24],[-115,30],[-123,38],[-125,48],[-135,58],[-150,60],[-165,60]],
[[-77,8],[-72,12],[-62,10],[-52,5],[-35,-5],[-39,-15],[-48,-26],[-58,-38],[-66,-46],[-69,-54],[-74,-50],[-73,-37],[-71,-18],[-81,-5],[-79,2]],
[[-17,21],[-10,30],[-6,36],[10,37],[32,31],[34,28],[43,12],[51,12],[40,-3],[40,-15],[35,-24],[27,-34],[18,-34],[12,-17],[9,-1],[9,4],[-8,4],[-17,14]],
[[-9,37],[-9,43],[-1,46],[-4,48],[3,51],[8,54],[10,57],[5,60],[5,62],[15,69],[28,71],[45,68],[60,70],[80,73],[105,77],[130,71],[160,70],[180,68],[180,65],[165,60],[156,51],[142,52],[140,47],[132,43],[127,39],[129,35],[122,40],[121,31],[119,24],[108,21],[106,10],[100,13],[100,3],[104,1],[98,8],[94,17],[88,22],[80,15],[77,8],[73,17],[67,24],[57,25],[56,26],[59,22],[52,16],[43,12.5],[39,21],[35,28],[34,31],[36,36],[30,36],[26,38],[26,41],[22,37],[19,42],[14,45],[8,44],[3,43],[-1,38],[-5,36]],
[[114,-22],[122,-18],[131,-12],[137,-12],[142,-11],[146,-19],[153,-26],[150,-37],[141,-38],[130,-32],[115,-34]],
[[-5,50],[1,51],[-2,57],[-6,58]],[[131,33],[141,38],[145,44],[141,45],[139,40],[132,35]],
[[-55,60],[-45,60],[-20,70],[-20,82],[-60,82],[-70,76]],[[44,-25],[50,-15],[49,-12],[43,-17]]];
const pip=(x,y,p)=>{let c=0;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[d,e]=p[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c;}return c;};
const contOf=(x,y)=>POLY.findIndex(p=>pip(x,y,p));
// [الاسم, مركز الدولة (طول,عرض), الوزن, العاصمة, طول العاصمة, عرض العاصمة]
const COUNTRIES=[["كندا",-100,58,3.2,"أوتاوا",-75.7,45.4],["أمريكا",-98,39,2.2,"واشنطن",-77,38.9],["المكسيك",-102,24,1.4,"مكسيكو سيتي",-99.1,19.4],
["كولومبيا",-73,4,1.2,"بوغوتا",-74,4.7],["البرازيل",-53,-10,3,"برازيليا",-47.9,-15.8],["بيرو",-75,-10,1.2,"ليما",-77,-12],["الأرجنتين",-65,-35,2,"بوينس آيرس",-58.4,-34.6],
["تشيلي",-71,-33,.5,"سانتياغو",-70.7,-33.4],["غرينلاند",-40,72,2,"نوك",-51.7,64.2],["بريطانيا",-2,54,1,"لندن",-.1,51.5],["فرنسا",2,46.5,1,"باريس",2.35,48.9],
["إسبانيا",-3.5,40,1,"مدريد",-3.7,40.4],["ألمانيا",10,51,.9,"برلين",13.4,52.5],["إيطاليا",12.5,42.5,.8,"روما",12.5,41.9],["أوكرانيا",31,49,1.2,"كييف",30.5,50.4],
["النرويج",10,62,1.2,"أوسلو",10.7,59.9],["السويد",16,63,1,"ستوكهولم",18,59.3],["روسيا",90,62,5,"موسكو",37.6,55.8],["تركيا",34,39,1.2,"أنقرة",32.9,39.9],
["سوريا",38,35,.7,"دمشق",36.3,33.5],["العراق",44,33,.9,"بغداد",44.4,33.3],["الأردن",36.5,31,.5,"عمّان",35.9,31.95],["السعودية",45,24,2,"الرياض",46.7,24.7],
["إيران",54,32,1.5,"طهران",51.4,35.7],["مصر",30,26.5,1.3,"القاهرة",31.2,30],["المغرب",-6,32,.8,"الرباط",-6.8,34],["الجزائر",3,28,1.8,"الجزائر",3,36.7],
["ليبيا",17,27,1.5,"طرابلس",13.2,32.9],["السودان",30,15,1.5,"الخرطوم",32.5,15.6],["إثيوبيا",40,8,1.1,"أديس أبابا",38.7,9],["نيجيريا",8,9,1,"أبوجا",7.5,9],
["مالي",-3,17,1.5,"باماكو",-8,12.6],["الكونغو",23,-3,2,"كينشاسا",15.3,-4.3],["أنغولا",17,-12,1.2,"لواندا",13.2,-8.8],["جنوب أفريقيا",24,-29,1.3,"بريتوريا",28.2,-25.7],
["كازاخستان",67,48,1.6,"أستانا",71.4,51.2],["باكستان",69,29,1,"إسلام آباد",73,33.7],["الهند",79,22,2,"نيودلهي",77.2,28.6],["الصين",104,35,3,"بكين",116.4,39.9],
["منغوليا",103,46.5,1.3,"أولان باتور",106.9,47.9],["اليابان",138,37,.8,"طوكيو",139.7,35.7],["تايلاند",101,15,.9,"بانكوك",100.5,13.8],["أستراليا",134,-25,3,"كانبيرا",149.1,-35.3]];
function genWorld(){const T=Array(W*H).fill(3),C=Array(W*H).fill(-1),ph=Array.from({length:4},()=>Math.random()*6.28);
 const cn=COUNTRIES.map(([n,cx,cy,w,cap,lo,la])=>{const a=contOf(cx,cy);return{n,cx,cy,w,cap,cell:[Math.min(W-1,Math.floor((lo+180)/360*W)),Math.floor((90-la)/180*H)],cont:a>=0?a:contOf(lo,la)}});
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const lo=-180+(x+.5)*360/W,la=90-(y+.5)*180/H;if(la<-58)continue;const k=contOf(lo,la);if(k<0)continue;
  const i=y*W+x,e=Math.sin(x*.9+ph[0])*Math.sin(y*1.1+ph[1])+Math.sin((x+y)*.45+ph[2]),m=Math.sin(x*.7+y*.5+ph[3]);
  T[i]=e>1.1?2:m>.55?1:0;let b=-1,bd=1e9;
  cn.forEach((c,q)=>{if(c.cont!==k)return;const d=Math.hypot((lo-c.cx)*Math.cos(la*Math.PI/180),la-c.cy)/c.w;if(d<bd){bd=d;b=q}});C[i]=b;}
 cn.forEach((c,q)=>{const i=c.cell[1]*W+c.cell[0];T[i]=0;C[i]=q;});
 return{T,C,countries:cn.map(c=>({n:c.n,cap:c.cap,cell:c.cell}))};}
const WORLD=genWorld();
// ===== الغرف =====
const ok=(x,y)=>x>=0&&y>=0&&x<W&&y<H,dist=(a,b,c,d)=>Math.abs(a-c)+Math.abs(b-d);
const nb=(x,y)=>[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[x+a,y+b]).filter(([a,b])=>ok(a,b));
const fxe=(r,e)=>io.to(r.code).emit('fx',e);
function newRoom(){let c;do c=Math.random().toString(36).slice(2,6).toUpperCase();while(rooms[c]);
 return rooms[c]={code:c,players:[],phase:'lobby',time:0,winner:-1};}
const cnt=(r,k,b)=>{let c=0;for(let i=0;i<W*H;i++)if(r.O[i]===k&&r.B[i]===b)c++;return c};
const rangeOf=(r,k)=>cnt(r,k,'city')>0?2:1;
function setup(r){const n=W*H;r.O=Array(n).fill(-1);r.B=Array(n).fill('');r.N=Array(n).fill(0);r.F=Array(n).fill(0);
 r.players.forEach((p,k)=>{p.m=CFG.START_MONEY;p.alive=true;p.cdm=p.cdn=0;p.inc=0;const[cx,cy]=WORLD.countries[p.c].cell;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const x=cx+dx,y=cy+dy;if(!ok(x,y))continue;const i=y*W+x;if(WORLD.T[i]!==3&&r.O[i]<0)r.O[i]=k;}
  const c=cy*W+cx;r.O[c]=k;r.B[c]='base';r.N[c]=10;});
 r.phase='expand';r.time=CFG.EXP;r.iv=setInterval(()=>tick(r),1000);}
function chk(r){r.players.forEach((p,k)=>{if(p.alive&&!r.O.some((o,i)=>o===k&&r.B[i]==='base')){p.alive=false;r.O=r.O.map(o=>o===k?-1:o);}});}
function tick(r){r.time=r.phase==='expand'?r.time-1:r.time+1;
 if(r.phase==='expand'&&r.time<=0){r.phase='war';r.time=0;}
 r.players.forEach((p,k)=>{if(!p.alive)return;let t=0,mi=0,ci=0;
  for(let i=0;i<W*H;i++)if(r.O[i]===k){t++;if(r.B[i]==='mine')mi++;if(r.B[i]==='city'){ci++;r.N[i]=Math.min(80,r.N[i]+1);}}
  p.inc=CFG.BASE_INC+CFG.TILE_INC*t+CFG.MINE_INC*mi+CFG.CITY_INC*ci;p.m+=p.inc;});
 win(r);send(r);}
function win(r){if(r.phase==='end'||r.players.length<2)return;
 let land=0;for(let i=0;i<W*H;i++)if(WORLD.T[i]!==3)land++;const al=r.players.filter(p=>p.alive);
 r.players.forEach((p,k)=>{const c=r.O.filter(o=>o===k).length;
  if(p.alive&&(al.length===1||c/land>=CFG.WIN)){r.phase='end';r.winner=k;clearInterval(r.iv);}});}
function send(r){const d=[];if(r.O)for(let i=0;i<W*H;i++)if(r.O[i]>=0||r.N[i]||r.B[i]||r.F[i])d.push([i,r.O[i],r.B[i],r.N[i],r.F[i]]);
 const now=Date.now(),base={code:r.code,phase:r.phase,time:r.time,winner:r.winner,d,
  players:r.players.map(p=>({name:p.name,color:p.color,ready:p.ready,c:p.c,cap:p.cap,m:Math.floor(p.m||0),inc:p.inc||0,alive:p.alive!==false,
   cdm:Math.max(0,Math.ceil(((p.cdm||0)-now)/1000)),cdn:Math.max(0,Math.ceil(((p.cdn||0)-now)/1000))}))};
 r.players.forEach((p,i)=>io.to(p.id).emit('state',{...base,me:i}));}
const pay=(p,c)=>{if(p.m<c)return false;p.m-=c;return true};
function act(r,k,a){const p=r.players[k];if(!p.alive||!['expand','war'].includes(r.phase))return 'لا يمكن الآن';
 const{x,y}=a,ty=a.type;if(!ok(x,y))return;const i=y*W+x,t=WORLD.T[i],R=rangeOf(r,k);
 if(ty==='claim'){if(r.O[i]!==-1||t===3)return 'اختر أرضاً محايدة';
  let near=false;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++)if(Math.abs(dx)+Math.abs(dy)<=R&&ok(x+dx,y+dy)&&r.O[(y+dy)*W+x+dx]===k)near=true;
  if(!near)return 'يجب أن تكون قريبة من أرضك';if(!pay(p,CFG.CLAIM))return 'المال غير كافٍ';r.O[i]=k;fxe(r,{t:'b',to:[x,y],c:p.color});}
 else if(ty==='build'){const cost={city:CFG.CITY,mine:CFG.MINE,tower:CFG.TOWER}[a.b];
  if(!cost||r.O[i]!==k||r.B[i]||t===3)return 'ابنِ على أرض تملكها وفارغة';if(!pay(p,cost))return 'المال غير كافٍ';r.B[i]=a.b;
  if(a.b==='city')for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy;if(ok(u,v)&&WORLD.T[v*W+u]!==3&&r.O[v*W+u]<0)r.O[v*W+u]=k;}
  fxe(r,{t:'b',to:[x,y],c:p.color});}
 else if(ty==='train'){if(r.O[i]!==k||!['base','city'].includes(r.B[i]))return 'التدريب في العاصمة أو المدينة';
  if(!pay(p,CFG.TRAIN))return 'المال غير كافٍ';r.N[i]=Math.min(80,r.N[i]+5);}
 else if(ty==='fort'){if(r.O[i]!==k)return;r.F[i]=r.F[i]?0:1;}
 else if(ty==='move'){const{tx,ty:uy}=a;if(!ok(tx,uy)||r.O[i]!==k||r.N[i]<2)return;const d=dist(x,y,tx,uy);if(d<1||d>R)return 'خارج المدى';
  const j=uy*W+tx,send=r.N[i]-1,s=a.s||'adv';if(WORLD.T[j]===3)return 'هذا ماء';
  if(r.O[j]===k){r.N[j]+=send;r.N[i]=1;}
  else if(r.phase==='expand')return 'الهجوم يبدأ في مرحلة الحرب';
  else if(r.O[j]===-1){r.O[j]=k;r.N[j]=send;r.F[j]=0;r.N[i]=1;}
  else{const m=r.N[j],bj=r.B[j],boost=1+Math.min(.6,.15*cnt(r,k,'city'));let A=send*boost*(s==='raid'?.8:1);
   if(s==='siege'&&(bj==='tower'||bj==='base'))A*=1.5;
   if(s==='flank'&&nb(tx,uy).some(([u,v])=>(u!==x||v!==y)&&r.O[v*W+u]===k&&r.N[v*W+u]>=3))A*=1.3;
   const D=m*[1,1.25,1.5][WORLD.T[j]]*(bj==='tower'?1.6:bj==='base'?1.3:1)*(r.F[j]?1.5:1);
   const aL=Math.min(send,Math.ceil(D*.8)),dL=Math.min(m,Math.ceil(A*.8)),surv=send-aL,v=r.players[r.O[j]];
   r.N[i]=1;r.N[j]=m-dL;
   if(s==='raid'&&surv>0){const st=Math.min(v.m*.15,150000);v.m-=st;p.m+=st;}
   if(r.N[j]<=0&&surv>0){r.O[j]=k;r.N[j]=surv;r.F[j]=0;chk(r);}else r.N[i]+=surv;
   fxe(r,{t:'b',to:[tx,uy],c:'#ff5533'});}}
 else if(ty==='missile'||ty==='nuke'){if(r.phase!=='war')return 'الصواريخ في مرحلة الحرب فقط';if(t===3)return 'اختر يابسة';
  const nk=ty==='nuke',cd=nk?'cdn':'cdm';if(Date.now()<p[cd])return 'السلاح قيد إعادة التحميل';
  if(!pay(p,nk?CFG.NUKE:CFG.MISSILE))return 'المال غير كافٍ';p[cd]=Date.now()+(nk?CFG.NCD:CFG.MCD)*1000;
  const f=r.O.findIndex((o,q)=>o===k&&r.B[q]==='base');
  for(let yy=y-3;yy<=y+3;yy++)for(let xx=x-3;xx<=x+3;xx++){if(!ok(xx,yy))continue;const d=Math.hypot(xx-x,yy-y),j=yy*W+xx;
   if(nk&&d<=2.3){r.N[j]=0;r.F[j]=0;if(r.B[j]!=='base'){r.B[j]='';r.O[j]=-1;}}
   else if(!nk&&d<=1.5)r.N[j]=Math.floor(r.N[j]*.3);}
  chk(r);fxe(r,{t:nk?'n':'m',from:[f%W,Math.floor(f/W)],to:[x,y],c:p.color});}
 send(r);}
io.on('connection',s=>{let r=null;
 s.emit('world',{W,H,T:WORLD.T,C:WORLD.C,countries:WORLD.countries,cfg:CFG});
 const join=(code,name,color,cb)=>{r=rooms[code];if(!r)return cb({err:'الغرفة غير موجودة'});
  if(r.phase!=='lobby')return cb({err:'اللعبة بدأت'});if(r.players.length>=6)return cb({err:'الغرفة ممتلئة'});
  const used=r.players.map(p=>p.color);color=used.includes(color)?COLORS.find(c=>!used.includes(c)):color;
  const taken=r.players.map(p=>p.c),n=WORLD.countries.length,st=WORLD.countries.findIndex(c=>c.n==='الأردن');let c=st;while(taken.includes(c))c=(c+1)%n;
  r.players.push({id:s.id,name:(name||'لاعب').slice(0,14),color,ready:false,c,cap:WORLD.countries[c].cap});s.join(code);cb({code});send(r);};
 s.on('create',(d,cb)=>{const n=newRoom();join(n.code,d.name,d.color,cb);});
 s.on('join',(d,cb)=>join((d.code||'').toUpperCase(),d.name,d.color,cb));
 s.on('pick',d=>{if(!r||r.phase!=='lobby')return;const p=r.players.find(p=>p.id===s.id),c=+d.c;
  if(!WORLD.countries[c]||r.players.some(q=>q!==p&&q.c===c))return s.emit('msg','هذه الدولة محجوزة');
  p.c=c;p.cap=String(d.cap||WORLD.countries[c].cap).slice(0,16);send(r);});
 s.on('ready',()=>{if(!r||r.phase!=='lobby')return;const p=r.players.find(p=>p.id===s.id);p.ready=!p.ready;send(r);});
 s.on('start',()=>{if(!r||r.phase!=='lobby'||r.players[0].id!==s.id)return;
  if(!r.players.slice(1).every(p=>p.ready))return s.emit('msg','ليس الجميع جاهزاً');setup(r);send(r);});
 s.on('skip',()=>{if(r&&r.phase==='expand'&&r.players[0].id===s.id)r.time=1;});
 s.on('act',a=>{if(!r||!r.O)return;const k=r.players.findIndex(p=>p.id===s.id);if(k<0)return;const e=act(r,k,a||{});if(e)s.emit('msg',e);});
 s.on('disconnect',()=>{if(!r)return;if(r.phase==='lobby'){r.players=r.players.filter(p=>p.id!==s.id);
  if(!r.players.length)delete rooms[r.code];else send(r);}
  else if(!r.players.some(p=>io.sockets.sockets.has(p.id))){clearInterval(r.iv);delete rooms[r.code];}});
});
srv.listen(process.env.PORT||3000,()=>console.log('WarLands on http://localhost:'+(process.env.PORT||3000)));
