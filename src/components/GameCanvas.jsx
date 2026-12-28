import { useEffect, useRef } from 'react'
import { WORLD, COAST, PLAZA, BUILDINGS, INTERIOR_BUILDINGS, ALL_TREES, BENCHES, STREETLIGHTS, ROADS, FOUNTAIN, DOCK, isWalkable, getSpawnPoint } from '../utils/mapData'
import { decodeAvatar } from '../utils/avatar'

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const pingColor = (ping) => ping == null ? '#b7beb8' : ping < 80 ? '#79c98d' : ping <= 180 ? '#e5c56b' : '#e68178'

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function drawBuilding(ctx, b) {
  const isHome = b.kind === 'home' || b.kind === 'cafe'
  ctx.save()
  if (isHome) {
    ctx.fillStyle = '#7e9a70'
    rounded(ctx, b.x - 26, b.y - 24, b.w + 52, b.h + 48, 12); ctx.fill()
    ctx.strokeStyle = 'rgba(241,239,215,.7)'; ctx.lineWidth = 4; ctx.setLineDash([10, 7])
    rounded(ctx, b.x - 18, b.y - 17, b.w + 36, b.h + 34, 9); ctx.stroke(); ctx.setLineDash([])
    ctx.fillStyle = '#d2c9a9'; ctx.fillRect(b.x + b.w / 2 - 30, b.y + b.h, 60, 24)
  }
  ctx.fillStyle = 'rgba(32,43,40,.22)'
  rounded(ctx, b.x + 18, b.y + 21, b.w, b.h, 9); ctx.fill()
  ctx.fillStyle = b.color
  rounded(ctx, b.x, b.y, b.w, b.h, isHome ? 8 : 10); ctx.fill()
  if (b.interior) {
    ctx.fillStyle = '#b8895d'; ctx.fillRect(b.x + 9, b.y + 9, b.w - 18, b.h - 18)
    ctx.strokeStyle = 'rgba(93,59,35,.35)'; ctx.lineWidth = 2
    for (let yy = b.y + 18; yy < b.y + b.h - 12; yy += 18) { ctx.beginPath(); ctx.moveTo(b.x + 12, yy); ctx.lineTo(b.x + b.w - 12, yy); ctx.stroke() }
    ctx.fillStyle = '#d8c7a5'; ctx.fillRect(b.x + 26, b.y + 28, 72, 48)
    ctx.fillStyle = '#80644a'; ctx.fillRect(b.x + 31, b.y + 33, 62, 38)
    ctx.fillStyle = '#e7d7ba'; ctx.fillRect(b.x + b.w - 88, b.y + 28, 56, 40)
    ctx.fillStyle = '#70513a'; ctx.fillRect(b.x + b.w - 82, b.y + 34, 44, 28)
    ctx.fillStyle = '#c7a0a0'; ctx.fillRect(b.x + b.w / 2 - 35, b.y + b.h - 62, 70, 42)
    ctx.fillStyle = '#f0e2d2'; ctx.fillRect(b.x + b.w / 2 - 32, b.y + b.h - 59, 64, 12)
    ctx.fillStyle = '#6d4b35'; ctx.fillRect(b.x + 116, b.y + 44, 8, 28); ctx.fillRect(b.x + 104, b.y + 48, 32, 6)
    ctx.fillStyle = '#80664d'; ctx.fillRect(b.x + 42, b.y + 94, 13, 13); ctx.fillRect(b.x + 78, b.y + 94, 13, 13); ctx.fillRect(b.x + 170, b.y + 96, 13, 13); ctx.fillRect(b.x + 204, b.y + 96, 13, 13)
    if (b.kind === 'cafe') { ctx.fillStyle = '#f2e5c9'; ctx.fillRect(b.x + 100, b.y + 18, 30, 12); ctx.fillStyle = '#8c5c43'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('CAFE', b.x + 115, b.y + 27) }
  } else {
    ctx.fillStyle = b.roof
    rounded(ctx, b.x + 8, b.y + 8, b.w - 16, b.h - 16, isHome ? 6 : 8); ctx.fill()
  }
  if (isHome) {
    ctx.fillStyle = '#d9d0bb'
    ctx.fillRect(b.x + b.w / 2 - 22, b.y + b.h - 12, 44, 28)
    ctx.fillStyle = '#e8e0ca'; ctx.fillRect(b.x + 20, b.y + 23, 34, 26)
    ctx.fillStyle = 'rgba(235,242,224,.6)'
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(b.x + 24 + i * 10, b.y + b.h + 8, 3, 0, Math.PI * 2); ctx.fill() }
  } else {
    // Rooftop mechanical core and skylights.
    ctx.fillStyle = 'rgba(233,239,229,.22)'
    for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
      ctx.fillRect(b.x + 24 + col * 34, b.y + 26 + row * 34, 22, 20)
    }
    ctx.fillStyle = '#56696b'
    ctx.fillRect(b.x + b.w - 72, b.y + 22, 44, 34)
    ctx.fillStyle = '#a8b4ac'
    ctx.fillRect(b.x + b.w - 66, b.y + 28, 32, 22)
    if (b.floors >= 6) {
      ctx.strokeStyle = 'rgba(239,239,219,.7)'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 30, 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = 'rgba(245,245,224,.75)'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('H', b.x + b.w / 2, b.y + b.h / 2 + 4)
    }
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2
    ctx.strokeRect(b.x + 10, b.y + 10, b.w - 20, b.h - 20)
  }
  ctx.restore()
}
function drawInteriorRoof(ctx, b, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha
  ctx.fillStyle = b.roof; rounded(ctx, b.x + 8, b.y + 8, b.w - 16, b.h - 16, 7); ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 3; ctx.stroke()
  ctx.fillStyle = '#e6d8bd'; ctx.fillRect(b.x + b.w / 2 - 24, b.y + b.h - 10, 48, 20)
  ctx.fillStyle = '#5a4535'; ctx.fillRect(b.x + b.w / 2 - 18, b.y + b.h - 9, 36, 18)
  ctx.restore()
}
function drawTree(ctx, tree) {
  ctx.save(); ctx.translate(tree.x, tree.y)
  ctx.fillStyle = 'rgba(36,53,39,.2)'; ctx.beginPath(); ctx.ellipse(10, 15, tree.r * 1.12, tree.r * .82, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#81694b'; ctx.fillRect(-5, -3, 10, 28)
  ctx.fillStyle = '#426f4e'; ctx.beginPath(); ctx.arc(0, -7, tree.r, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#57865c'; ctx.beginPath(); ctx.arc(-tree.r * .25, -tree.r * .3, tree.r * .58, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(239,244,215,.1)'; ctx.beginPath(); ctx.arc(-tree.r * .34, -tree.r * .43, tree.r * .25, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}
function buildMapCache() {
  const cache = document.createElement('canvas')
  cache.width = WORLD.width
  cache.height = WORLD.height
  const ctx = cache.getContext('2d', { alpha: false })
  const sea = ctx.createLinearGradient(0, 0, WORLD.width, WORLD.height)
  sea.addColorStop(0, '#4f91a4'); sea.addColorStop(.55, '#397d94'); sea.addColorStop(1, '#285f79')
  ctx.fillStyle = sea; ctx.fillRect(0, 0, WORLD.width, WORLD.height)

  // Island and the continuous golden shoreline.
  ctx.fillStyle = '#d7b77b'; rounded(ctx, 145, 145, 4510, 3310, 170); ctx.fill()
  ctx.fillStyle = '#8bab79'; rounded(ctx, 305, 305, 4190, 2990, 112); ctx.fill()
  ctx.fillStyle = '#91ad7e'; ctx.fillRect(320, 320, 4160, 2480)
  // Southern beach is intentionally broad and unobstructed.
  ctx.fillStyle = '#dfc38d'; ctx.fillRect(320, 2780, 4160, 510)
  ctx.fillStyle = 'rgba(255,246,214,.35)'
  for (let i = 0; i < 110; i++) {
    const x = 350 + ((i * 173) % 4100), y = 2810 + ((i * 97) % 450)
    ctx.beginPath(); ctx.ellipse(x, y, 8 + (i % 4) * 3, 2, (i % 5) * .2, 0, Math.PI * 2); ctx.fill()
  }

  // Soft lawn texture and small flower clusters, kept away from roads/building footprints.
  for (let i = 0; i < 620; i++) {
    const x = 360 + (i * 137) % 4070, y = 360 + (i * 83) % 2350
    const onRoad = ROADS.some(r => x > r.x - 20 && x < r.x + r.w + 20 && y > r.y - 20 && y < r.y + r.h + 20)
    const onBuilding = BUILDINGS.some(b => x > b.x - 25 && x < b.x + b.w + 25 && y > b.y - 25 && y < b.y + b.h + 25)
    if (onRoad || onBuilding) continue
    ctx.fillStyle = i % 3 ? 'rgba(225,239,195,.12)' : 'rgba(57,104,64,.13)'
    ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2); ctx.fill()
    if (i % 29 === 0) {
      ctx.fillStyle = ['#f0d9a0', '#e7b7a9', '#e9e5cf'][i % 3]
      ctx.beginPath(); ctx.arc(x + 4, y - 3, 2.2, 0, Math.PI * 2); ctx.fill()
    }
  }
  // Residential parking bays beside the upper neighbourhood street.
  ctx.strokeStyle = 'rgba(244,240,218,.62)'; ctx.lineWidth = 3
  for (let x = 3300; x < 4260; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 630); ctx.lineTo(x, 660); ctx.stroke()
  }
  ctx.beginPath(); ctx.moveTo(3290, 630); ctx.lineTo(4270, 630); ctx.stroke()

  // Residential garden plots and clean road grid.
  for (const b of BUILDINGS.filter(item => item.kind === 'home')) drawBuilding(ctx, b)
  for (const road of ROADS) {
    ctx.fillStyle = '#c2c3b5'
    rounded(ctx, road.x - 17, road.y - 17, road.w + 34, road.h + 34, 12); ctx.fill()
    ctx.fillStyle = '#626c6d'
    rounded(ctx, road.x, road.y, road.w, road.h, 8); ctx.fill()
    ctx.strokeStyle = 'rgba(246,244,225,.8)'; ctx.lineWidth = 4; ctx.setLineDash([26, 24])
    ctx.beginPath()
    if (road.w > road.h) { ctx.moveTo(road.x + 12, road.y + road.h / 2); ctx.lineTo(road.x + road.w - 12, road.y + road.h / 2) }
    else { ctx.moveTo(road.x + road.w / 2, road.y + 12); ctx.lineTo(road.x + road.w / 2, road.y + road.h - 12) }
    ctx.stroke(); ctx.setLineDash([])
  }
  // Downtown buildings, set back from sidewalks.
  for (const b of BUILDINGS.filter(item => item.kind === 'tower')) drawBuilding(ctx, b)

  // Zebra crossings at the principal intersections.
  const crossings = [
    [1950, 700, 112, 90, 'h'], [1950, 1260, 112, 90, 'h'],
    [1950, 1880, 112, 90, 'h'], [3000, 680, 126, 90, 'h'],
    [3000, 1040, 126, 90, 'h'], [3000, 1400, 126, 90, 'h'],
    [3000, 1760, 126, 90, 'h'], [3000, 2120, 126, 90, 'h']
  ]
  ctx.fillStyle = 'rgba(245,244,228,.82)'
  for (const [x, y, w, h] of crossings) {
    for (let i = 0; i < 6; i++) {
      if (w < h) ctx.fillRect(x - 5, y + i * 14, w + 10, 7)
      else ctx.fillRect(x + i * 14, y - 5, 7, h + 10)
    }
  }

  // Central civic plaza with pale stone rings and diagonal paths.
  ctx.fillStyle = '#c9c5b0'; ctx.beginPath(); ctx.ellipse(PLAZA.x, PLAZA.y, 445, 370, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#ded9c6'; ctx.beginPath(); ctx.ellipse(PLAZA.x, PLAZA.y, 420, 346, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#b4ad96'; ctx.lineWidth = 5
  ctx.beginPath(); ctx.ellipse(PLAZA.x, PLAZA.y, 360, 295, 0, 0, Math.PI * 2); ctx.stroke()
  ctx.strokeStyle = '#bdb69f'; ctx.lineWidth = 22; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(PLAZA.x - 290, PLAZA.y - 240); ctx.lineTo(PLAZA.x + 290, PLAZA.y + 240); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(PLAZA.x + 290, PLAZA.y - 240); ctx.lineTo(PLAZA.x - 290, PLAZA.y + 240); ctx.stroke()
  ctx.fillStyle = '#91a97c'
  for (const tree of ALL_TREES.filter(t => t.y > 1300 && t.y < 2200 && t.x > 1850 && t.x < 3000)) {
    ctx.beginPath(); ctx.arc(tree.x, tree.y, 47, 0, Math.PI * 2); ctx.fill()
  }
  for (const bench of BENCHES) {
    ctx.save(); ctx.translate(bench.x, bench.y); ctx.rotate(bench.a)
    ctx.fillStyle = '#70553c'; ctx.fillRect(-28, -9, 56, 18)
    ctx.fillStyle = '#b4875d'; ctx.fillRect(-26, -7, 52, 12)
    ctx.fillStyle = '#584633'; ctx.fillRect(-22, 10, 6, 12); ctx.fillRect(16, 10, 6, 12)
    ctx.restore()
  }
  // Fountain basin; water and jets are animated in the frame loop.
  ctx.fillStyle = '#a8b5a9'; ctx.beginPath(); ctx.arc(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.r + 15, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#6b9eaa'; ctx.beginPath(); ctx.arc(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.r, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#e2dfcf'; ctx.beginPath(); ctx.arc(FOUNTAIN.x, FOUNTAIN.y, 13, 0, Math.PI * 2); ctx.fill()

  // Palm silhouettes and tidy beach parasols.
  for (const palm of ALL_TREES.filter(t => t.y > 2780)) {
    ctx.save(); ctx.translate(palm.x, palm.y)
    ctx.fillStyle = '#8a704c'; ctx.fillRect(-5, -5, 10, 35)
    ctx.strokeStyle = '#4c7854'; ctx.lineWidth = 8
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a) * 18, Math.sin(a) * 15 - 15, Math.cos(a) * 43, Math.sin(a) * 31 - 14); ctx.stroke()
    }
    ctx.restore()
  }
  const umbrellas = [[700, 2910], [1120, 3160], [1540, 2900], [2050, 3160], [2520, 2910], [2960, 3160], [3410, 2910], [4200, 3150]]
  const umbrellaColors = ['#c77e68', '#d9bd76', '#6e9290', '#b77d82']
  umbrellas.forEach(([x, y], i) => {
    ctx.fillStyle = '#8d7656'; ctx.fillRect(x - 2, y, 4, 36)
    ctx.fillStyle = umbrellaColors[i % umbrellaColors.length]
    ctx.beginPath(); ctx.moveTo(x - 28, y); ctx.quadraticCurveTo(x, y - 34, x + 28, y); ctx.closePath(); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 25); ctx.lineTo(x, y); ctx.stroke()
  })

  // Wooden pier reaches into the sea; the collision system keeps players on its deck.
  ctx.fillStyle = 'rgba(28,43,42,.24)'; ctx.fillRect(DOCK.x + 12, DOCK.y + 14, DOCK.w, DOCK.h)
  ctx.fillStyle = '#76583c'; ctx.fillRect(DOCK.x, DOCK.y, DOCK.w, DOCK.h)
  ctx.fillStyle = '#b18459'; ctx.fillRect(DOCK.x + 9, DOCK.y, DOCK.w - 18, DOCK.h)
  ctx.strokeStyle = '#d5ad7d'; ctx.lineWidth = 3
  for (let y = DOCK.y + 8; y < DOCK.y + DOCK.h; y += 20) { ctx.beginPath(); ctx.moveTo(DOCK.x + 10, y); ctx.lineTo(DOCK.x + DOCK.w - 10, y); ctx.stroke() }
  ctx.fillStyle = '#6d5038'
  for (let y = DOCK.y + 18; y < DOCK.y + DOCK.h; y += 80) { ctx.fillRect(DOCK.x - 5, y, 12, 12); ctx.fillRect(DOCK.x + DOCK.w - 7, y, 12, 12) }

  for (const light of STREETLIGHTS) {
    ctx.fillStyle = '#53645a'; ctx.fillRect(light.x - 3, light.y - 3, 6, 23)
    ctx.fillStyle = '#e6d9a8'; ctx.beginPath(); ctx.arc(light.x, light.y - 7, 8, 0, Math.PI * 2); ctx.fill()
  }
  for (const tree of ALL_TREES.filter(t => t.y < 2780)) drawTree(ctx, tree)

  // District signboards.
  ctx.font = '700 24px "DM Sans", sans-serif'; ctx.fillStyle = 'rgba(52,76,57,.7)'
  ctx.fillText('DOWNTOWN', 980, 350)
  ctx.fillText('RESIDENTIAL', 3570, 350)
  ctx.fillText('CITY PLAZA', 2290, 1260)
  ctx.fillText('SOUTH BEACH', 2280, 2740)
  return cache
}

