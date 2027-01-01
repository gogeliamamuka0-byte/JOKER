const http=require('http'),fs=require('fs'),crypto=require('crypto');
const SUITS=['♠','♥','♦','♣'],DEALS=[1,2,3,4,5,6,7,8,9,9,9,9,8,7,6,5,4,3,2,1,9,9,9,9];
const GRACE=60000,BANS=[15,60,1440],rooms={};
let bans={};try{bans=JSON.parse(fs.readFileSync('bans.json'))}catch{}
const ban=id=>{const b=bans[id]||{n:0};b.until=Date.now()+BANS[Math.min(b.n,2)]*60000;b.n++;bans[id]=b;fs.writeFileSync('bans.json',JSON.stringify(bans))};
const J=c=>c.r===99;
function deck(){const d=[];SUITS.forEach((s,i)=>{for(let r=(i==1||i==2)?6:7;r<=14;r++)d.push({s,r})});d.push({s:'J',r:99},{s:'J',r:99});
 for(let i=35;i>0;i--){const j=crypto.randomInt(i+1);[d[i],d[j]]=[d[j],d[i]]}return d}
const sort=h=>h.sort((a,b)=>(a.s+'').localeCompare(b.s)||a.r-b.r);
function deal(g){const n=DEALS[g.k],d=deck(),first=(g.k+1)%4;g.hands=[0,1,2,3].map(()=>[]);
 for(let i=0;i<n*4;i++)g.hands[(first+i)%4].push(d.pop());
 g.bids=[null,null,null,null];g.took=[0,0,0,0];g.table=[];g.turn=first;
 if(n==9){g.trump=null;g.phase='trump'}else{const t=d.pop();g.trump=J(t)?null:t.s;g.phase='bid'}
 g.hands.forEach(sort)}
function legal(g,p){const h=g.hands[p];if(!g.table.length)return h.map((_,i)=>i);
 const f=g.table[0],lead=J(f.c)?f.suit:f.c.s;let ok=h.map((c,i)=>i).filter(i=>h[i].s===lead);
 if(ok.length&&J(f.c)&&f.mode==='high'){const m=Math.max(...ok.map(i=>h[i].r));ok=ok.filter(i=>h[i].r===m)}
 if(!ok.length)ok=h.map((c,i)=>i).filter(i=>h[i].s===g.trump);
 if(!ok.length)return h.map((_,i)=>i);
 return [...new Set([...ok,...h.map((c,i)=>i).filter(i=>J(h[i]))])]}
function winner(g){const t=g.table,f=t[0],lead=J(f.c)?f.suit:f.c.s;
 const jok=t.filter((x,i)=>i&&J(x.c)&&x.mode==='take').pop();if(jok)return jok.p;
 const tr=t.filter(x=>x.c.s===g.trump),top=a=>a.sort((x,y)=>y.c.r-x.c.r)[0].p;
 if(J(f.c)&&f.mode==='high')return g.trump&&lead!==g.trump&&tr.length?top(tr):f.p;
 if(tr.length)return top(tr);
 const a=t.filter(x=>x.c.s===lead);return a.length?top(a):f.p}
function score(r){const g=r.g,n=DEALS[g.k];
 const row=g.bids.map((b,p)=>{const t=g.took[p];return b===t?(b===n?100*n:50*(b+1)):(b>0&&!t?-r.khisht:10*t)});
 g.rows.push(row);g.met.push(g.bids.map((b,p)=>b===g.took[p]));
 if([7,11,19,23].includes(g.k)){const from=[0,8,12,20][[7,11,19,23].indexOf(g.k)];
  const own=[0,1,2,3].map(p=>g.met.slice(from).every(m=>m[p]));
  const prem=own.map((v,p)=>r.pairs?v&&own[(p+2)%4]:v);
  const best=p=>Math.max(0,...g.rows.slice(from,-1).map(x=>x[p])),add=[0,0,0,0];
  prem.forEach((v,p)=>{if(!v)return;add[p]+=best(p);const q=[3,2,1].map(d=>(p+d)%4).find(q=>!prem[q]);if(q!==undefined)add[q]-=best(q)});
  if(add.some(x=>x))g.rows.push(add)}
 if(++g.k===DEALS.length)g.phase='end';else deal(g)}
