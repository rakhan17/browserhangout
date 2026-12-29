import { useEffect, useRef } from 'react'
import {
  BENCHES, BUILDINGS, COAST, FLOWER_BEDS, FOUNTAIN, getSpawnPoint,
  isWalkable, PARK, PLAZA, ROADS, ROCKS, TREES, WATERFALL, WORLD
} from '../utils/mapData'
import { decodeAvatar } from '../utils/avatar'

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const flag = (code) => /^[A-Z]{2}$/.test(code || '') && code !== 'EU' && code !== 'XX'
  ? String.fromCodePoint(...[...code].map((letter) => 127397 + letter.charCodeAt(0)))
  : '🌐'

function rounded(ctx, x, y, width, height, radius) {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
}

function drawTree(ctx, tree) {
  ctx.fillStyle = 'rgba(28,48,35,.20)'
  ctx.beginPath()
  ctx.ellipse(tree.x + 7, tree.y + 13, tree.r * 1.12, tree.r * .78, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#765c42'
  ctx.fillRect(tree.x - 4, tree.y + 3, 8, 17)
  ctx.fillStyle = '#315d40'
  ctx.beginPath()
  ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#47764e'
  ctx.beginPath()
  ctx.arc(tree.x - tree.r * .23, tree.y - tree.r * .25, tree.r * .64, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(196,220,154,.22)'
  ctx.beginPath()
  ctx.arc(tree.x - tree.r * .33, tree.y - tree.r * .38, tree.r * .25, 0, Math.PI * 2)
  ctx.fill()
}

function buildMap() {
  const canvas = document.createElement('canvas')
  canvas.width = WORLD.width
  canvas.height = WORLD.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  // A full-size residential district inspired by the uploaded isometric town plan.
  ctx.fillStyle = '#78915e'
  ctx.fillRect(0, 0, WORLD.width, WORLD.height)
  for (let i = 0; i < 5400; i++) {
    const x = 90 + (i * 197) % 3020
    const y = 90 + (i * 113) % 4420
    ctx.fillStyle = i % 3 ? 'rgba(38,75,48,.09)' : 'rgba(229,232,177,.12)'
    ctx.beginPath()
    ctx.ellipse(x, y, 2 + i % 3, 1.2 + i % 2, (i % 7) * .19, 0, Math.PI * 2)
    ctx.fill()
  }

  // Soft perimeter planting, tree belts and green verges.
  ctx.fillStyle = '#667f52'
  ctx.fillRect(70, 70, WORLD.width - 140, 34)
  ctx.fillRect(70, WORLD.height - 104, WORLD.width - 140, 34)
  ctx.fillRect(70, 70, 34, WORLD.height - 140)
  ctx.fillRect(WORLD.width - 104, 70, 34, WORLD.height - 140)

  // Road beds and raised sidewalks.
  for (const r of ROADS) {
    const pad = r.major ? 19 : 15
    ctx.fillStyle = '#bdbba9'
    rounded(ctx, r.x - pad, r.y - pad, r.width + pad * 2, r.height + pad * 2, 17)
    ctx.fill()
    ctx.fillStyle = '#777d7d'
    rounded(ctx, r.x, r.y, r.width, r.height, 10)
    ctx.fill()
    ctx.strokeStyle = 'rgba(247,242,220,.42)'
    ctx.lineWidth = 2
    rounded(ctx, r.x + 7, r.y + 7, r.width - 14, r.height - 14, 7)
    ctx.stroke()
    if (r.width > r.height) {
      ctx.strokeStyle = 'rgba(242,236,210,.55)'
      ctx.lineWidth = 3
      ctx.setLineDash([24, 25])
      ctx.beginPath()
      ctx.moveTo(r.x + 20, r.y + r.height / 2)
      ctx.lineTo(r.x + r.width - 20, r.y + r.height / 2)
      ctx.stroke()
      ctx.setLineDash([])
      // Zebra crossings at the edges of the intersections.
      for (const side of [r.x + 24, r.x + r.width - 78]) {
        for (let stripe = 0; stripe < 5; stripe++) {
          ctx.fillStyle = 'rgba(246,244,226,.78)'
          ctx.fillRect(side + stripe * 10, r.y + 13, 6, r.height - 26)
        }
      }
    } else {
      ctx.strokeStyle = 'rgba(242,236,210,.55)'
      ctx.lineWidth = 3
      ctx.setLineDash([24, 25])
      ctx.beginPath()
      ctx.moveTo(r.x + r.width / 2, r.y + 18)
      ctx.lineTo(r.x + r.width / 2, r.y + r.height - 18)
      ctx.stroke()
      ctx.setLineDash([])
    }
  }

  // Residential plots: lawns, paths, fences and cleanly separated houses.
  for (const house of BUILDINGS) {
    const { x, y, width: w, height: h } = house
    ctx.fillStyle = 'rgba(31,48,34,.18)'
    rounded(ctx, x - 17, y - 14, w + 34, h + 32, 10)
    ctx.fill()
    ctx.fillStyle = '#91a873'
    rounded(ctx, x - 13, y - 10, w + 26, h + 22, 8)
    ctx.fill()
    ctx.strokeStyle = 'rgba(235,233,205,.6)'
    ctx.lineWidth = 2
    ctx.setLineDash([6, 5])
    rounded(ctx, x - 10, y - 7, w + 20, h + 16, 7)
    ctx.stroke()
    ctx.setLineDash([])
    // Small paved entrance path.
    ctx.fillStyle = '#c2bca8'
    if (house.doorSide === 'south') ctx.fillRect(x + w / 2 - 10, y + h, 20, 20)
    else ctx.fillRect(x + w, y + h / 2 - 10, 20, 20)

    // House shadow and walls.
    ctx.fillStyle = 'rgba(30,39,32,.25)'
    rounded(ctx, x + 9, y + 12, w, h, 7)
    ctx.fill()
    ctx.fillStyle = house.wall
    rounded(ctx, x, y, w, h, 6)
    ctx.fill()
    ctx.strokeStyle = 'rgba(69,69,59,.42)'
    ctx.lineWidth = 2
    ctx.stroke()

    // Roof with a restrained isometric ridge and subtle panel highlights.
    ctx.fillStyle = house.roof
    ctx.beginPath()
    ctx.moveTo(x - 5, y + 12)
    ctx.lineTo(x + w * .5, y - 17)
    ctx.lineTo(x + w + 5, y + 12)
    ctx.lineTo(x + w + 5, y + h - 5)
    ctx.lineTo(x + w * .5, y + h * .62)
    ctx.lineTo(x - 5, y + h - 5)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,.26)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x + w * .5, y - 13)
    ctx.lineTo(x + w * .5, y + h * .62)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(42,42,39,.2)'
    ctx.lineWidth = 1
    for (let line = 1; line < 4; line++) {
      ctx.beginPath()
      ctx.moveTo(x + 8, y + line * 22)
      ctx.lineTo(x + w - 8, y + line * 22)
      ctx.stroke()
    }
    // Door and window hints.
    ctx.fillStyle = '#6b5745'
    if (house.doorSide === 'south') ctx.fillRect(x + w / 2 - 9, y + h - 24, 18, 24)
    else ctx.fillRect(x + w - 18, y + h / 2 - 12, 18, 24)
    ctx.fillStyle = '#9ec5c5'
    ctx.fillRect(x + 14, y + 28, 19, 15)
    ctx.fillRect(x + w - 34, y + 28, 19, 15)
    ctx.strokeStyle = 'rgba(255,255,255,.5)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(x + 14, y + 28, 19, 15)
    ctx.strokeRect(x + w - 34, y + 28, 19, 15)
  }

  // The central park is deliberately larger than the old isolated garden.
  ctx.fillStyle = '#55754e'
  rounded(ctx, PARK.x - PARK.width / 2, PARK.y - PARK.height / 2, PARK.width, PARK.height, 74)
  ctx.fill()
  ctx.fillStyle = '#92aa70'
  rounded(ctx, PARK.x - PARK.width / 2 + 16, PARK.y - PARK.height / 2 + 16, PARK.width - 32, PARK.height - 32, 62)
  ctx.fill()
  ctx.strokeStyle = 'rgba(239,234,205,.78)'
  ctx.lineWidth = 5
  rounded(ctx, PARK.x - PARK.width / 2 + 22, PARK.y - PARK.height / 2 + 22, PARK.width - 44, PARK.height - 44, 58)
  ctx.stroke()

  // Main park promenade and a generous paved plaza.
  ctx.fillStyle = '#c5c0ad'
  ctx.beginPath()
  ctx.ellipse(PLAZA.x, PLAZA.y, PLAZA.rx + 38, PLAZA.ry + 28, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e0dac8'
  ctx.beginPath()
  ctx.ellipse(PLAZA.x, PLAZA.y, PLAZA.rx, PLAZA.ry, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#b7b29f'
  ctx.lineWidth = 7
  ctx.beginPath()
  ctx.ellipse(PLAZA.x, PLAZA.y, PLAZA.rx - 42, PLAZA.ry - 34, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,.42)'
  ctx.lineWidth = 2
  for (let i = 0; i < 12; i++) {
    ctx.beginPath()
    ctx.moveTo(PLAZA.x - 240 + i * 44, PLAZA.y - 170)
    ctx.lineTo(PLAZA.x - 240 + i * 44, PLAZA.y + 170)
    ctx.stroke()
  }

  // A stepped waterfall, reflective pond and a clear stone viewing deck.
  ctx.fillStyle = '#aaa995'
  rounded(ctx, WATERFALL.x - 208, WATERFALL.y - 88, 416, 188, 28)
  ctx.fill()
  ctx.fillStyle = '#5e8d91'
  ctx.beginPath()
  ctx.ellipse(WATERFALL.x, WATERFALL.y + 125, 245, 94, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#8fc5c0'
  rounded(ctx, WATERFALL.x - 176, WATERFALL.y - 62, 352, 122, 18)
  ctx.fill()
  ctx.fillStyle = '#d8e8df'
  for (let i = 0; i < 12; i++) {
    ctx.fillRect(WATERFALL.x - 158 + i * 28, WATERFALL.y - 55, 3, 108)
  }
  ctx.strokeStyle = 'rgba(255,255,255,.68)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(WATERFALL.x - 178, WATERFALL.y + 56)
  ctx.quadraticCurveTo(WATERFALL.x, WATERFALL.y + 87, WATERFALL.x + 178, WATERFALL.y + 56)
  ctx.stroke()

  // A restrained fountain with a broad stone lip.
  ctx.fillStyle = '#aaa995'
  ctx.beginPath()
  ctx.arc(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.r + 24, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#6fa9ae'
  ctx.beginPath()
  ctx.arc(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(246,250,236,.8)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.r - 9, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#d9d3bf'
  ctx.beginPath()
  ctx.arc(FOUNTAIN.x, FOUNTAIN.y, 13, 0, Math.PI * 2)
  ctx.fill()

  for (const bed of FLOWER_BEDS) {
    ctx.fillStyle = '#6e895b'
    ctx.beginPath()
    ctx.ellipse(bed.x, bed.y, bed.r + 8, bed.r + 3, 0, 0, Math.PI * 2)
    ctx.fill()
    const petals = ['#f4d7c9', '#f4e6ae', '#e6e8d8', '#d9c4e5']
    for (let i = 0; i < 7; i++) {
      const angle = i * Math.PI * 2 / 7
      ctx.fillStyle = petals[(i + Math.round(bed.x)) % petals.length]
      ctx.beginPath()
      ctx.arc(bed.x + Math.cos(angle) * 10, bed.y + Math.sin(angle) * 8, 3, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#e0bd6e'
    ctx.beginPath()
    ctx.arc(bed.x, bed.y, 2.8, 0, Math.PI * 2)
    ctx.fill()
  }

  for (const bench of BENCHES) {
    ctx.save()
    ctx.translate(bench.x, bench.y)
    ctx.rotate(bench.a)
    ctx.fillStyle = 'rgba(30,42,34,.22)'
    rounded(ctx, -36, -6, 72, 22, 5)
    ctx.fill()
    ctx.fillStyle = '#80583b'
    rounded(ctx, -34, -13, 68, 20, 4)
    ctx.fill()
    ctx.fillStyle = '#c39a68'
    ctx.fillRect(-29, -9, 58, 7)
    ctx.fillStyle = '#765137'
    ctx.fillRect(-29, 4, 58, 4)
    ctx.restore()
  }

  for (const rock of ROCKS) {
    ctx.fillStyle = '#89958a'
    ctx.beginPath()
    ctx.ellipse(rock.x, rock.y, rock.r, rock.r * .7, -.25, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.22)'
    ctx.beginPath()
    ctx.ellipse(rock.x - 4, rock.y - 4, rock.r * .42, rock.r * .22, -.25, 0, Math.PI * 2)
    ctx.fill()
  }

  // Tree crowns and ornamental green pockets.
  for (const tree of TREES) {
    ctx.fillStyle = 'rgba(30,47,32,.2)'
    ctx.beginPath()
    ctx.ellipse(tree.x + 7, tree.y + 12, tree.r * 1.08, tree.r * .76, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#70553d'
    ctx.fillRect(tree.x - 4, tree.y + 2, 8, 15)
    ctx.fillStyle = '#315d40'
    ctx.beginPath()
    ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#4b7950'
    ctx.beginPath()
    ctx.arc(tree.x - tree.r * .24, tree.y - tree.r * .25, tree.r * .64, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(213,230,166,.24)'
    ctx.beginPath()
    ctx.arc(tree.x - tree.r * .34, tree.y - tree.r * .38, tree.r * .22, 0, Math.PI * 2)
    ctx.fill()
  }

  // Crosswalk bars and curb cuts are drawn last for crisp intersections.
  for (const r of ROADS.filter(item => item.major && item.width > item.height)) {
    for (const crossX of [r.x + 8, r.x + r.width - 62]) {
      for (let stripe = 0; stripe < 5; stripe++) {
        ctx.fillStyle = 'rgba(250,248,231,.72)'
        ctx.fillRect(crossX + stripe * 10, r.y + 16, 6, r.height - 32)
      }
    }
  }

  return canvas
}
export default function GameCanvas({
  joined,
  player,
  players,
  localChat,
  isChatOpenRef,
  onMove,
  onSelectPlayer,
  onEmote,
  moveVector = { x: 0, y: 0 },
  sprinting = false,
  minimapVisible = true
}) {
  const canvasRef = useRef(null)
  const miniRef = useRef(null)
  const mapRef = useRef(null)
  const posRef = useRef(getSpawnPoint())
  const camRef = useRef({ x: 0, y: 0 })
  const keysRef = useRef(new Set())
  const remoteRef = useRef(new Map())
  const avatarRef = useRef(new Map())
  const avatarSrcRef = useRef(new Map())
  const playerRef = useRef(player)
  const chatRef = useRef(localChat)
  const particlesRef = useRef([])
  const controlsRef = useRef({ moveVector, sprinting, minimapVisible })
  const lastSentRef = useRef({ x: NaN, y: NaN, time: 0, moving: false })
  const teleportRef = useRef(0)
  const flingSourceRef = useRef(undefined)
  const flingRef = useRef(null)

  playerRef.current = player
  chatRef.current = localChat
  controlsRef.current = { moveVector, sprinting, minimapVisible }

  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target
      const typing = target instanceof HTMLElement && (
        target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      )
      if (isChatOpenRef.current || typing) {
        keysRef.current.clear()
        return
      }
      const key = event.key.toLowerCase()
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(key)) {
        event.preventDefault()
        keysRef.current.add(key)
      }
    }
    const onKeyUp = (event) => keysRef.current.delete(event.key.toLowerCase())
    const onBlur = () => keysRef.current.clear()
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [isChatOpenRef])

  useEffect(() => {
    if (!joined) return
    posRef.current = getSpawnPoint()
    camRef.current = { x: 0, y: 0 }
    lastSentRef.current = { x: NaN, y: NaN, time: 0, moving: false }
  }, [joined])

  useEffect(() => {
    const teleportAt = player?.teleportAt || 0
    if (teleportAt && teleportAt !== teleportRef.current) {
      teleportRef.current = teleportAt
      posRef.current = { x: player.x, y: player.y }
      flingRef.current = null
    }
  }, [player?.teleportAt, player?.x, player?.y])

  useEffect(() => {
    if (player?.fling !== flingSourceRef.current) {
      flingSourceRef.current = player?.fling || null
      flingRef.current = player?.fling ? {
        ...player.fling,
        age: Math.max(0, (Date.now() - (player.fling.startedAt || Date.now())) / 1000)
      } : null
    }
  }, [player?.fling])

  useEffect(() => {
    let alive = true
    const load = async (id, source) => {
      if (!source) {
        avatarRef.current.delete(id)
        avatarSrcRef.current.delete(id)
        return
      }
      if (avatarSrcRef.current.get(id) === source) return
      avatarSrcRef.current.set(id, source)
      const image = await decodeAvatar(source)
      if (alive && avatarSrcRef.current.get(id) === source && image) {
        avatarRef.current.set(id, image)
      }
    }

    load('__self__', player?.avatar && !player?.safeMode && !player?.ghostMode ? player.avatar : '')
    const active = new Set()
    for (const peer of players) {
      active.add(peer.id)
      load(peer.id, peer.safeMode || peer.ghostMode ? '' : peer.avatar)
    }
    for (const id of avatarSrcRef.current.keys()) {
      if (id !== '__self__' && !active.has(id)) {
        avatarSrcRef.current.delete(id)
        avatarRef.current.delete(id)
      }
    }
    return () => { alive = false }
  }, [player?.avatar, player?.safeMode, player?.ghostMode, players])

  useEffect(() => {
    const map = remoteRef.current
    const active = new Set()
    for (const peer of players) {
      if (!peer?.id) continue
      active.add(peer.id)
      const old = map.get(peer.id)
      if (old) {
        const renderX = old.x
        const renderY = old.y
        Object.assign(old, peer)
        old.x = renderX
        old.y = renderY
        old.targetX = Number.isFinite(peer.targetX) ? peer.targetX : peer.x
        old.targetY = Number.isFinite(peer.targetY) ? peer.targetY : peer.y
      } else {
        map.set(peer.id, {
          ...peer,
          x: Number.isFinite(peer.targetX) ? peer.targetX : peer.x,
          y: Number.isFinite(peer.targetY) ? peer.targetY : peer.y,
          targetX: Number.isFinite(peer.targetX) ? peer.targetX : peer.x,
          targetY: Number.isFinite(peer.targetY) ? peer.targetY : peer.y
        })
      }
    }
    for (const id of map.keys()) {
      if (!active.has(id)) map.delete(id)
    }
  }, [players])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return undefined
    let raf = 0
    let alive = true
    let last = 0
    let elapsed = 0
    let lastGhostPuff = 0
    let lastDust = 0

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const width = Math.max(1, Math.floor(canvas.clientWidth * dpr))
      const height = Math.max(1, Math.floor(canvas.clientHeight * dpr))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    observer?.observe(canvas)
    window.addEventListener('resize', resize)
    if (!mapRef.current) mapRef.current = buildMap()

    const addParticle = (x, y, color, life, radius, vx = 0, vy = 0) => {
      const particles = particlesRef.current
      if (particles.length > 220) particles.splice(0, particles.length - 220)
      particles.push({ x, y, color, life, maxLife: life, radius, vx, vy })
    }

    const drawPlayer = (peer, id, x, y, angle = 0) => {
      const ghost = Boolean(peer.ghostMode)
      const privateProfile = Boolean(peer.safeMode)
      const admin = Boolean(peer.isAdmin) && !ghost && !privateProfile
      const scale = clamp(Number(peer.scale) || 1, 0.08, 8)
      const image = (!ghost && !privateProfile) ? avatarRef.current.get(id) : null
      const emoteActive = peer.emote && peer.emoteUntil > Date.now()
      const bubble = peer.chatText && peer.chatExpiresAt > Date.now() ? peer.chatText : ''

      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      ctx.scale(scale, scale)

      // Soft ground shadow.
      ctx.fillStyle = 'rgba(23,36,28,.25)'
      ctx.beginPath()
      ctx.ellipse(2, 13, 18, 7, 0, 0, Math.PI * 2)
      ctx.fill()

      if (ghost) {
        // The grim-reaper sprite is redrawn as a clean vector silhouette.
        // Mirror the complete character when its horizontal travel direction changes.
        ctx.scale(peer.facing < 0 ? -1 : 1, 1)
        const pulse = 1 + Math.sin(elapsed * 3.4) * .045
        ctx.save()
        ctx.rotate(elapsed * .25)
        ctx.strokeStyle = 'rgba(168,125,255,.26)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(0, 7, 28 * pulse, 17, .2, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()

        // Floating robe with a soft lilac edge.
        ctx.shadowColor = 'rgba(132,82,214,.65)'
        ctx.shadowBlur = 16
        ctx.fillStyle = '#eee9f5'
        ctx.strokeStyle = '#78608f'
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.moveTo(-13, -6)
        ctx.quadraticCurveTo(-23, 8, -18, 25)
        ctx.quadraticCurveTo(-15, 30, -9, 25)
        ctx.quadraticCurveTo(-2, 33, 4, 25)
        ctx.quadraticCurveTo(12, 31, 18, 23)
        ctx.quadraticCurveTo(22, 8, 13, -7)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.shadowBlur = 0

        // Hood and dark face opening, matching the supplied reaper artwork.
        ctx.fillStyle = '#282039'
        ctx.strokeStyle = '#806b9b'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(-17, -5)
        ctx.quadraticCurveTo(-21, -28, 0, -31)
        ctx.quadraticCurveTo(22, -28, 17, -4)
        ctx.quadraticCurveTo(13, 5, 8, 8)
        ctx.lineTo(-8, 8)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = '#f8f5ff'
        ctx.beginPath()
        ctx.ellipse(-6, -12, 2.8, 4.5, -.1, 0, Math.PI * 2)
        ctx.ellipse(6, -12, 2.8, 4.5, .1, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#8d70b4'
        ctx.beginPath()
        ctx.arc(0, 0, 3, 0, Math.PI * 2)
        ctx.fill()

        // Scythe staff and curved blade.
        ctx.strokeStyle = '#bd8a63'
        ctx.lineWidth = 3.2
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(-17, 12)
        ctx.lineTo(25, -24)
        ctx.stroke()
        ctx.strokeStyle = '#d7d0e4'
        ctx.lineWidth = 4.2
        ctx.beginPath()
        ctx.moveTo(20, -23)
        ctx.quadraticCurveTo(38, -45, 51, -35)
        ctx.quadraticCurveTo(39, -39, 29, -19)
        ctx.stroke()
        ctx.strokeStyle = '#8b75a8'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(23, -22)
        ctx.quadraticCurveTo(40, -43, 48, -36)
        ctx.stroke()
      }else if (image && image.complete && image.naturalWidth > 0) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(0, 0, 15, 0, Math.PI * 2)
        ctx.clip()
        ctx.drawImage(image, -15, -15, 30, 30)
        ctx.restore()
        ctx.strokeStyle = '#dce2d6'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(0, 0, 15, 0, Math.PI * 2)
        ctx.stroke()
      } else {
        const gradient = ctx.createRadialGradient(-6, -7, 2, 0, 0, 18)
        gradient.addColorStop(0, admin ? '#ead7a5' : '#bcc3c1')
        gradient.addColorStop(1, admin ? '#9e7a3f' : '#727d7d')
        ctx.fillStyle = gradient
        ctx.strokeStyle = admin ? '#e5c47d' : '#485452'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(0, 0, 15, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = '#fff'
        ctx.font = '800 17px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('?', 0, 1)
      }

      if (admin) {
        ctx.shadowColor = 'rgba(90,220,235,.68)'
        ctx.shadowBlur = 16
        ctx.strokeStyle = 'rgba(124,226,239,.92)'
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.arc(0, 0, 21, 0, Math.PI * 2)
        ctx.stroke()
        ctx.shadowBlur = 0
        // Small cyan signal chevron, not a gold crown.
        ctx.fillStyle = '#9be8f2'
        ctx.strokeStyle = '#245a6b'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(-8, -27)
        ctx.lineTo(0, -34 + Math.sin(elapsed * 2.1) * 1.5)
        ctx.lineTo(8, -27)
        ctx.lineTo(0, -23)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
      if (emoteActive) {
        const lift = Math.abs(Math.sin(elapsed * 8)) * 8
        ctx.font = '30px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(peer.emote, 0, -54 - lift)
      }

      if (peer.jailed) {
        // Containment prism: a cool geometric cage instead of rusty bars.
        ctx.save()
        ctx.strokeStyle = 'rgba(107,211,226,.9)'
        ctx.fillStyle = 'rgba(66,153,173,.12)'
        ctx.lineWidth = 1.7
        ctx.shadowColor = 'rgba(83,205,226,.45)'
        ctx.shadowBlur = 12
        ctx.beginPath()
        ctx.moveTo(0, -29); ctx.lineTo(24, -15); ctx.lineTo(24, 15)
        ctx.lineTo(0, 29); ctx.lineTo(-24, 15); ctx.lineTo(-24, -15)
        ctx.closePath()
        ctx.fill(); ctx.stroke()
        ctx.shadowBlur = 0
        for (let offset = -12; offset <= 12; offset += 12) {
          ctx.beginPath()
          ctx.moveTo(offset, -20); ctx.lineTo(offset, 20)
          ctx.stroke()
        }
        ctx.restore()
      }

      if ((peer.frozenUntil || 0) > Date.now()) {
        ctx.save()
        ctx.fillStyle = 'rgba(113,190,224,.26)'
        ctx.strokeStyle = 'rgba(195,237,255,.9)'
        ctx.lineWidth = 2
        ctx.shadowColor = 'rgba(113,211,244,.7)'
        ctx.shadowBlur = 12
        ctx.beginPath()
        ctx.roundRect(-23, -25, 46, 50, 8)
        ctx.fill(); ctx.stroke()
        ctx.shadowBlur = 0
        ctx.strokeStyle = 'rgba(239,251,255,.75)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(-16, -9); ctx.lineTo(-5, -17); ctx.lineTo(4, -8)
        ctx.lineTo(15, -17); ctx.moveTo(-12, 12); ctx.lineTo(-3, 4)
        ctx.lineTo(8, 13); ctx.lineTo(15, 5)
        ctx.stroke()
        ctx.restore()
      }

      // A ghost has no public name, country, profile, or status label.
      if (!ghost) {
        const displayName = String(peer.name || 'Guest').replace(/\s+/g, ' ').slice(0, 28)
        const label = displayName + (privateProfile || !peer.region ? '' : '  ' + flag(peer.region))
        ctx.font = '700 11px sans-serif'
        const width = Math.min(220, ctx.measureText(label).width + (admin ? 34 : 22))
        const labelY = -47
        ctx.fillStyle = admin ? 'rgba(14,43,53,.97)' : 'rgba(19,29,42,.94)'
        rounded(ctx, -width / 2, labelY - 10, width, 21, 8)
        ctx.fill()
        if (admin) {
          ctx.strokeStyle = 'rgba(117,220,235,.88)'
          ctx.lineWidth = 1
          ctx.stroke()
          ctx.fillStyle = '#9be8f2'
          ctx.font = 'bold 12px sans-serif'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.fillText('♛', -width / 2 + 8, labelY + 1)
        }
        ctx.fillStyle = admin ? '#baf4f8' : '#f3f4ec'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, admin ? 4 : 0, labelY + 1, width - (admin ? 27 : 12))
      } else {
        ctx.fillStyle = '#d8b4fe'
        ctx.font = 'bold 11px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('?', 0, -34)
      }

      if (bubble) {
        const remaining = clamp((peer.chatExpiresAt - Date.now()) / 700, 0, 1)
        ctx.globalAlpha = remaining
        ctx.font = '600 12px sans-serif'
        const text = bubble.length > 48 ? bubble.slice(0, 45) + '…' : bubble
        const width = Math.min(210, ctx.measureText(text).width + 22)
        const bubbleY = emoteActive ? -91 : -77
        ctx.fillStyle = ghost ? 'rgba(48,18,78,.97)' : admin ? 'rgba(50,39,20,.97)' : '#fffdf7'
        rounded(ctx, -width / 2, bubbleY - 12, width, 24, 8)
        ctx.fill()
        if (ghost || admin) {
          ctx.strokeStyle = ghost ? '#a855f7' : '#e8c982'
          ctx.lineWidth = 1
          ctx.stroke()
        }
        ctx.fillStyle = ghost ? '#e9d5ff' : admin ? '#f5dfa8' : '#344238'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(text, 0, bubbleY, width - 12)
        ctx.globalAlpha = 1
      }

      ctx.restore()
    }

    const drawWaterEffects = (width, height, cx, cy) => {
      // Animated white foam traces the shoreline while the static island stays cached.
      ctx.save()
      ctx.translate(-cx, -cy)
      ctx.strokeStyle = 'rgba(239,250,233,.52)'
      ctx.lineWidth = 3
      ctx.setLineDash([18, 27])
      ctx.lineDashOffset = -elapsed * 18
      rounded(ctx, 84, 84, WORLD.width - 168, WORLD.height - 168, 164)
      ctx.stroke()
      ctx.setLineDash([])

      ctx.fillStyle = 'rgba(224,251,243,.54)'
      for (let i = 0; i < 18; i++) {
        const x = WATERFALL.x - 155 + i * 18
        const y = WATERFALL.y - 46 + ((elapsed * 130 + i * 19) % 94)
        ctx.fillRect(x, y, 2 + (i % 2), 12 + (i % 3) * 3)
      }
      ctx.strokeStyle = 'rgba(235,255,246,.65)'
      ctx.lineWidth = 2
      for (let i = 0; i < 5; i++) {
        const radius = 24 + ((elapsed * 24 + i * 27) % 84)
        ctx.globalAlpha = 1 - (radius - 24) / 84
        ctx.beginPath()
        ctx.ellipse(WATERFALL.x, WATERFALL.y + 107, radius * 1.55, radius * .55, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      for (let i = 0; i < 4; i++) {
        const radius = 17 + ((elapsed * 22 + i * 31) % 63)
        ctx.globalAlpha = 1 - (radius - 17) / 63
        ctx.beginPath()
        ctx.arc(FOUNTAIN.x, FOUNTAIN.y, radius, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.restore()
    }

    const drawMini = (cam) => {
      if (!controlsRef.current.minimapVisible) return
      const mini = miniRef.current
      if (!mini) return
      const miniCtx = mini.getContext('2d')
      if (!miniCtx) return
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const width = mini.clientWidth
      const height = mini.clientHeight
      if (mini.width !== Math.round(width * dpr) || mini.height !== Math.round(height * dpr)) {
        mini.width = Math.round(width * dpr)
        mini.height = Math.round(height * dpr)
      }
      miniCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      miniCtx.clearRect(0, 0, width, height)
      miniCtx.fillStyle = '#34778a'
      miniCtx.fillRect(0, 0, width, height)
      miniCtx.fillStyle = '#8da979'
      rounded(miniCtx, 4, 4, width - 8, height - 8, 11)
      miniCtx.fill()
      miniCtx.fillStyle = '#d7d2bf'
      miniCtx.beginPath()
      miniCtx.ellipse(width / 2, height / 2 + 3, width * .23, height * .25, 0, 0, Math.PI * 2)
      miniCtx.fill()
      miniCtx.fillStyle = '#4e8e99'
      miniCtx.beginPath()
      miniCtx.ellipse(width / 2, height * .31, width * .09, height * .065, 0, 0, Math.PI * 2)
      miniCtx.fill()
      const sx = width / WORLD.width
      const sy = height / WORLD.height
      miniCtx.fillStyle = '#fff'
      miniCtx.beginPath()
      miniCtx.arc(posRef.current.x * sx, posRef.current.y * sy, 3, 0, Math.PI * 2)
      miniCtx.fill()
      miniCtx.fillStyle = '#e7a18e'
      for (const peer of remoteRef.current.values()) {
        miniCtx.beginPath()
        miniCtx.arc(peer.x * sx, peer.y * sy, 2.5, 0, Math.PI * 2)
        miniCtx.fill()
      }
      miniCtx.strokeStyle = 'rgba(255,255,255,.72)'
      miniCtx.lineWidth = 1
      miniCtx.strokeRect(cam.x * sx, cam.y * sy, Math.min(width, canvas.clientWidth) * sx, Math.min(height, canvas.clientHeight) * sy)
    }

    const draw = (now) => {
      if (!alive) return
      const dt = Math.min((now - (last || now)) / 1000, .05)
      last = now
      elapsed += dt

      const width = canvas.clientWidth
      const height = canvas.clientHeight
      const position = posRef.current
      const currentPlayer = playerRef.current || {}
      const keys = keysRef.current
      const move = controlsRef.current.moveVector || { x: 0, y: 0 }

      if (isChatOpenRef.current) keys.clear()
      const keyX = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0)
      const keyY = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0)
      let dx = keyX + clamp(move.x || 0, -1, 1)
      let dy = keyY + clamp(move.y || 0, -1, 1)
      const magnitude = Math.hypot(dx, dy)
      if (magnitude > 1) {
        dx /= magnitude
        dy /= magnitude
      }

      const frozen = Boolean(currentPlayer.jailed) ||
        (currentPlayer.frozenUntil || 0) > Date.now() ||
        Boolean(currentPlayer.grabbedBy)

      if (joined && currentPlayer.grabTarget) {
        const alpha = 1 - Math.pow(.08, dt)
        position.x += (currentPlayer.grabTarget.x - position.x) * alpha
        position.y += (currentPlayer.grabTarget.y - position.y) * alpha
      } else if (joined && !frozen && !isChatOpenRef.current && magnitude > 0) {
        const speed = (controlsRef.current.sprinting || keys.has('shift')) ? 330 : 218
        const radius = 14 * clamp(Number(currentPlayer.scale) || 1, .65, 1.8)
        const stepX = dx * speed * dt
        const stepY = dy * speed * dt
        // Sub-stepping prevents tunnelling through small obstacles on slow frames.
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(stepX), Math.abs(stepY)) / 6))
        for (let i = 0; i < steps; i++) {
          const nextX = position.x + stepX / steps
          const nextY = position.y + stepY / steps
          if (isWalkable(nextX, position.y, radius)) position.x = nextX
          if (isWalkable(position.x, nextY, radius)) position.y = nextY
        }
      }

      // Fling runs on the target's own simulation and streams its resulting position.
      const fling = flingRef.current
      if (joined && fling) {
        fling.age += dt
        fling.vy += 1380 * dt
        const radius = 14 * clamp(Number(currentPlayer.scale) || 1, .65, 1.8)
        const flingStepX = fling.vx * dt
        const flingStepY = fling.vy * dt
        const flingSteps = Math.max(1, Math.ceil(Math.max(Math.abs(flingStepX), Math.abs(flingStepY)) / 6))
        for (let i = 0; i < flingSteps; i++) {
          const nextX = position.x + flingStepX / flingSteps
          const nextY = position.y + flingStepY / flingSteps
          if (isWalkable(nextX, position.y, radius)) position.x = nextX
          else fling.vx *= -.52
          if (isWalkable(position.x, nextY, radius)) position.y = nextY
          else fling.vy *= -.38
        }
        fling.vx *= Math.pow(.988, dt * 60)
        fling.vy *= Math.pow(.988, dt * 60)
        if (Math.random() < .65) {
          addParticle(position.x + (Math.random() - .5) * 22, position.y - 5, '#e8d6a8', .55, 2 + Math.random() * 3, (Math.random() - .5) * 35, -22)
        }
        if (fling.age > 3.2 || Math.abs(fling.vx) + Math.abs(fling.vy) < 65) {
          flingRef.current = null
          onMove(position.x, position.y, false, null)
        }
      }

      if (magnitude > .04) currentPlayer.facing = dx >= 0 ? 1 : -1
      const camera = camRef.current
      const targetX = clamp(position.x - width / 2, 0, Math.max(0, WORLD.width - width))
      const targetY = clamp(position.y - height / 2, 0, Math.max(0, WORLD.height - height))
      const cameraAlpha = 1 - Math.pow(.001, dt)
      camera.x += (targetX - camera.x) * cameraAlpha
      camera.y += (targetY - camera.y) * cameraAlpha
      const cameraX = Math.round(camera.x)
      const cameraY = Math.round(camera.y)

      ctx.fillStyle = '#28677d'
      ctx.fillRect(0, 0, width, height)
      const visibleWidth = Math.max(0, Math.min(width, WORLD.width - cameraX))
      const visibleHeight = Math.max(0, Math.min(height, WORLD.height - cameraY))
      if (visibleWidth && visibleHeight) {
        ctx.drawImage(mapRef.current, cameraX, cameraY, visibleWidth, visibleHeight, 0, 0, visibleWidth, visibleHeight)
      }

      drawWaterEffects(width, height, cameraX, cameraY)
      ctx.save()
      ctx.translate(-cameraX, -cameraY)

      // Frame-normalized interpolation: 0.2 at 60fps, stable at other refresh rates.
      const interpolation = 1 - Math.pow(.8, dt * 60)
      for (const peer of remoteRef.current.values()) {
        const previousX = peer.x
        const previousY = peer.y
        const beforeX = peer.x
        peer.x += (peer.targetX - peer.x) * interpolation
        peer.y += (peer.targetY - peer.y) * interpolation
        if (Math.abs(peer.x - beforeX) > .08) peer.facing = peer.x >= beforeX ? 1 : -1
        if (peer.ghostMode && Math.hypot(peer.x - previousX, peer.y - previousY) > .18 && now - lastGhostPuff > 35) {
          addParticle(peer.x + (Math.random() - .5) * 30, peer.y + 15, '#a855f7', .8, 3 + Math.random() * 4, (Math.random() - .5) * 18, -10 - Math.random() * 18)
          lastGhostPuff = now
        }
      }

      const local = {
        ...currentPlayer,
        facing: currentPlayer.facing || 1,
        x: position.x,
        y: position.y,
        chatText: chatRef.current?.expiresAt > Date.now() ? chatRef.current.text : '',
        chatExpiresAt: chatRef.current?.expiresAt || 0
      }
      const visiblePeers = [...remoteRef.current.values()]
        .filter((peer) => peer.x > cameraX - 100 && peer.x < cameraX + width + 100 &&
          peer.y > cameraY - 120 && peer.y < cameraY + height + 100)
        .sort((a, b) => a.y - b.y)

      for (const peer of visiblePeers) {
        const angle = peer.fling ? Math.sin(elapsed * 18) * .38 : 0
        drawPlayer(peer, peer.id, peer.x, peer.y, angle)
      }

      if (local.ghostMode && (magnitude > 0 || controlsRef.current.sprinting) && now - lastGhostPuff > 30) {
        addParticle(position.x + (Math.random() - .5) * 24, position.y + 14, '#a855f7', .9, 4 + Math.random() * 4, (Math.random() - .5) * 22, -18)
        lastGhostPuff = now
      }

      if (joined && !frozen && now - lastDust > 52 &&
          (controlsRef.current.sprinting || keys.has('shift')) && magnitude > 0) {
        addParticle(position.x, position.y + 11, '#d4c3a0', .42, 2.5 + Math.random() * 2, (Math.random() - .5) * 22, -8)
        lastDust = now
      }

      if (joined && (Math.hypot(position.x - FOUNTAIN.x, position.y - FOUNTAIN.y) < 150 ||
          Math.hypot(position.x - WATERFALL.x, position.y - WATERFALL.y - 105) < 220) &&
          Math.random() < .22) {
        addParticle(position.x + (Math.random() - .5) * 30, position.y + 8, '#bcecf0', .48, 2.5 + Math.random() * 2, (Math.random() - .5) * 18, -18)
      }

      const particles = particlesRef.current
      for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i]
        particle.life -= dt
        particle.x += particle.vx * dt
        particle.y += particle.vy * dt
        particle.vy -= 8 * dt
        if (particle.life <= 0) {
          particles.splice(i, 1)
          continue
        }
        ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1)
        ctx.fillStyle = particle.color
        ctx.beginPath()
        ctx.arc(particle.x, particle.y, particle.radius * (.55 + particle.life / particle.maxLife * .45), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      if (joined) {
        const flingAngle = flingRef.current ? Math.sin(elapsed * 17) * .45 : 0
        drawPlayer(local, '__self__', position.x, position.y, flingAngle)
      }
      ctx.restore()

      drawMini(camera)

      const moving = joined && (magnitude > 0 || Boolean(flingRef.current) || Boolean(currentPlayer.grabTarget))
      const stamp = performance.now()
      const previous = lastSentRef.current
      const changed = Math.abs(position.x - previous.x) > .25 || Math.abs(position.y - previous.y) > .25
      const stopped = previous.moving && !moving
      if (joined && stamp - previous.time >= 60 && (changed || stopped || Boolean(flingRef.current))) {
        lastSentRef.current = { x: position.x, y: position.y, time: stamp, moving }
        onMove(position.x, position.y, moving, flingRef.current)
      }

      raf = window.requestAnimationFrame(draw)
    }

    raf = window.requestAnimationFrame(draw)
    return () => {
      alive = false
      window.cancelAnimationFrame(raf)
      observer?.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [joined, onMove, isChatOpenRef])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (isChatOpenRef.current) return
      const target = event.target
      const typing = target instanceof HTMLElement && (
        target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      )
      if (typing) return
      const emotes = { '1': '👋', '2': '❤️', '3': '😂', '4': '🔥', '5': '😭' }
      if (emotes[event.key]) {
        event.preventDefault()
        onEmote?.(emotes[event.key])
      }
    }

    const onPointerDown = (event) => {
      if (!playerRef.current?.isAdmin) return
      const canvas = canvasRef.current
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      const x = event.clientX - rect.left + camRef.current.x
      const y = event.clientY - rect.top + camRef.current.y
      let selected = null
      let closest = Infinity
      for (const peer of remoteRef.current.values()) {
        const distance = Math.hypot(peer.x - x, peer.y - y)
        const radius = Math.max(30, 18 * clamp(Number(peer.scale) || 1, .5, 2))
        if (distance < radius && distance < closest) {
          closest = distance
          selected = peer
        }
      }
      if (selected) {
        onSelectPlayer?.({
          id: selected.id,
          name: selected.ghostMode ? '?' : selected.name,
          jailed: selected.jailed,
          grabbedBy: selected.grabbedBy,
          scale: selected.scale
        })
      }
    }

    window.addEventListener('keydown', onKeyDown)
    canvasRef.current?.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      canvasRef.current?.removeEventListener('pointerdown', onPointerDown)
    }
  }, [isChatOpenRef, onEmote, onSelectPlayer])

  return (
    <>
      <canvas ref={canvasRef} className="game-canvas" aria-label="BrowserHangout central garden and waterfall" />
      {minimapVisible && (
        <div className="minimap-wrap">
          <div className="minimap-title">GARDEN MAP</div>
          <canvas ref={miniRef} className="minimap-canvas" />
        </div>
      )}
    </>
  )
}