export default function GameCanvas({ joined, player, players, localChat, safeMode, isChatOpenRef, onMove, onSelectPlayer, onEmote }) {
  const canvasRef = useRef(null)
  const minimapRef = useRef(null)
  const mapCacheRef = useRef(null)
  const keysRef = useRef(new Set())
  const positionRef = useRef(getSpawnPoint())
  const cameraRef = useRef({ x: 0, y: 0 })
  const remoteRef = useRef(new Map())
  const avatarCacheRef = useRef(new Map())
  const avatarSourceRef = useRef(new Map())
  const playerRef = useRef(player)
  const localChatRef = useRef(localChat)
  const safeModeRef = useRef(safeMode)
  const lastSendRef = useRef(0)
  const lastPositionRef = useRef({ x: NaN, y: NaN })
  const particlesRef = useRef([])

  playerRef.current = player
  localChatRef.current = localChat
  safeModeRef.current = safeMode

  useEffect(() => {
    const down = (event) => {
      const key = event.key.toLowerCase()
      if (isChatOpenRef.current) return
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault()
        keysRef.current.add(key)
      }
    }
    const up = (event) => keysRef.current.delete(event.key.toLowerCase())
    const blur = () => keysRef.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [isChatOpenRef])

  useEffect(() => {
    if (player?.teleportAt) {
      positionRef.current.x = Number.isFinite(player.x) ? player.x : positionRef.current.x
      positionRef.current.y = Number.isFinite(player.y) ? player.y : positionRef.current.y
    }
  }, [player?.teleportAt])

  useEffect(() => {
    const active = new Set()
    const decode = async (id, source) => {
      if (!source) { avatarCacheRef.current.delete(id); avatarSourceRef.current.delete(id); return }
      if (avatarSourceRef.current.get(id) === source) return
      avatarSourceRef.current.set(id, source)
      const image = await decodeAvatar(source)
      if (avatarSourceRef.current.get(id) === source) {
        if (image) avatarCacheRef.current.set(id, image)
        else avatarCacheRef.current.delete(id)
      }
    }
    decode('__self__', player?.avatar)
    for (const peer of players) {
      active.add(peer.id)
      decode(peer.id, peer.avatar)
    }
    for (const id of avatarSourceRef.current.keys()) {
      if (id !== '__self__' && !active.has(id)) {
        avatarSourceRef.current.delete(id)
        avatarCacheRef.current.delete(id)
      }
    }
  }, [player?.avatar, players])

  useEffect(() => {
    const map = remoteRef.current
    for (const peer of players) {
      const existing = map.get(peer.id)
      if (existing) Object.assign(existing, peer, { x: existing.x, y: existing.y, targetX: peer.targetX ?? peer.x, targetY: peer.targetY ?? peer.y })
      else map.set(peer.id, { ...peer, x: peer.targetX ?? peer.x, y: peer.targetY ?? peer.y, targetX: peer.targetX ?? peer.x, targetY: peer.targetY ?? peer.y })
    }
    for (const id of map.keys()) if (!players.some(peer => peer.id === id)) map.delete(id)
  }, [players])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d', { alpha: false })
    let raf = 0, alive = true, previous = 0, elapsed = 0
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr))
      canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    if (!mapCacheRef.current) mapCacheRef.current = buildMapCache()
    const mapCacheCanvas = mapCacheRef.current

    const drawAvatar = (p, id, x, y) => {
      const image = safeModeRef.current ? null : avatarCacheRef.current.get(id)
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(p.scale || 1, p.scale || 1)
      if (p.fling) ctx.rotate(Math.sin(Date.now() / 55) * .72)
      ctx.fillStyle = 'rgba(24,34,29,.22)'
      ctx.beginPath(); ctx.ellipse(2, 12, 18, 8, 0, 0, Math.PI * 2); ctx.fill()
      if (image && image.complete && image.naturalWidth > 0) {
        ctx.save()
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.clip()
        ctx.drawImage(image, -15, -15, 30, 30)
        ctx.restore()
        ctx.strokeStyle = '#45514a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke()
      } else {
        ctx.fillStyle = '#92999c'; ctx.strokeStyle = '#4b5557'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
        ctx.fillStyle = '#fff'; ctx.font = '800 17px Manrope, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 1)
      }
      if (p.fling) { ctx.font = 'bold 15px sans-serif'; ctx.fillStyle = '#f8e7a1'; ctx.fillText('✦', -23, -20); ctx.fillText('✧', 22, 18) }
      const ping = id === '__self__' ? p.avgPing : p.ping
      const pingLabel = ping == null ? (id === '__self__' ? 'ONLINE' : '—') : Math.round(ping) + 'ms'
      const label = (p.name || 'Guest') + '   •   ' + (p.region || 'GLOBAL') + '   •   ' + pingLabel
      ctx.font = '700 11px "DM Sans", sans-serif'
      const width = Math.min(250, ctx.measureText(label).width + 22)
      if (p.isAdmin) { ctx.shadowColor = '#facc15'; ctx.shadowBlur = 13; ctx.strokeStyle = 'rgba(250,204,21,.9)'; ctx.lineWidth = 1.5 }
      ctx.fillStyle = p.isAdmin ? 'rgba(43,34,12,.94)' : 'rgba(26,39,31,.88)'
      rounded(ctx, -width / 2, -46, width, 22, 8); ctx.fill(); if (p.isAdmin) ctx.stroke()
      ctx.fillStyle = p.isAdmin ? '#facc15' : (id === '__self__' && ping == null ? '#79c98d' : '#f3f4ec'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(label, 0, -35, width - 15)
      ctx.shadowBlur = 0
      ctx.fillStyle = id === '__self__' && ping == null ? '#79c98d' : pingColor(ping); ctx.beginPath(); ctx.arc(width / 2 - 8, -35, 3, 0, Math.PI * 2); ctx.fill()

      if (p.isAdmin) {
        ctx.fillStyle = '#facc15'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center'
        ctx.fillText('♛', 0, -59 + Math.sin(Date.now() / 350) * 2)
        ctx.shadowColor = '#facc15'; ctx.shadowBlur = 12
        ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(250,204,21,.72)'; ctx.lineWidth = 2; ctx.stroke(); ctx.shadowBlur = 0
      }
      if (p.scale && p.scale !== 1) { /* scale is applied by the avatar transform below */ }
      if (p.emote && p.emoteUntil > Date.now()) {
        ctx.font = '30px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.emote, 0, -88 - Math.abs(Math.sin(Date.now() / 110)) * 8)
      }
      if (p.jailed) {
        ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 3
        for (let i = -18; i <= 18; i += 9) { ctx.beginPath(); ctx.moveTo(i, -22); ctx.lineTo(i, 23); ctx.stroke() }
        ctx.strokeRect(-22, -22, 44, 45)
      }
      if (p.frozenUntil > Date.now()) { ctx.fillStyle = 'rgba(125,211,252,.38)'; ctx.fillRect(-21, -21, 42, 42); ctx.strokeStyle = '#7dd3fc'; ctx.strokeRect(-21, -21, 42, 42) }
      const bubble = p.chatText && p.chatExpiresAt > Date.now() ? p.chatText : ''
      if (bubble) {
        const alpha = clamp((p.chatExpiresAt - Date.now()) / 700, 0, 1)
        ctx.globalAlpha = alpha
        ctx.font = '600 12px "DM Sans", sans-serif'
        const text = bubble.length > 54 ? bubble.slice(0, 51) + '…' : bubble
        const bw = Math.min(210, ctx.measureText(text).width + 24)
        ctx.fillStyle = p.isAdmin ? 'rgba(42,32,10,.96)' : '#fffdf7'; rounded(ctx, -bw / 2, -77, bw, 25, 9); ctx.fill(); if (p.isAdmin) { ctx.strokeStyle = '#facc15'; ctx.stroke() }
        ctx.fillStyle = p.isAdmin ? '#facc15' : '#334137'; ctx.textAlign = 'center'; ctx.fillText(text, 0, -64, bw - 12)
      }
      ctx.restore()
    }

    const drawWaves = (time) => {
      ctx.strokeStyle = 'rgba(255,255,255,.48)'
      ctx.lineWidth = 3
      for (let i = 0; i < 68; i++) {
        const shift = (i * 71 + time * 27) % 480
        const along = (i * 137 + time * 13) % 4380 + 210
        const pulse = Math.sin(time * 1.4 + i) * 7
        // Four soft foam bands just outside the sand.
        ctx.beginPath(); ctx.moveTo(along, 150 + shift * .12 + pulse); ctx.lineTo(along + 22, 153 + shift * .12 + pulse); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(along, 3448 - shift * .12 + pulse); ctx.lineTo(along + 22, 3451 - shift * .12 + pulse); ctx.stroke()
        const sideY = 320 + ((i * 59 + time * 18) % 2950)
        ctx.beginPath(); ctx.moveTo(148 + pulse, sideY); ctx.lineTo(151 + pulse, sideY + 18); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(4648 + pulse, sideY); ctx.lineTo(4651 + pulse, sideY + 18); ctx.stroke()
      }
    }

    const drawFountain = (time) => {
      ctx.save(); ctx.translate(FOUNTAIN.x, FOUNTAIN.y)
      ctx.strokeStyle = 'rgba(225,248,239,.68)'; ctx.lineWidth = 3
      for (let i = 0; i < 3; i++) {
        const radius = 20 + ((time * 18 + i * 28) % 58)
        ctx.globalAlpha = 1 - (radius - 20) / 58
        ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = '#dce9dd'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }

    const drawMinimap = (cam) => {
      const mini = minimapRef.current
      if (!mini) return
      const mctx = mini.getContext('2d')
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const width = mini.clientWidth, height = mini.clientHeight
      if (mini.width !== Math.round(width * dpr) || mini.height !== Math.round(height * dpr)) {
        mini.width = Math.round(width * dpr); mini.height = Math.round(height * dpr)
      }
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      mctx.clearRect(0, 0, width, height)
      mctx.fillStyle = '#3c7b8d'; mctx.fillRect(0, 0, width, height)
      const sx = width / WORLD.width, sy = height / WORLD.height
      mctx.fillStyle = '#d9bd83'; mctx.fillRect(5, 5, width - 10, height - 10)
      mctx.fillStyle = '#8eaa7c'; mctx.fillRect(10, 10, width - 20, height - 30)
      mctx.fillStyle = '#dfc38d'; mctx.fillRect(10, height - 27, width - 20, 17)
      mctx.fillStyle = '#606d6e'
      for (const road of ROADS) mctx.fillRect(road.x * sx, road.y * sy, road.w * sx, road.h * sy)
      mctx.fillStyle = '#d8d3c1'; mctx.beginPath(); mctx.ellipse(PLAZA.x * sx, PLAZA.y * sy, PLAZA.rx * sx, PLAZA.ry * sy, 0, 0, Math.PI * 2); mctx.fill()
      mctx.fillStyle = '#7d9a74'
      for (const b of BUILDINGS) mctx.fillRect(b.x * sx, b.y * sy, b.w * sx, b.h * sy)
      const self = positionRef.current
      mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.arc(self.x * sx, self.y * sy, 3.2, 0, Math.PI * 2); mctx.fill()
      mctx.strokeStyle = '#26382d'; mctx.lineWidth = 1.5; mctx.stroke()
      mctx.fillStyle = '#e9a18c'
      for (const peer of remoteRef.current.values()) { mctx.beginPath(); mctx.arc(peer.x * sx, peer.y * sy, 2.7, 0, Math.PI * 2); mctx.fill() }
      mctx.strokeStyle = 'rgba(255,255,255,.75)'; mctx.lineWidth = 1
      mctx.strokeRect(cam.x * sx, cam.y * sy, Math.min(WORLD.width, canvas.clientWidth) * sx, Math.min(WORLD.height, canvas.clientHeight) * sy)
    }

    const draw = (now) => {
      if (!alive) return
      const dt = Math.min((now - (previous || now)) / 1000, .04)
      previous = now
      elapsed += dt
      const width = canvas.clientWidth, height = canvas.clientHeight
      const pos = positionRef.current
      if (isChatOpenRef.current) keysRef.current.clear()
      if (joined) {
        const keys = keysRef.current
        const dx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0)
        const dy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0)
        const frozen = playerRef.current?.jailed || (playerRef.current?.frozenUntil || 0) > Date.now() || Boolean(playerRef.current?.grabbedBy)
        if (dx || dy) {
          const magnitude = Math.hypot(dx, dy)
          const sprint = keys.has('shift')
          const step = (sprint ? 330 : 220) * dt
          const nextX = pos.x + dx / magnitude * step
          const nextY = pos.y + dy / magnitude * step
          if (!frozen) { if (dx && isWalkable(nextX, pos.y)) pos.x = nextX; if (dy && isWalkable(pos.x, nextY)) pos.y = nextY }
        }
      } else {
        pos.x = getSpawnPoint().x
        pos.y = getSpawnPoint().y
      }
      const fling = playerRef.current?.fling
      if (fling && joined) {
        fling.vy += 1200 * dt
        pos.x += fling.vx * dt; pos.y += fling.vy * dt
        if (!isWalkable(pos.x, pos.y)) { fling.vx *= -.55; fling.vy *= -.45; pos.x = clamp(pos.x, 180, WORLD.width - 180); pos.y = clamp(pos.y, 180, WORLD.height - 180) }
        if (Math.abs(fling.vx) + Math.abs(fling.vy) < 90) playerRef.current.fling = null
        if (Math.random() < .6) particlesRef.current.push({ x: pos.x, y: pos.y + 8, life: .7, kind: 'dust' })
      }
      const cam = cameraRef.current
      const targetX = clamp(pos.x - width / 2, 0, WORLD.width - width)
      const targetY = clamp(pos.y - height / 2, 0, WORLD.height - height)
      const smoothing = 1 - Math.pow(.001, dt)
      cam.x += (targetX - cam.x) * smoothing
      cam.y += (targetY - cam.y) * smoothing
      const camX = Math.round(cam.x), camY = Math.round(cam.y)

      // Draw only the camera viewport from the pre-rendered 4800x3600 static cache.
      ctx.clearRect(0, 0, width, height)
      const sourceX = clamp(camX, 0, WORLD.width - 1)
      const sourceY = clamp(camY, 0, WORLD.height - 1)
      const sourceW = Math.min(width, WORLD.width - sourceX)
      const sourceH = Math.min(height, WORLD.height - sourceY)
      ctx.drawImage(mapCacheCanvas, sourceX, sourceY, sourceW, sourceH, 0, 0, sourceW, sourceH)
      ctx.save()
      ctx.translate(-camX, -camY)
      drawWaves(elapsed)
      drawFountain(elapsed)

      const left = cam.x - 90, right = cam.x + width + 90
      const top = cam.y - 110, bottom = cam.y + height + 110
      const local = playerRef.current || {}
      const localBubble = localChatRef.current
      const self = {
        ...local, x: pos.x, y: pos.y,
        chatText: localBubble?.expiresAt > Date.now() ? localBubble.text : '',
        chatExpiresAt: localBubble?.expiresAt || 0
      }
      const visible = [...remoteRef.current.values()].filter(peer => peer.targetX >= left && peer.targetX <= right && peer.targetY >= top && peer.targetY <= bottom)
      visible.sort((a, b) => a.y - b.y)
      for (const peer of remoteRef.current.values()) {
        peer.x += (peer.targetX - peer.x) * .2
        peer.y += (peer.targetY - peer.y) * .2
      }
      for (const peer of visible) drawAvatar(peer, peer.id, peer.x, peer.y)
      drawAvatar(self, '__self__', self.x, self.y)
      for (const b of INTERIOR_BUILDINGS) {
        const inHouse = pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h
        const nearbyPeer = [...remoteRef.current.values()].some(p => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h)
        drawInteriorRoof(ctx, b, inHouse || nearbyPeer ? .1 : 1)
      }
      if (Math.hypot(pos.x - FOUNTAIN.x, pos.y - FOUNTAIN.y) < 150 || (pos.x > DOCK.x && pos.x < DOCK.x + DOCK.w && pos.y > DOCK.y && pos.y < DOCK.y + DOCK.h)) {
        if (Math.random() < .22) particlesRef.current.push({ x: pos.x + (Math.random() - .5) * 24, y: pos.y + 12, life: .55, kind: 'splash' })
      }
      if (Math.random() < .12 && keysRef.current.has('shift')) particlesRef.current.push({ x: pos.x, y: pos.y + 12, life: .45, kind: 'dust' })
      particlesRef.current = particlesRef.current.filter(p => p.life > 0)
      for (const p of particlesRef.current) { p.life -= dt; ctx.globalAlpha = Math.max(0, p.life * 2); ctx.fillStyle = p.kind === 'splash' ? '#bcecf0' : '#d6c6a3'; ctx.beginPath(); ctx.arc(p.x, p.y, p.kind === 'splash' ? 3 : 4, 0, Math.PI * 2); ctx.fill() }
      ctx.globalAlpha = 1
      ctx.restore()

      drawMinimap(cam)
      if (now - lastSendRef.current >= 60 && joined) {
        lastSendRef.current = now
        const moving = keysRef.current.size > 0
        onMove(pos.x, pos.y, moving)
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
  }, [joined, onMove])

  useEffect(() => {
    const down = event => {
      const key = event.key.toLowerCase()
      if (isChatOpenRef.current) return
      const emotes = { '1': '👋', '2': '❤️', '3': '😂', '4': '🔥', '5': '😭' }
      if (emotes[key]) { onEmote?.(emotes[key]); return }
      if (key === 'shift') keysRef.current.add('shift')
    }
    const up = event => keysRef.current.delete(event.key.toLowerCase())
    const click = event => {
      if (!playerRef.current?.isAdmin) return
      const rect = canvasRef.current.getBoundingClientRect()
      const x = event.clientX - rect.left + cameraRef.current.x
      const y = event.clientY - rect.top + cameraRef.current.y
      let nearest = null, best = 32
      for (const p of remoteRef.current.values()) { const d = Math.hypot(p.x - x, p.y - y); if (d < best) { best = d; nearest = p } }
      if (nearest) onSelectPlayer?.({ id: nearest.id, name: nearest.name })
    }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    canvasRef.current?.addEventListener('pointerdown', click)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); canvasRef.current?.removeEventListener('pointerdown', click) }
  }, [isChatOpenRef, onEmote, onSelectPlayer])

  return <>
    <canvas ref={canvasRef} className="game-canvas" aria-label="BrowserHangout coastal city map"/>
    <div className="minimap-wrap"><div className="minimap-title">CITY MAP</div><canvas ref={minimapRef} className="minimap-canvas" aria-label="Minimap showing player locations"/></div>
  </>
}
