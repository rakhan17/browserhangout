import { useEffect,useRef } from 'react'
import { WORLD,PLAZA,FOUNTAIN,WATERFALL,ALL_TREES,BENCHES,isWalkable,getSpawnPoint } from '../utils/mapData'
import { decodeAvatar } from '../utils/avatar'

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const flag=code=>/^[A-Z]{2}$/.test(code||'')?String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0))):'🌐'
function rounded(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function buildMap(){
  const c=document.createElement('canvas');c.width=WORLD.width;c.height=WORLD.height
  const x=c.getContext('2d')
  const sea=x.createLinearGradient(0,0,WORLD.width,WORLD.height);sea.addColorStop(0,'#3d8294');sea.addColorStop(1,'#22566b');x.fillStyle=sea;x.fillRect(0,0,WORLD.width,WORLD.height)
  x.fillStyle='#d5b982';rounded(x,65,65,2470,1770,170);x.fill()
  x.fillStyle='#8eaa79';rounded(x,105,105,2390,1690,145);x.fill()
  x.fillStyle='#9bb686';rounded(x,150,150,2300,1700,125);x.fill()
  // Soft, restrained grass texture.
  for(let i=0;i<1800;i++){const px=180+(i*173)%2240,py=180+(i*97)%1510;x.fillStyle=i%3?'rgba(226,241,198,.10)':'rgba(49,91,58,.10)';x.beginPath();x.ellipse(px,py,2+i%3,1.5,0,0,Math.PI*2);x.fill()}
  // Circular garden plaza and pale stone paths.
  x.fillStyle='#bdbda7';x.beginPath();x.ellipse(PLAZA.x,PLAZA.y,PLAZA.rx+24,PLAZA.ry+22,0,0,Math.PI*2);x.fill()
  x.fillStyle='#ded9c7';x.beginPath();x.ellipse(PLAZA.x,PLAZA.y,PLAZA.rx,PLAZA.ry,0,0,Math.PI*2);x.fill()
  x.strokeStyle='#b8b29e';x.lineWidth=8;x.beginPath();x.ellipse(PLAZA.x,PLAZA.y,PLAZA.rx-44,PLAZA.ry-38,0,0,Math.PI*2);x.stroke()
  x.strokeStyle='#c2bca8';x.lineWidth=25;x.lineCap='round'
  x.beginPath();x.moveTo(PLAZA.x-330,PLAZA.y);x.lineTo(PLAZA.x+330,PLAZA.y);x.stroke()
  x.beginPath();x.moveTo(PLAZA.x,PLAZA.y-260);x.lineTo(PLAZA.x,PLAZA.y+260);x.stroke()
  // Waterfall pool at the north edge of the garden.
  x.fillStyle='#b9c5ad';x.beginPath();x.ellipse(WATERFALL.x,WATERFALL.y+70,230,95,0,0,Math.PI*2);x.fill()
  x.fillStyle='#4c8792';x.beginPath();x.ellipse(WATERFALL.x,WATERFALL.y+64,205,75,0,0,Math.PI*2);x.fill()
  x.fillStyle='#7d9f91';rounded(x,WATERFALL.x-180,WATERFALL.y-68,360,120,20);x.fill()
  x.fillStyle='#d2d2b9';x.fillRect(WATERFALL.x-178,WATERFALL.y-68,356,18)
  x.fillStyle='#83c2c6';x.fillRect(WATERFALL.x-160,WATERFALL.y-49,320,106)
  x.fillStyle='rgba(235,255,249,.6)';for(let i=0;i<9;i++)x.fillRect(WATERFALL.x-145+i*36,WATERFALL.y-45,4,92)
  // Trees ring the garden; benches face inward toward fountain.
  for(const t of ALL_TREES){x.fillStyle='rgba(36,53,39,.18)';x.beginPath();x.ellipse(t.x+8,t.y+12,t.r*1.1,t.r*.8,0,0,Math.PI*2);x.fill();x.fillStyle='#416d4a';x.beginPath();x.arc(t.x,t.y,t.r,0,Math.PI*2);x.fill();x.fillStyle='#628c5d';x.beginPath();x.arc(t.x-7,t.y-9,t.r*.58,0,Math.PI*2);x.fill()}
  for(const b of BENCHES){x.save();x.translate(b.x,b.y);x.rotate(b.a);x.fillStyle='#72543b';rounded(x,-31,-10,62,20,5);x.fill();x.fillStyle='#b98b5d';x.fillRect(-28,-7,56,11);x.restore()}
  x.fillStyle='#aebcaf';x.beginPath();x.arc(FOUNTAIN.x,FOUNTAIN.y,FOUNTAIN.r+18,0,Math.PI*2);x.fill()
  x.fillStyle='#639ba5';x.beginPath();x.arc(FOUNTAIN.x,FOUNTAIN.y,FOUNTAIN.r,0,Math.PI*2);x.fill()
  x.fillStyle='#e9e3cd';x.beginPath();x.arc(FOUNTAIN.x,FOUNTAIN.y,15,0,Math.PI*2);x.fill()
  // Small flower beds and shrubs near the plaza.
  for(let i=0;i<22;i++){const a=i*Math.PI*2/22,px=PLAZA.x+Math.cos(a)*470,py=PLAZA.y+Math.sin(a)*350;x.fillStyle='#456f4b';x.beginPath();x.arc(px,py,18,0,Math.PI*2);x.fill();for(let k=0;k<3;k++){x.fillStyle=['#e9c9a5','#e8d9b0','#d6b8b8'][k];x.beginPath();x.arc(px-7+k*7,py-7,3,0,Math.PI*2);x.fill()}}
  return c
}

export default function GameCanvas({joined,player,players,localChat,safeMode,isChatOpenRef,onMove,onSelectPlayer,onEmote,moveVector={x:0,y:0},sprinting=false,minimapVisible=true}){
  const canvasRef=useRef(null),miniRef=useRef(null),mapRef=useRef(null),posRef=useRef(getSpawnPoint()),camRef=useRef({x:0,y:0}),keysRef=useRef(new Set()),remoteRef=useRef(new Map()),avatarRef=useRef(new Map()),avatarSrcRef=useRef(new Map()),playerRef=useRef(player),chatRef=useRef(localChat),safeRef=useRef(safeMode),particlesRef=useRef([]),lastSentRef=useRef({x:NaN,y:NaN,time:0})
  const controlsRef=useRef({moveVector,sprinting,minimapVisible})
  playerRef.current=player;chatRef.current=localChat;safeRef.current=safeMode;controlsRef.current={moveVector,sprinting,minimapVisible}
  useEffect(()=>{const down=e=>{const k=e.key.toLowerCase();if(isChatOpenRef.current)return;if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){e.preventDefault();keysRef.current.add(k)}};const up=e=>keysRef.current.delete(e.key.toLowerCase());const blur=()=>keysRef.current.clear();window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur)}},[isChatOpenRef])
  useEffect(()=>{const sync=()=>{const p=playerRef.current;if(p?.teleportAt){posRef.current.x=p.x;posRef.current.y=p.y}};sync()},[player?.teleportAt])
  useEffect(()=>{let active=new Set();const load=async(id,src)=>{if(!src){avatarRef.current.delete(id);avatarSrcRef.current.delete(id);return}if(avatarSrcRef.current.get(id)===src)return;avatarSrcRef.current.set(id,src);const im=await decodeAvatar(src);if(avatarSrcRef.current.get(id)===src&&im)avatarRef.current.set(id,im)};load('__self__',player?.avatar);for(const p of players){active.add(p.id);if(!p.safeMode&&!p.ghostMode)load(p.id,p.avatar)}for(const id of avatarSrcRef.current.keys())if(id!=='__self__'&&!active.has(id)){avatarSrcRef.current.delete(id);avatarRef.current.delete(id)}},[player?.avatar,players])
  useEffect(()=>{const map=remoteRef.current;for(const p of players){const old=map.get(p.id);if(old){Object.assign(old,p,{x:old.x,y:old.y,targetX:p.targetX??p.x,targetY:p.targetY??p.y})}else map.set(p.id,{...p,x:p.targetX??p.x,y:p.targetY??p.y,targetX:p.targetX??p.x,targetY:p.targetY??p.y})}for(const id of map.keys())if(!players.some(p=>p.id===id))map.delete(id)},[players])
  useEffect(()=>{
    const canvas=canvasRef.current,ctx=canvas.getContext('2d',{alpha:false});let raf=0,alive=true,last=0,elapsed=0
    const resize=()=>{const dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.max(1,Math.floor(canvas.clientWidth*dpr));canvas.height=Math.max(1,Math.floor(canvas.clientHeight*dpr));ctx.setTransform(dpr,0,0,dpr,0,0)}
    resize();const observer=new ResizeObserver(resize);observer.observe(canvas);if(!mapRef.current)mapRef.current=buildMap()
    const drawPlayer=(p,id,x,y)=>{
      const ghost=Boolean(p.ghostMode),privateProfile=Boolean(p.safeMode),admin=Boolean(p.isAdmin)&&!ghost
      const img=(!safeRef.current&&!ghost&&!privateProfile)?avatarRef.current.get(id):null
      ctx.save();ctx.translate(x,y);ctx.scale(clamp(Number(p.scale)||1,.08,8),clamp(Number(p.scale)||1,.08,8))
      if(p.fling)ctx.rotate(Math.sin(elapsed*20)*.55)
      ctx.fillStyle='rgba(19,31,24,.2)';ctx.beginPath();ctx.ellipse(2,13,18,7,0,0,Math.PI*2);ctx.fill()
      if(ghost){
        ctx.shadowColor='#a855f7';ctx.shadowBlur=24;ctx.fillStyle='rgba(109,40,217,.38)';ctx.beginPath();ctx.arc(0,0,24,0,Math.PI*2);ctx.fill()
        ctx.fillStyle='#54208b';ctx.beginPath();ctx.moveTo(-15,-11);ctx.quadraticCurveTo(-20,18,-25,29);ctx.quadraticCurveTo(0,20,25,29);ctx.quadraticCurveTo(20,9,15,-11);ctx.quadraticCurveTo(0,-25,-15,-11);ctx.fill()
        ctx.fillStyle='#a78bfa';ctx.beginPath();ctx.arc(0,-4,10,0,Math.PI*2);ctx.fill()
        ctx.strokeStyle='#c4b5fd';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(11,-16);ctx.lineTo(26,-37);ctx.quadraticCurveTo(43,-46,47,-29);ctx.stroke()
        ctx.strokeStyle='#ddd6fe';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(26,-37);ctx.quadraticCurveTo(43,-56,52,-36);ctx.stroke()
        ctx.shadowBlur=0
      }else if(img&&img.complete&&img.naturalWidth){ctx.save();ctx.beginPath();ctx.arc(0,0,15,0,Math.PI*2);ctx.clip();ctx.drawImage(img,-15,-15,30,30);ctx.restore();ctx.strokeStyle='#d1d5db';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,15,0,Math.PI*2);ctx.stroke()}
      else{ctx.fillStyle=admin?'#9a7b42':'#92999c';ctx.strokeStyle=admin?'#d7b66b':'#4b5557';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,15,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.font='800 17px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('?',0,1)}
      if(admin){ctx.shadowColor='rgba(231,197,122,.42)';ctx.shadowBlur=12;ctx.strokeStyle='rgba(232,202,140,.78)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,20,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle='#e8c982';ctx.font='bold 16px sans-serif';ctx.fillText('♛',0,-25)}
      if(ghost){ctx.fillStyle='#d8b4fe';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText('?',0,-30)}
      if(p.emote&&p.emoteUntil>Date.now()){ctx.font='30px sans-serif';ctx.textAlign='center';ctx.fillText(p.emote,0,-52-Math.abs(Math.sin(elapsed*9))*8)}
      if(p.jailed){ctx.strokeStyle='#a1a1aa';ctx.lineWidth=3;for(let i=-18;i<=18;i+=9){ctx.beginPath();ctx.moveTo(i,-23);ctx.lineTo(i,24);ctx.stroke()}ctx.strokeRect(-22,-23,44,47)}
      if(p.frozenUntil>Date.now()){ctx.fillStyle='rgba(125,211,252,.36)';ctx.fillRect(-22,-22,44,44);ctx.strokeStyle='#7dd3fc';ctx.strokeRect(-22,-22,44,44)}
      const guest=privateProfile?(p.name||'GUEST'):p.name||'Guest'
      const title=ghost?'?':guest+(p.region&& !privateProfile?'  '+flag(p.region):'')
      ctx.font='700 11px sans-serif';const w=Math.min(210,ctx.measureText(title).width+22)
      ctx.fillStyle=ghost?'rgba(48,18,78,.94)':admin?'rgba(46,36,19,.92)':'rgba(22,34,27,.88)';rounded(ctx,-w/2,-48,w,21,8);ctx.fill()
      if(ghost||admin){ctx.strokeStyle=ghost?'#a855f7':'rgba(232,202,140,.65)';ctx.lineWidth=1;ctx.stroke()}
      ctx.fillStyle=ghost?'#d8b4fe':admin?'#e8d19a':'#f3f4ec';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(title,0,-37,w-12)
      const bubble=p.chatText&&p.chatExpiresAt>Date.now()?p.chatText:'';if(bubble){ctx.globalAlpha=clamp((p.chatExpiresAt-Date.now())/600,0,1);ctx.font='600 12px sans-serif';const text=bubble.length>48?bubble.slice(0,45)+'…':bubble;const bw=Math.min(205,ctx.measureText(text).width+22);ctx.fillStyle=ghost?'rgba(48,18,78,.96)':admin?'rgba(46,36,19,.96)':'#fffdf7';rounded(ctx,-bw/2,-78,bw,24,8);ctx.fill();if(ghost||admin){ctx.strokeStyle=ghost?'#a855f7':'#e8c982';ctx.stroke()}ctx.fillStyle=ghost?'#d8b4fe':admin?'#f3d68f':'#334137';ctx.textAlign='center';ctx.fillText(text,0,-66,bw-12)}
      ctx.restore()
    }
    const drawMini=(cam)=>{if(!controlsRef.current.minimapVisible)return;const m=miniRef.current;if(!m)return;const x=m.getContext('2d'),dpr=Math.min(devicePixelRatio||1,1.5),w=m.clientWidth,h=m.clientHeight;if(m.width!==Math.round(w*dpr)||m.height!==Math.round(h*dpr)){m.width=Math.round(w*dpr);m.height=Math.round(h*dpr)}x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);x.fillStyle='#36788a';x.fillRect(0,0,w,h);x.fillStyle='#8eaa79';x.fillRect(5,5,w-10,h-10);x.fillStyle='#d8d9c5';x.beginPath();x.ellipse(w/2,h/2,w*.22,h*.2,0,0,Math.PI*2);x.fill();const sx=w/WORLD.width,sy=h/WORLD.height;x.fillStyle='#fff';x.beginPath();x.arc(posRef.current.x*sx,posRef.current.y*sy,3,0,Math.PI*2);x.fill();x.fillStyle='#f3a28d';for(const p of remoteRef.current.values()){x.beginPath();x.arc(p.x*sx,p.y*sy,2.5,0,Math.PI*2);x.fill()}x.strokeStyle='rgba(255,255,255,.7)';x.strokeRect(cam.x*sx,cam.y*sy,canvas.clientWidth*sx,canvas.clientHeight*sy)}
    const draw=(now)=>{
      if(!alive)return;const dt=Math.min((now-(last||now))/1000,.033);last=now;elapsed+=dt
      const width=canvas.clientWidth,height=canvas.clientHeight,pos=posRef.current,p=playerRef.current||{}
      if(isChatOpenRef.current)keysRef.current.clear()
      const keys=keysRef.current
      const keyX=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)
      const keyY=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)
      let dx=keyX+clamp(controlsRef.current.moveVector.x||0,-1,1),dy=keyY+clamp(controlsRef.current.moveVector.y||0,-1,1);const mag=Math.hypot(dx,dy);if(mag>1){dx/=mag;dy/=mag}
      const frozen=p.jailed||(p.frozenUntil||0)>Date.now()||Boolean(p.grabbedBy)
      if(joined&&p.grabTarget){pos.x+=(p.grabTarget.x-pos.x)*Math.min(1,dt*12);pos.y+=(p.grabTarget.y-pos.y)*Math.min(1,dt*12)}
      else if(joined&&!frozen&&mag>0){const speed=(controlsRef.current.sprinting||keys.has('shift')?340:220)*dt;const nx=pos.x+dx*speed,ny=pos.y+dy*speed;if(isWalkable(nx,pos.y))pos.x=nx;if(isWalkable(pos.x,ny))pos.y=ny}
      if(p.fling&&joined){p.fling.vy+=1250*dt;pos.x+=p.fling.vx*dt;pos.y+=p.fling.vy*dt;if(!isWalkable(pos.x,pos.y)){p.fling.vx*=-.52;p.fling.vy*=-.38;pos.x=clamp(pos.x,100,WORLD.width-100);pos.y=clamp(pos.y,100,WORLD.height-100)}p.fling.vx*=Math.pow(.985,dt*60);p.fling.vy*=Math.pow(.985,dt*60);if(Math.abs(p.fling.vx)+Math.abs(p.fling.vy)<65){p.fling=null;onMove(pos.x,pos.y,false,null)}}
      const cam=camRef.current,targetX=clamp(pos.x-width/2,0,WORLD.width-width),targetY=clamp(pos.y-height/2,0,WORLD.height-height);const smooth=1-Math.pow(.001,dt);cam.x+=(targetX-cam.x)*smooth;cam.y+=(targetY-cam.y)*smooth;const cx=Math.round(cam.x),cy=Math.round(cam.y)
      ctx.clearRect(0,0,width,height);ctx.drawImage(mapRef.current,cx,cy,Math.min(width,WORLD.width-cx),Math.min(height,WORLD.height-cy),0,0,Math.min(width,WORLD.width-cx),Math.min(height,WORLD.height-cy))
      ctx.save();ctx.translate(-cx,-cy)
      // Waterfall and fountain motion.
      ctx.fillStyle='rgba(227,255,251,.6)';for(let i=0;i<14;i++){const xx=WATERFALL.x-150+(i*23),yy=WATERFALL.y-44+((elapsed*130+i*31)%94);ctx.fillRect(xx,yy,3,15)}
      ctx.strokeStyle='rgba(239,255,250,.6)';ctx.lineWidth=2;for(let i=0;i<4;i++){const r=24+((elapsed*20+i*29)%66);ctx.globalAlpha=1-(r-24)/66;ctx.beginPath();ctx.arc(FOUNTAIN.x,FOUNTAIN.y,r,0,Math.PI*2);ctx.stroke()}ctx.globalAlpha=1
      for(const peer of remoteRef.current.values()){const alpha=1-Math.pow(.8,dt*60);peer.x+=(peer.targetX-peer.x)*alpha;peer.y+=(peer.targetY-peer.y)*alpha}
      const local={...p,x:pos.x,y:pos.y,chatText:chatRef.current?.expiresAt>Date.now()?chatRef.current.text:'',chatExpiresAt:chatRef.current?.expiresAt||0}
      const visible=[...remoteRef.current.values()].filter(q=>q.x>cx-100&&q.x<cx+width+100&&q.y>cy-100&&q.y<cy+height+100).sort((a,b)=>a.y-b.y)
      for(const peer of visible){
        if(peer.ghostMode&&Math.random()<.32)particlesRef.current.push({x:peer.x+(Math.random()-.5)*34,y:peer.y+16,life:.8,color:'#a855f7',r:3+Math.random()*4})
        drawPlayer(peer,peer.id,peer.x,peer.y)
      }
      if(local.ghostMode){for(let i=0;i<2;i++)particlesRef.current.push({x:pos.x+(Math.random()-.5)*24,y:pos.y+10,life:.9,color:'#a855f7',r:4+Math.random()*5})}
      if((Math.hypot(pos.x-FOUNTAIN.x,pos.y-FOUNTAIN.y)<150||Math.hypot(pos.x-WATERFALL.x,pos.y-WATERFALL.y)<220)&&Math.random()<.22)particlesRef.current.push({x:pos.x+(Math.random()-.5)*30,y:pos.y+8,life:.5,color:'#bcecf0',r:3})
      if((controlsRef.current.sprinting||keys.has('shift'))&&mag>0&&Math.random()<.3)particlesRef.current.push({x:pos.x,y:pos.y+10,life:.4,color:'#d7c9a6',r:3})
      particlesRef.current=particlesRef.current.filter(q=>q.life>0);for(const q of particlesRef.current){q.life-=dt;ctx.globalAlpha=clamp(q.life*1.5,0,1);ctx.fillStyle=q.color;ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1
      drawPlayer(local,'__self__',pos.x,pos.y);ctx.restore()
      drawMini(cam)
      const moving=mag>0||Boolean(p.fling)||Boolean(p.grabTarget)
      const stamp=performance.now(),lastSent=lastSentRef.current
      if(joined&&(stamp-lastSent.time>=60)&&((Math.abs(pos.x-lastSent.x)>.25)||(Math.abs(pos.y-lastSent.y)>.25)||(!moving&&lastSent.moving)||p.fling)){lastSentRef.current={x:pos.x,y:pos.y,time:stamp,moving};onMove(pos.x,pos.y,moving,p.fling||null)}
      raf=requestAnimationFrame(draw)
    }
    raf=requestAnimationFrame(draw);return()=>{alive=false;cancelAnimationFrame(raf);observer.disconnect()}
  },[joined,onMove,isChatOpenRef])
  useEffect(()=>{
    const down=e=>{if(isChatOpenRef.current)return;const em={'1':'👋','2':'❤️','3':'😂','4':'🔥','5':'😭'};if(em[e.key])onEmote?.(em[e.key])}
    const click=e=>{if(!playerRef.current?.isAdmin)return;const r=canvasRef.current.getBoundingClientRect(),cx=camRef.current.x,cy=camRef.current.y,x=e.clientX-r.left+cx,y=e.clientY-r.top+cy;let target=null,best=36;for(const p of remoteRef.current.values()){const d=Math.hypot(p.x-x,p.y-y);if(d<best){best=d;target=p}}if(target)onSelectPlayer?.({id:target.id,name:target.name})}
    window.addEventListener('keydown',down);canvasRef.current?.addEventListener('pointerdown',click);return()=>{window.removeEventListener('keydown',down);canvasRef.current?.removeEventListener('pointerdown',click)}
  },[isChatOpenRef,onEmote,onSelectPlayer])
  return <><canvas ref={canvasRef} className="game-canvas" aria-label="BrowserHangout central garden"/>{minimapVisible&&<div className="minimap-wrap"><div className="minimap-title">GARDEN MAP</div><canvas ref={miniRef} className="minimap-canvas"/></div>}</>
}