function act(r,p,a){const g=r.g;if(!g||g.turn!==p||g.hold)return;const n=DEALS[g.k];
 if(g.phase==='trump'&&a.t==='trump'&&[...SUITS,null].includes(a.suit)){g.trump=a.suit;g.phase='bid'}
 else if(g.phase==='bid'&&a.t==='bid'){const b=a.n;if(!Number.isInteger(b)||b<0||b>n||b===banned(g,p))return;
  g.bids[p]=b;g.turn=(p+1)%4;if(g.bids.every(x=>x!==null))g.phase='play'}
 else if(g.phase==='play'&&a.t==='play'&&legal(g,p).includes(a.i)){const c=g.hands[p][a.i],x={p,c};
  if(J(c)){const lead=!g.table.length;if(!(lead?['high','take']:['take','under']).includes(a.mode)||(lead&&!SUITS.includes(a.suit)))return;x.mode=a.mode;if(lead)x.suit=a.suit}
  g.hands[p].splice(a.i,1);g.table.push(x);g.turn=(p+1)%4;
  if(g.table.length===4){g.hold=Date.now()+1800;g.turn=winner(g);g.took[g.turn]++}}
 g.at=Date.now()}
function banned(g,p){if(g.bids.filter(x=>x!==null).length<3)return -1;return DEALS[g.k]-g.bids.reduce((s,x)=>s+(x||0),0)}
function bot(r){const g=r.g,p=g.turn,h=g.hands[p];
 if(g.phase==='trump'){const c=h.slice(0,3).filter(c=>!J(c));return act(r,p,{t:'trump',suit:c.length?c.sort((a,b)=>b.r-a.r)[0].s:null})}
 if(g.phase==='bid'){let b=h.filter(c=>J(c)||c.r===14||(c.s===g.trump&&c.r>10)).length;b=Math.min(b,DEALS[g.k]);if(b===banned(g,p))b+=b?-1:1;return act(r,p,{t:'bid',n:b})}
 const need=g.took[p]<g.bids[p],v=i=>J(h[i])?100:h[i].r+(h[i].s===g.trump?20:0),l=legal(g,p).sort((a,b)=>v(a)-v(b)),i=need?l[l.length-1]:l[0];
 act(r,p,{t:'play',i,mode:g.table.length?(need?'take':'under'):(need?'high':'take'),suit:g.trump||'♥'})}
function toBot(r,p,punish){const s=r.seats[p];if(punish)ban(s.id);s.gone=s.id;s.id=null;s.name+=' (ბოტი)';r.vote=null}
setInterval(()=>{const now=Date.now();for(const [k,r] of Object.entries(rooms)){
 if(!r.seats.some(s=>s&&s.id&&now-s.seen<GRACE*5)){delete rooms[k];continue}
 if(r.vote&&now>r.vote.end)r.vote=null;const g=r.g;
 if(!g){r.seats.forEach((s,i)=>{if(s&&s.id&&now-s.seen>GRACE)r.seats[i]=null});continue}
 if(g.phase==='end')continue;
 r.seats.forEach((s,i)=>{if(s.id&&now-s.seen>GRACE)toBot(r,i,true)});
 if(g.hold){if(now>g.hold){g.hold=0;g.table=[];if(g.hands.every(h=>!h.length))score(r);g.at=now}continue}
 if(!r.seats[g.turn].id&&now-g.at>900)bot(r)}},300);
