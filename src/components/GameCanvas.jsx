import { useEffect, useRef } from 'react'
import { WORLD, RIVER, BRIDGES, TREES, FLOWERS, BENCHES, ROCKS, isWalkable } from '../utils/mapData'

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
const pingColor = (ping) => ping == null ? '#a1a1aa' : ping < 80 ? '#4ade80' : ping <= 180 ? '#facc15' : '#f87171'

export default function GameCanvas({ joined, player, players, onMove }) {
  const canvasRef = useRef(null)
  const keys = useRef(new Set())
  const position = useRef({ x: 1200, y: 520 })
  const camera = useRef({ x: 0, y: 0 })
  const remote = useRef(new Map())
  const frame = useRef(0)
  const lastSend = useRef(0)

  useEffect(() => {
    if (!joined) return
    const down = (e) => {
      const target = e.target
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT','TEXTAREA'].includes(target.tagName))) return
      if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase())) { e.preventDefault(); keys.current.add(e.key.toLowerCase()) }
    }
    const up = (e) => keys.current.delete(e.key.toLowerCase())
    const blur = () => keys.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur) }
  }, [joined])

  useEffect(() => {
    const map = remote.current
    for (const p of players) {
      const existing = map.get(p.id)
      if (existing) Object.assign(existing, { ...p, targetX: p.targetX ?? p.x, targetY: p.targetY ?? p.y })
      else map.set(p.id, { ...p, x: p.targetX ?? p.x, y: p.targetY ?? p.y, targetX: p.targetX ?? p.x, targetY: p.targetY ?? p.y })
    }
    for (const id of map.keys()) if (!players.some(p => p.id === id)) map.delete(id)
  }, [players])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d', { alpha: false })
    let raf, alive = true, previous = 0, waterTime = 0
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.6)
      canvas.width = Math.floor(canvas.clientWidth * dpr)
      canvas.height = Math.floor(canvas.clientHeight * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const observer = new ResizeObserver(resize); observer.observe(canvas)
    const drawTree = (t, time) => {
      ctx.save(); ctx.translate(t.x, t.y)
      ctx.fillStyle = 'rgba(24,49,29,.2)'; ctx.beginPath(); ctx.ellipse(8, 13, t.r * 1.12, t.r * .75, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#795b3e'; ctx.fillRect(-4, -3, 8, 23)
      const colors = ['#326a43','#3c784a','#2c6040']; ctx.fillStyle = colors[t.tone]
      ctx.beginPath(); ctx.arc(0, -7 + Math.sin(time / 1000 + t.id) * 1.2, t.r, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.arc(-t.r*.28, -t.r*.38, t.r*.48, 0, Math.PI*2); ctx.fill()
      ctx.restore()
    }
    const drawPlayer = (p, isSelf, time) => {
      ctx.save(); ctx.translate(p.x, p.y)
      ctx.fillStyle = 'rgba(17,24,20,.22)'; ctx.beginPath(); ctx.ellipse(2, 11, 15, 7, 0, 0, Math.PI*2); ctx.fill()
      ctx.fillStyle = '#92979b'; ctx.strokeStyle = '#454b50'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI*2); ctx.fill(); ctx.stroke()
      ctx.fillStyle = '#fff'; ctx.font = '800 16px Manrope, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 1)
      const label = `${p.name || 'Guest'}  •  ${p.region || 'GLOBAL'}  •  ${p.ping == null ? '--' : Math.round(p.ping) + 'ms'}`
      ctx.font = '700 11px "DM Sans", sans-serif'
      const width = ctx.measureText(label).width + 18
      ctx.fillStyle = 'rgba(18,29,22,.82)'; ctx.beginPath(); ctx.roundRect(-width/2, -43, width, 21, 8); ctx.fill()
      ctx.fillStyle = '#f4f5ef'; ctx.textAlign = 'center'; ctx.fillText(label, 0, -32)
      ctx.fillStyle = pingColor(p.ping); ctx.beginPath(); ctx.arc(width/2 - 8, -32, 3, 0, Math.PI*2); ctx.fill()
      if (p.chatText && p.chatExpiresAt > Date.now()) {
        const alpha = clamp((p.chatExpiresAt - Date.now()) / 650, 0, 1)
        ctx.globalAlpha = alpha
        ctx.font = '600 12px "DM Sans", sans-serif'
        const words = p.chatText.slice(0, 60), bw = Math.min(190, ctx.measureText(words).width + 24)
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-bw/2, -70, bw, 25, 9); ctx.fill()
        ctx.fillStyle = '#26332a'; ctx.fillText(words, 0, -57)
      }
      if (isSelf) { ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0,0,19,0,Math.PI*2); ctx.stroke() }
      ctx.restore()
    }
    const draw = (now) => {
      if (!alive) return
      const dt = Math.min((now - (previous || now)) / 1000, .04); previous = now; waterTime += dt
      const w = canvas.clientWidth, h = canvas.clientHeight
      if (joined) {
        const k = keys.current, dx = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0)
        const dy = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0)
        const mag = Math.hypot(dx, dy) || 1, speed = 205 * dt
        const nx = position.current.x + dx / mag * speed, ny = position.current.y + dy / mag * speed
        if (dx && isWalkable(nx, position.current.y)) position.current.x = nx
        if (dy && isWalkable(position.current.x, ny)) position.current.y = ny
        const targetX = clamp(position.current.x - w/2, 0, WORLD.width-w), targetY = clamp(position.current.y - h/2, 0, WORLD.height-h)
        camera.current.x += (targetX-camera.current.x) * (1-Math.pow(.001,dt))
        camera.current.y += (targetY-camera.current.y) * (1-Math.pow(.001,dt))
        if (now - lastSend.current > 50) { lastSend.current = now; onMove(position.current.x, position.current.y) }
      } else {
        camera.current.x += (clamp(1200-w/2,0,WORLD.width-w)-camera.current.x)*.025
        camera.current.y += (clamp(850-h/2,0,WORLD.height-h)-camera.current.y)*.025
      }
      const cam = camera.current
      ctx.fillStyle = '#78a96a'; ctx.fillRect(0,0,w,h)
      ctx.save(); ctx.translate(-cam.x,-cam.y)
      ctx.fillStyle = '#80b774'; ctx.fillRect(0,0,WORLD.width,WORLD.height)
      // soft grass grain and wildflowers
      for (let i=0;i<FLOWERS.length;i++) { const f=FLOWERS[i]; ctx.fillStyle=['rgba(242,232,190,.65)','rgba(255,255,255,.7)','rgba(242,190,195,.65)','rgba(255,214,130,.7)'][f.tone]; ctx.beginPath(); ctx.arc(f.x,f.y,f.s,0,Math.PI*2); ctx.fill() }
      for (let i=0;i<ROCKS.length;i++) { const r=ROCKS[i]; ctx.fillStyle='#9b9a83'; ctx.beginPath(); ctx.arc(r.x,r.y,r.r,0,Math.PI*2); ctx.fill() }
      // looping garden path around the central plaza
      ctx.strokeStyle='#c8b994'; ctx.lineWidth=74; ctx.lineCap='round'; ctx.beginPath(); ctx.ellipse(1200,880,440,340,-.04,0,Math.PI*2); ctx.stroke()
      ctx.strokeStyle='#d9c9a5'; ctx.lineWidth=64; ctx.stroke()
      ctx.fillStyle='#b9ad8d'; ctx.beginPath(); ctx.ellipse(1200,880,275,210,0,0,Math.PI*2); ctx.fill()
      ctx.fillStyle='#c8b998'; ctx.beginPath(); ctx.ellipse(1200,880,260,195,0,0,Math.PI*2); ctx.fill()
      // river with moving glints
      ctx.fillStyle='#397f91'; ctx.beginPath(); ctx.moveTo(0,RIVER.centerY(0)-RIVER.halfWidth); for(let x=0;x<=WORLD.width;x+=18)ctx.lineTo(x,RIVER.centerY(x)-RIVER.halfWidth); for(let x=WORLD.width;x>=0;x-=18)ctx.lineTo(x,RIVER.centerY(x)+RIVER.halfWidth); ctx.closePath(); ctx.fill()
      ctx.strokeStyle='rgba(163,225,220,.28)'; ctx.lineWidth=3
      for(let i=0;i<20;i++){const x=(i*139+waterTime*24)%WORLD.width,y=RIVER.centerY(x)+Math.sin(waterTime*1.3+i)*28;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+25,y+2);ctx.stroke()}
      for(const b of BRIDGES){const y=RIVER.centerY(b.x);ctx.fillStyle='#68482f';ctx.fillRect(b.x-b.width/2,y-112,b.width,224);ctx.fillStyle='#a8794c';ctx.fillRect(b.x-b.width/2+8,y-104,b.width-16,208);ctx.strokeStyle='#d4a36c';ctx.lineWidth=3;for(let x=b.x-b.width/2+12;x<b.x+b.width/2-5;x+=17){ctx.beginPath();ctx.moveTo(x,y-100);ctx.lineTo(x,y+100);ctx.stroke()}ctx.fillStyle='#68482f';ctx.fillRect(b.x-b.width/2,y-111,b.width,10);ctx.fillRect(b.x-b.width/2,y+101,b.width,10)}
      // small plaza planting beds
      for(let a=0;a<8;a++){const angle=a*Math.PI/4;const x=1200+Math.cos(angle)*335,y=880+Math.sin(angle)*250;ctx.fillStyle='#57804b';ctx.beginPath();ctx.ellipse(x,y,34,20,angle,0,Math.PI*2);ctx.fill()}
      BENCHES.forEach(b=>{ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.a);ctx.fillStyle='#5a402d';ctx.fillRect(-23,-7,46,14);ctx.fillStyle='#a8784c';ctx.fillRect(-22,-5,44,10);ctx.fillStyle='#63472f';ctx.fillRect(-20,8,5,9);ctx.fillRect(15,8,5,9);ctx.restore()})
      TREES.forEach(t=>drawTree(t,now))
      // map boundary
      ctx.strokeStyle='rgba(35,72,43,.6)';ctx.lineWidth=12;ctx.strokeRect(0,0,WORLD.width,WORLD.height)
      const remotes=[...remote.current.values()].sort((a,b)=>a.y-b.y)
      remotes.forEach(p=>{p.x+=(p.targetX-p.x)*.24;p.y+=(p.targetY-p.y)*.24;drawPlayer(p,false,now)})
      if(joined) drawPlayer({x:position.current.x,y:position.current.y,name:player?.name||'You',region:player?.region||'ID',ping:0,chatText:player?.chatText||'',chatExpiresAt:player?.chatExpiresAt||0},true,now)
      ctx.restore()
      raf=requestAnimationFrame(draw)
    }
    raf=requestAnimationFrame(draw)
    return()=>{alive=false;cancelAnimationFrame(raf);observer.disconnect()}
  }, [joined, onMove, player?.name, player?.region, player?.chatText, player?.chatExpiresAt])
  return <canvas ref={canvasRef} className="game-canvas" aria-label="BrowserHangout garden map" />
}