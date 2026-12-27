const http=require('http'),fs=require('fs'),crypto=require('crypto');
const rooms=new Map(),PAGE=fs.readFileSync(__dirname+'/index.html');
const uid=()=>crypto.randomBytes(12).toString('hex');
function fresh(){
  const d=[];for(let s=0;s<4;s++)for(let r=6;r<15;r++)d.push({s,r});
  for(let i=35;i>0;i--){const j=crypto.randomInt(i+1);[d[i],d[j]]=[d[j],d[i]]}
  return{h:[d.splice(-6),d.splice(-6)],d,tr:d[0].s,a:[],b:[],att:0,win:-1};
}
const actor=g=>g.a.length>g.b.length?1-g.att:g.att;
function fits(g,c){
  if(actor(g)!==g.att){const x=g.a[g.a.length-1];return c.s===x.s?c.r>x.r:c.s===g.tr}
  return !g.a.length||(g.a.length<6&&[...g.a,...g.b].some(x=>x.r===c.r));
}
function end(g,took){
  const def=1-g.att;
  if(took)g.h[def].push(...g.a,...g.b);
  g.a=[];g.b=[];
  for(const p of [g.att,def])while(g.h[p].length<6&&g.d.length)g.h[p].push(g.d.pop());
  if(!took)g.att=def;
  if(!g.d.length){const x=!g.h[0].length,y=!g.h[1].length;if(x||y)g.win=x&&y?2:x?0:1}
}
function play(g,p,i){
  if(g.win>=0||actor(g)!==p)return;
  if(i===-1){if(g.a.length)end(g,p!==g.att);return}
  const c=g.h[p][i];if(!c||!fits(g,c))return;
  g[p===g.att?'a':'b'].push(g.h[p].splice(i,1)[0]);
  if(g.a.length===g.b.length&&(!g.h[0].length||!g.h[1].length))end(g,false);
}
function bot(room){
  const g=room.g;
  if(!room.bot||room.busy||g.win>=0||actor(g)!==1)return;
  room.busy=true;
  setTimeout(()=>{
    room.busy=false;if(room.g!==g)return bot(room);
    const w=c=>c.r+(c.s===g.tr?20:0);
    let best=-1;g.h[1].forEach((c,i)=>{if(fits(g,c)&&(best<0||w(c)<w(g.h[1][best])))best=i});
    play(g,1,best);bot(room);
  },900);
}
function view(room,p){
  const g=room.g,my=room.ready&&g.win<0&&actor(g)===p;
  return{id:room.id,me:p,ready:room.ready,bot:room.bot,tr:g.tr,left:g.d.length,a:g.a,b:g.b,att:g.att,win:g.win,my,
    hand:g.h[p].map(c=>({...c,ok:my&&fits(g,c)})),opp:g.h[1-p].length};
}
function api(q){
  if(q.act==='new'){
    if(rooms.size>5000)return{error:'Server band, keyinroq urinib ko‘ring.'};
    let id;do id=crypto.randomBytes(3).toString('hex').slice(0,5).toUpperCase();while(rooms.has(id));
    const t=uid(),room={id,g:fresh(),p:[t],bot:!!q.bot,ready:!!q.bot,seen:Date.now()};
    rooms.set(id,room);return{token:t,...view(room,0)};
  }
  const room=rooms.get(String(q.id||'').toUpperCase());
  if(!room)return{error:'Bunday xona topilmadi.',gone:true};
  room.seen=Date.now();
  if(q.act==='join'){
    if(room.bot||room.p[1])return{error:'Bu xona band.'};
    room.p[1]=uid();room.ready=true;return{token:room.p[1],...view(room,1)};
  }
  const p=room.p.indexOf(q.token);
  if(p<0)return{error:'Siz bu xonada emassiz.',gone:true};
  if(q.act==='play'&&room.ready&&Number.isInteger(q.i)){play(room.g,p,q.i);bot(room)}
  if(q.act==='again'&&room.g.win>=0)room.g=fresh();
  return view(room,p);
}
setInterval(()=>{for(const[id,r]of rooms)if(Date.now()-r.seen>36e5)rooms.delete(id)},6e5).unref();
http.createServer((req,res)=>{
  if(req.method==='POST'&&req.url==='/api'){
    let s='';req.on('data',c=>{s+=c;if(s.length>1000)req.destroy()});
    req.on('end',()=>{
      let out;try{out=api(JSON.parse(s))}catch{out={error:'Xato so‘rov.'}}
      res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(out));
    });return;
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(PAGE);
}).listen(process.env.PORT||3000,'0.0.0.0');
