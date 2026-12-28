import { joinRoom } from 'trystero'
import { getSpawnPoint } from './mapData'

export const ROOM_ID = 'browserhangout-global-v4'
const APP_ID = 'rakhan17/browserhangout'
const MAX_CHAT = 180
export function detectRegion() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  const city = zone.split('/').pop() || ''
  const known = { Jakarta:'ID',Pontianak:'ID',Makassar:'ID',Jayapura:'ID',Balikpapan:'ID',Singapore:'SG',Tokyo:'JP',Seoul:'KR',Bangkok:'TH',Manila:'PH',Kolkata:'IN',Dubai:'AE',London:'GB',Paris:'FR',Berlin:'DE',New_York:'US',Los_Angeles:'US',Chicago:'US',Toronto:'CA',Sydney:'AU',Auckland:'NZ' }
  return known[city] || (zone.startsWith('Asia/')?'ID':zone.startsWith('Europe/')?'EU':zone.startsWith('America/')?'US':'XX')
}
export function regionFlag(code='XX') {
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return '🌐'
  return String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0)))
}
export function connectRoom({name,avatar='',isAdmin=false,onPlayers,onChat,onStatus,onLocalId,onAdminCommand}) {
  const room=joinRoom({appId:APP_ID,relayConfig:{redundancy:5,warnOnRelayFailure:false}},ROOM_ID)
  const stateAction=room.makeAction('player-state')
  const chatAction=room.makeAction('global-chat')
  const avatarAction=room.makeAction('player-avatar')
  const adminAction=room.makeAction('adminCmd')
  const emoteAction=room.makeAction('player-emote')
  const peers=new Map(), grabbedTargets=new Set(), pendingPings=new Map()
  const spawn=getSpawnPoint()
  let localId='', closed=false, lastPositionSent=0, lastX=NaN,lastY=NaN,wasMoving=false
  const local={id:'',name,region:detectRegion(),x:spawn.x,y:spawn.y,avatar,isAdmin,avgPing:null,ghostMode:false,safeMode:false,scale:1,emote:'',emoteUntil:0,jailed:false,grabbedBy:'',grabTarget:null,frozenUntil:0,fling:null,chatText:'',chatExpiresAt:0}
  const snapshot=()=>({...local,name:local.ghostMode?'?':local.name,region:(local.ghostMode||local.safeMode)?'':local.region,isAdmin:(local.ghostMode||local.safeMode)?false:local.isAdmin,avatar:undefined})
  const emit=()=>{
    const pings=[...peers.values()].map(p=>p.ping).filter(Number.isFinite)
    local.avgPing=pings.length?Math.round(pings.reduce((a,b)=>a+b,0)/pings.length):null
    onPlayers({local:{...local},players:[...peers.values()].map(p=>({...p}))})
  }
  const ensurePeer=id=>{
    if(!peers.has(id)) peers.set(id,{id,name:'Guest',region:'XX',x:spawn.x,y:spawn.y,targetX:spawn.x,targetY:spawn.y,avatar:'',isAdmin:false,ghostMode:false,safeMode:false,scale:1,emote:'',emoteUntil:0,jailed:false,grabbedBy:'',frozenUntil:0,fling:null,chatText:'',chatExpiresAt:0,lastSeen:Date.now()})
    return peers.get(id)
  }
  const upsert=(peerId,data)=>{
    if(!peerId||peerId===localId||!data||typeof data!=='object') return
    const p=ensurePeer(peerId)
    for(const key of ['name','region','isAdmin','ghostMode','safeMode','scale','emote','emoteUntil','jailed','grabbedBy','frozenUntil','fling','chatText','chatExpiresAt','grabTarget']) if(data[key]!==undefined) p[key]=data[key]
    if(Number.isFinite(data.x)&&Number.isFinite(data.y)){p.targetX=Math.max(0,Math.min(2600,data.x));p.targetY=Math.max(0,Math.min(1900,data.y))}
    p.lastSeen=Date.now();onStatus('connected');emit()
  }
  stateAction.onMessage((data,{peerId})=>upsert(peerId,data))
  avatarAction.onMessage((data,{peerId})=>{if(typeof data?.avatar==='string'&&data.avatar.length<18000){const p=ensurePeer(peerId);p.avatar=data.avatar;p.lastSeen=Date.now();emit()}})
  chatAction.onMessage((data,{peerId})=>{
    if(typeof data?.text!=='string')return
    const p=ensurePeer(peerId)
    const message={id:crypto.randomUUID(),peerId,name:String(data.name||p.name||'Guest').slice(0,24),region:String(data.region||p.region||'XX'),text:data.text.slice(0,MAX_CHAT),at:Number(data.at)||Date.now(),isAdmin:Boolean(data.isAdmin),ghostMode:Boolean(data.ghostMode),safeMode:Boolean(data.safeMode)}
    p.name=message.name;p.region=message.region;p.isAdmin=message.isAdmin;p.ghostMode=message.ghostMode;p.safeMode=message.safeMode;p.chatText=message.text;p.chatExpiresAt=Date.now()+6000;p.lastSeen=Date.now()
    onChat(message);emit()
  })
  emoteAction.onMessage((data,{peerId})=>{const p=ensurePeer(peerId);p.emote=String(data?.emoji||'').slice(0,8);p.emoteUntil=Date.now()+3000;emit()})
  adminAction.onMessage((data,{peerId})=>{
    if(!data||data.target!==localId||typeof data.type!=='string')return
    const until=Date.now()+10000
    switch(data.type){
      case 'jail': local.jailed=true;local.grabbedBy='';local.grabTarget=null;break
      case 'release': local.jailed=false;local.grabbedBy='';local.grabTarget=null;break
      case 'grab': local.jailed=true;local.grabbedBy=peerId;local.grabTarget={x:local.x,y:local.y};break
      case 'ungrab': local.jailed=false;local.grabbedBy='';local.grabTarget=null;break
      case 'grabFollow': if(local.grabbedBy===peerId&&Number.isFinite(data.x)&&Number.isFinite(data.y)) local.grabTarget={x:data.x+34,y:data.y+18};break
      case 'fling': local.jailed=false;local.grabbedBy='';local.grabTarget=null;local.fling={vx:(Math.random()-.5)*1150,vy:-620-Math.random()*420,spin:(Math.random()-.5)*8};break
      case 'freeze': local.frozenUntil=until;break
      case 'summon': if(Number.isFinite(data.x)&&Number.isFinite(data.y)){local.x=data.x+36;local.y=data.y+16;local.teleportAt=Date.now()}break
      case 'setScale': local.scale=Math.max(.08,Math.min(8,Number(data.scale)||1));break
      case 'resetScale': local.scale=1;break
      case 'ghost': local.ghostMode=Boolean(data.value);break
    }
    onAdminCommand?.({...data,from:peerId})
    stateAction.send(snapshot());emit()
  })
  room.onPeerJoin(({peerId})=>{stateAction.send(snapshot(),{target:peerId});if(local.avatar)avatarAction.send({avatar:local.avatar},{target:peerId});onStatus('connected')})
  room.onPeerLeave(({peerId})=>{peers.delete(peerId);pendingPings.delete(peerId);emit();onStatus(peers.size?'connected':'solo')})
  room.onError(error=>onStatus(error?.code==='room-full'?'full':'relay-error'))
  room.getSelf().then(({peerId,userId})=>{localId=peerId||userId;local.id=localId;onLocalId(localId);onStatus(peers.size?'connected':'solo');emit()}).catch(()=>onStatus('connecting'))

  const sendPosition=(x,y,moving=false,fling=null)=>{
    local.x=x;local.y=y
    if(fling!==undefined)local.fling=fling
    const now=performance.now(),changed=Math.abs(x-lastX)>.35||Math.abs(y-lastY)>.35,stopped=wasMoving&&!moving
    if(now-lastPositionSent>=60&&(changed||stopped||Boolean(local.fling))){
      lastPositionSent=now;lastX=x;lastY=y;wasMoving=moving
      stateAction.send(snapshot())
      for(const target of grabbedTargets) adminAction.send({target,type:'grabFollow',x,y},{target})
    }
  }
  const sendMessage=text=>{
    const clean=String(text).trim().slice(0,MAX_CHAT);if(!clean)return
    local.chatText=clean;local.chatExpiresAt=Date.now()+6000;stateAction.send(snapshot())
    chatAction.send({name:local.ghostMode?'?':local.name,region:(local.ghostMode||local.safeMode)?'':local.region,text:clean,at:Date.now(),isAdmin:local.isAdmin&&!local.ghostMode&&!local.safeMode,ghostMode:local.ghostMode,safeMode:local.safeMode})
  }
  const updateAvatar=value=>{local.avatar=value||'';avatarAction.send({avatar:local.avatar});emit()}
  const updateProfile=patch=>{
    Object.assign(local,patch)
    if(patch.avatar!==undefined)avatarAction.send({avatar:patch.avatar||''})
    stateAction.send(snapshot());emit()
  }
  const sendAdminCommand=(target,type,extra={})=>{
    if(!isAdmin||!target)return
    adminAction.send({target,type,...extra},{target})
    if(type==='grab')grabbedTargets.add(target)
    if(type==='ungrab'||type==='release')grabbedTargets.delete(target)
  }
  const sendEmote=emoji=>{local.emote=emoji;local.emoteUntil=Date.now()+3000;emoteAction.send({emoji});stateAction.send(snapshot());emit()}
  const heartbeat=setInterval(()=>stateAction.send(snapshot()),1800)
  const prune=setInterval(()=>{const cutoff=Date.now()-18000;for(const [id,p] of peers)if(p.lastSeen<cutoff)peers.delete(id);emit();if(!peers.size)onStatus('solo')},5000)
  return {local,sendPosition,sendMessage,updateAvatar,updateProfile,sendAdminCommand,sendEmote,close:()=>{if(closed)return;closed=true;clearInterval(heartbeat);clearInterval(prune);room.leave()}}
}
