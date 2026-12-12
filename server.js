const express=require('express'),http=require('http'),{Server}=require('socket.io');
const app=express();app.use(express.static(__dirname+'/public'));
app.get('/',(q,r)=>r.sendFile(__dirname+'/index.html'));
const srv=http.createServer(app),io=new Server(srv);
const W=44,H=30,EXP=150,rooms={};
const ok=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
const adj=(a,b,c,d)=>Math.abs(a-c)+Math.abs(b-d)===1;
const STARTS=[[6,5],[37,24],[37,5],[6,24],[22,3],[22,26]];
const COLORS=['#e03b3b','#3b82e0','#3bb85a','#e8a21a','#a64be0','#17b5b5'];
const BUILD={farm:[30,0,0,0],lumber:[30,0,0,1],mine:[40,0,0,2],tower:[60,0,20,-1],barracks:[50,0,20,-1]};
function genMap(){const a=Array.from({length:6},()=>Math.random()*6.28),t=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const e=Math.sin(x*.21+a[0])+Math.sin(y*.27+a[1])+Math.sin((x+y)*.13+a[2])+Math.sin((x-y)*.17+a[3]);
  const m=Math.sin(x*.33+a[4])+Math.sin(y*.29+a[5]);
  t.push(e<-1.6?3:e>1.9?2:m>.7?1:0);}
 return t;}
function newRoom(){let c;do c=Math.random().toString(36).slice(2,6).toUpperCase();while(rooms[c]);
 return rooms[c]={code:c,players:[],phase:'lobby',time:0,winner:-1};}
function setup(r){const n=W*H;r.T=genMap();r.O=Array(n).fill(-1);r.B=Array(n).fill('');r.N=Array(n).fill(0);r.F=Array(n).fill(0);
 r.players.forEach((p,k)=>{const[sx,sy]=STARTS[k];p.f=100;p.w=100;p.g=50;p.alive=true;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const i=(sy+dy)*W+sx+dx;r.T[i]=0;r.O[i]=k;}
  const c=sy*W+sx;r.B[c]='base';r.N[c]=10;});
 r.phase='expand';r.time=EXP;r.iv=setInterval(()=>tick(r),1000);}
function tick(r){
 r.time=r.phase==='expand'?r.time-1:r.time+1;
 if(r.phase==='expand'&&r.time<=0){r.phase='war';r.time=0;}
 r.players.forEach((p,k)=>{if(!p.alive)return;let tr=0;
  for(let i=0;i<W*H;i++)if(r.O[i]===k){tr+=r.N[i];const b=r.B[i];
   p.f+=(r.T[i]===0?.3:0)+(b==='farm'?4:0)+(b==='base'?3:0);
   p.w+=(r.T[i]===1?.3:0)+(b==='lumber'?4:0)+(b==='base'?3:0);
   p.g+=(b==='mine'?4:0)+(b==='base'?2:0);}
  p.f=Math.max(0,p.f-tr/25);});
 win(r);send(r);}
function win(r){if(r.phase==='lobby'||r.phase==='end')return;
 const land=W*H-r.T.filter(t=>t===3).length,alive=r.players.filter(p=>p.alive);
 for(let k=0;k<r.players.length;k++){const c=r.O.filter(o=>o===k).length;
  if(r.players.length>1&&(alive.length===1&&r.players[k].alive||c/land>=.6)){r.phase='end';r.winner=k;clearInterval(r.iv);return;}}}
function send(r){const base={code:r.code,phase:r.phase,time:r.time,winner:r.winner,W,H,T:r.T,O:r.O,B:r.B,N:r.N,F:r.F,
 players:r.players.map(p=>({name:p.name,color:p.color,ready:p.ready,f:p.f|0,w:p.w|0,g:p.g|0,alive:p.alive!==false}))};
 r.players.forEach((p,i)=>io.to(p.id).emit('state',{...base,me:i}));}