function command(a){const id=String(a.id||'');if(id.length<20)return{err:'შეცდომა'};
 const b=bans[id];if(b&&b.until>Date.now())return{err:`ბანი გაქვს კიდევ ${Math.ceil((b.until-Date.now())/60000)} წუთი`};
 const name=String(a.name||'მოთამაშე').slice(0,14);
 if(a.t==='create'){const k=crypto.randomBytes(3).toString('hex');rooms[k]={seats:[{id,name,seen:Date.now()},null,null,null],pairs:!!a.pairs,khisht:a.khisht===200?200:500,kicked:[],g:null,vote:null};return{room:k}}
 const r=Object.hasOwn(rooms,a.room)?rooms[a.room]:null;if(!r)return{err:'ოთახი ვერ მოიძებნა'};
 let p=r.seats.findIndex(s=>s&&s.id===id);
 if(a.t==='sit'){if(r.kicked.includes(id))return{err:'ამ ოთახიდან გაგაგდეს'};const i=a.seat;
  if(!r.g&&[0,1,2,3].includes(i)&&!r.seats[i]){if(p>=0)r.seats[p]=null;r.seats[i]={id,name,seen:Date.now()}}return{}}
 if(p<0)return{};
 if(a.t==='start'&&!r.g){r.seats=r.seats.map((s,i)=>s||{id:null,name:'ბოტი '+(i+1)});r.g={k:0,rows:[],met:[],at:Date.now()};deal(r.g)}
 else if(a.t==='leave'){if(r.g&&r.g.phase!=='end')toBot(r,p,true);else r.seats[p]=null}
 else if((a.t==='kick'||a.t==='yes')&&r.g){if(a.t==='kick'&&!r.vote&&a.seat!==p&&r.seats[a.seat]?.id)r.vote={seat:a.seat,yes:[p],end:Date.now()+30000};
  const v=r.vote;if(v&&v.seat!==p){if(!v.yes.includes(p))v.yes.push(p);
   // საჭიროა 2 ხმა; წყვილებში ერთ-ერთი უნდა იყოს გასაგდების მეწყვილე (თუ ის ადამიანია)
   const mate=(v.seat+2)%4;if(v.yes.length>=2&&(!r.pairs||!r.seats[mate].id||v.yes.includes(mate))){r.kicked.push(r.seats[v.seat].id);toBot(r,v.seat,false)}}}
 else act(r,p,a);return{}}
function state(k,id){const r=Object.hasOwn(rooms,k)?rooms[k]:null;if(!r)return{err:'ოთახი ვერ მოიძებნა'};
 const me=r.seats.findIndex(s=>s&&s.id===id);if(me>=0)r.seats[me].seen=Date.now();
 const o={me,pairs:r.pairs,seats:r.seats.map(s=>s&&{name:s.name,human:!!s.id}),vote:r.vote&&{seat:r.vote.seat,voted:r.vote.yes.includes(me)},kicked:r.kicked.includes(id)};
 const g=r.g;if(g){let h=me>=0?g.hands[me]:[];if(g.phase==='trump')h=g.turn===me?h.slice(0,3):[];
  o.g={phase:g.phase,turn:g.hold?-1:g.turn,n:DEALS[g.k],k:g.k,trump:g.trump,bids:g.bids,took:g.took,table:g.table,hand:h,rows:g.rows,
   legal:me===g.turn&&g.phase==='play'&&!g.hold?legal(g,me):[],no:me===g.turn&&g.phase==='bid'?banned(g,me):-1}}
 return o}
http.createServer((q,res)=>{const u=new URL(q.url,'http://x'),send=o=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(o))};
 if(u.pathname==='/s')return send(state(u.searchParams.get('room'),q.headers['x-id']));
 if(u.pathname==='/a'&&q.method==='POST'){let d='';q.on('data',c=>{d+=c;if(d.length>2000)q.destroy()});q.on('end',()=>{try{send(command(JSON.parse(d)))}catch{send({err:'შეცდომა'})}});return}
 res.setHeader('content-type','text/html; charset=utf-8');fs.createReadStream(__dirname+'/index.html').pipe(res)
}).listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