function pay(p,f,w,g){if(p.f<f||p.w<w||p.g<g)return false;p.f-=f;p.w-=w;p.g-=g;return true;}
const nbr=(x,y)=>[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[x+a,y+b]).filter(([a,b])=>ok(a,b));
function act(r,k,a){const p=r.players[k];if(!p.alive||!['expand','war'].includes(r.phase))return 'لا يمكن الآن';
 const{x,y}=a;if(!ok(x,y))return;const i=y*W+x,t=r.T[i];
 if(a.type==='claim'){if(r.O[i]!==-1||t===3||!nbr(x,y).some(([u,v])=>r.O[v*W+u]===k))return 'يجب أن تجاور أرضك';
  const c=[[10,0],[10,10],[15,20]][t];if(!pay(p,c[0],c[1],0))return 'موارد غير كافية';r.O[i]=k;}
 else if(a.type==='build'){const b=BUILD[a.b];if(!b||r.O[i]!==k||r.B[i])return 'لا يمكن البناء هنا';
  if(b[3]>=0&&t!==b[3])return 'تضاريس غير مناسبة';if(!pay(p,0,b[0],b[2]))return 'موارد غير كافية';r.B[i]=a.b;}
 else if(a.type==='train'){if(r.O[i]!==k||!['base','barracks'].includes(r.B[i]))return 'التدريب في القاعدة/الثكنة فقط';
  if(!pay(p,25,0,10))return 'موارد غير كافية';r.N[i]+=5;}
 else if(a.type==='fort'){if(r.O[i]!==k)return;r.F[i]=r.F[i]?0:1;}
 else if(a.type==='move'){const{tx,ty}=a;if(!ok(tx,ty)||!adj(x,y,tx,ty)||r.O[i]!==k||r.N[i]<2)return;
  const j=ty*W+tx,send=r.N[i]-1,s=a.s||'adv';if(r.T[j]===3)return 'ماء';
  if(r.O[j]===k){r.N[j]+=send;r.N[i]=1;}
  else if(r.phase==='expand')return 'الهجوم يبدأ في مرحلة الحرب';
  else if(r.O[j]===-1){r.O[j]=k;r.N[j]=send;r.F[j]=0;r.N[i]=1;}
  else{const m=r.N[j],bj=r.B[j];let A=send*(s==='raid'?.8:1);
   if(s==='siege'&&(bj==='tower'||bj==='base'))A*=1.5;
   if(s==='flank'&&nbr(tx,ty).some(([u,v])=>(u!==x||v!==y)&&r.O[v*W+u]===k&&r.N[v*W+u]>=3))A*=1.3;
   const D=m*[1,1.25,1.5][r.T[j]]*(bj==='tower'?1.6:bj==='base'?1.3:1)*(r.F[j]?1.5:1);
   const aL=Math.min(send,Math.ceil(D*.8)),dL=Math.min(m,Math.ceil(A*.8)),surv=send-aL,v=r.players[r.O[j]];
   r.N[i]=1;r.N[j]=m-dL;
   if(s==='raid'&&surv>0){const st=Math.min(v.f*.2,60);v.f-=st;p.f+=st;const sg=Math.min(v.g*.2,30);v.g-=sg;p.g+=sg;}
   if(r.N[j]<=0&&surv>0){const old=r.O[j];r.O[j]=k;r.N[j]=surv;r.F[j]=0;
    if(!r.O.some((o,q)=>o===old&&r.B[q]==='base')){v.alive=false;r.O=r.O.map(o=>o===old?-1:o);}}
   else r.N[i]+=surv;}}
 send(r);}
io.on('connection',s=>{let r=null;
 const join=(code,name,color,cb)=>{r=rooms[code];if(!r)return cb({err:'الغرفة غير موجودة'});
  if(r.phase!=='lobby')return cb({err:'اللعبة بدأت'});if(r.players.length>=6)return cb({err:'الغرفة ممتلئة'});
  const used=r.players.map(p=>p.color);color=used.includes(color)?COLORS.find(c=>!used.includes(c)):color;
  r.players.push({id:s.id,name:(name||'لاعب').slice(0,14),color,ready:false});s.join(code);
  r.phase='lobby';cb({code});send(r);};
 s.on('create',(d,cb)=>{const n=newRoom();join(n.code,d.name,d.color,cb);});
 s.on('join',(d,cb)=>join((d.code||'').toUpperCase(),d.name,d.color,cb));
 s.on('ready',()=>{if(!r||r.phase!=='lobby')return;const p=r.players.find(p=>p.id===s.id);p.ready=!p.ready;send(r);});
 s.on('start',()=>{if(!r||r.phase!=='lobby'||r.players[0].id!==s.id)return;
  if(!r.players.slice(1).every(p=>p.ready))return s.emit('msg','ليس الجميع جاهزاً');setup(r);send(r);});
 s.on('skip',()=>{if(r&&r.phase==='expand'&&r.players[0].id===s.id){r.time=1;}});
 s.on('act',a=>{if(!r)return;const k=r.players.findIndex(p=>p.id===s.id);if(k<0)return;const e=act(r,k,a||{});if(e)s.emit('msg',e);});
 s.on('disconnect',()=>{if(!r)return;if(r.phase==='lobby'){r.players=r.players.filter(p=>p.id!==s.id);
  if(!r.players.length)delete rooms[r.code];else send(r);}
  else if(!r.players.some(p=>io.sockets.sockets.has(p.id))){clearInterval(r.iv);delete rooms[r.code];}});
});
srv.listen(process.env.PORT||3000,()=>console.log('WarLands on http://localhost:'+(process.env.PORT||3000)));
