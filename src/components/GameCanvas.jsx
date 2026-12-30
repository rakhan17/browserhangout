import { useEffect, useRef } from 'react'
import {
  FOUNTAIN, getSpawnPoint, INTERIOR_BUILDINGS, isWalkable, WATERFALL, WORLD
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

function drawSnowflake(ctx, x, y, size, rotation = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotation)
  ctx.strokeStyle = 'rgba(225,248,255,.98)'
  ctx.lineWidth = 1.7
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let arm = 0; arm < 6; arm++) {
    ctx.save()
    ctx.rotate(arm * Math.PI / 3)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -size)
    ctx.moveTo(0, -size * .62)
    ctx.lineTo(-size * .28, -size * .88)
    ctx.moveTo(0, -size * .62)
    ctx.lineTo(size * .28, -size * .88)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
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

function drawInterior(ctx, house) {
  const { x, y, width: w, height: h } = house
  ctx.save()
  // Replace the baked roof with a visible top-down room when occupied.
  ctx.fillStyle = '#9aad77'
  ctx.fillRect(x - 8, y - 9, w + 16, h + 18)
  ctx.fillStyle = '#bd956d'
  ctx.fillRect(x + 7, y + 7, w - 14, h - 14)
  ctx.strokeStyle = '#8b6b4f'
  ctx.lineWidth = 2
  for (let plank = 1; plank < 6; plank++) {
    const py = y + 7 + plank * (h - 14) / 6
    ctx.beginPath()
    ctx.moveTo(x + 8, py)
    ctx.lineTo(x + w - 8, py)
    ctx.stroke()
  }

  // Rug and compact furniture, sized to the house footprint.
  ctx.fillStyle = '#6d8270'
  rounded(ctx, x + w * .35, y + h * .38, w * .34, h * .34, 8)
  ctx.fill()
  ctx.strokeStyle = 'rgba(245,235,210,.7)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = '#e3d5bd'
  rounded(ctx, x + 13, y + 13, w * .3, h * .25, 6)
  ctx.fill()
  ctx.fillStyle = '#9a795c'
  ctx.fillRect(x + 17, y + 17, w * .3 - 8, 8)
  ctx.fillStyle = '#f0e8d9'
  ctx.fillRect(x + 20, y + 18, w * .3 - 14, 6)

  ctx.fillStyle = '#805d43'
  rounded(ctx, x + w * .62, y + h * .18, w * .23, h * .2, 5)
  ctx.fill()
  ctx.fillStyle = '#d9c4a1'
  ctx.fillRect(x + w * .65, y + h * .21, w * .17, h * .12)

  ctx.fillStyle = '#75543d'
  ctx.fillRect(x + w * .14, y + h * .59, w * .2, 7)
  ctx.fillRect(x + w * .17, y + h * .55, 5, 16)
  ctx.fillRect(x + w * .29, y + h * .55, 5, 16)

  // Solid walls with a gap at the open south-facing door.
  ctx.strokeStyle = '#6d5a48'
  ctx.lineWidth = 8
  ctx.lineCap = 'square'
  ctx.beginPath()
  ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + w - 3, y + 3)
  ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + 3, y + h - 3)
  ctx.moveTo(x + w - 3, y + 3); ctx.lineTo(x + w - 3, y + h - 3)
  ctx.moveTo(x + 3, y + h - 3); ctx.lineTo(x + w * .38, y + h - 3)
  ctx.moveTo(x + w * .62, y + h - 3); ctx.lineTo(x + w - 3, y + h - 3)
  ctx.stroke()

  // Roof fades to ten percent, leaving the room readable beneath it.
  ctx.globalAlpha = .1
  ctx.fillStyle = house.roof || '#b9674f'
  ctx.fillRect(x + 5, y + 5, w - 10, h - 10)
  ctx.globalAlpha = 1
  ctx.restore()
}

function buildMap() {
  const canvas = document.createElement('canvas')
  canvas.width = WORLD.width
  canvas.height = WORLD.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const paintFallback = () => {
    ctx.fillStyle = '#6f8a5b'
    ctx.fillRect(0, 0, WORLD.width, WORLD.height)
    ctx.strokeStyle = 'rgba(234,229,207,.22)'
    ctx.lineWidth = 3
    for (let y = 120; y < WORLD.height; y += 150) {
      ctx.beginPath()
      ctx.moveTo(100, y)
      ctx.lineTo(WORLD.width - 100, y)
      ctx.stroke()
    }
  }

  const paintLabels = () => {
    const label = (text, x, y, angle = 0) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      ctx.font = '800 25px "DM Sans", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const width = ctx.measureText(text).width + 34
      ctx.fillStyle = 'rgba(33,57,45,.78)'
      rounded(ctx, -width / 2, -18, width, 36, 12)
      ctx.fill()
      ctx.strokeStyle = 'rgba(236,232,211,.28)'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = '#f0ead6'
      ctx.fillText(text, 0, 1)
      ctx.restore()
    }
    label('RESIDENTIAL QUARTER', 1120, 2300, -.015)
    label('CENTRAL BOULEVARD', 2420, 2850, -.018)
    label('COMMUNITY PARK', 1315, 4050, 0)
  }

  paintFallback()
  const mapImage = new Image()
  mapImage.onload = () => {
    ctx.clearRect(0, 0, WORLD.width, WORLD.height)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(mapImage, 0, 0, WORLD.width, WORLD.height)
    paintLabels()
  }
  mapImage.onerror = () => paintLabels()
  mapImage.src = '/city-layout.svg'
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
  const bubbleHistoryRef = useRef(new Map())
  const avatarRef = useRef(new Map())
  const jailImageRef = useRef(null)
  const avatarSrcRef = useRef(new Map())
  const playerRef = useRef(player)
  const chatRef = useRef(localChat)
  const particlesRef = useRef([])
  const controlsRef = useRef({ moveVector, sprinting, minimapVisible })
  const lastSentRef = useRef({ x: NaN, y: NaN, time: 0, moving: false })
  const teleportRef = useRef(0)
  const flingSourceRef = useRef(undefined)
  const flingRef = useRef(null)
  const facingRef = useRef(1)
  const lastNetworkPositionRef = useRef('')

  playerRef.current = player
  chatRef.current = localChat

  useEffect(() => {
    let alive = true
    const image = new Image()
    image.onload = () => {
      if (alive) jailImageRef.current = image
    }
    image.src = '/jail-cell.svg'
    return () => {
      alive = false
      jailImageRef.current = null
    }
  }, [])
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

  // The network snapshot is authoritative when another peer joins or a
  // teleport arrives. Never let a fresh peer snapshot pin us at spawn.
  useEffect(() => {
    if (!joined || !Number.isFinite(player?.x) || !Number.isFinite(player?.y)) return
    const key = String(player.x) + ':' + String(player.y) + ':' + String(player.teleportAt || 0)
    if (key === lastNetworkPositionRef.current) return
    lastNetworkPositionRef.current = key
    posRef.current = { x: player.x, y: player.y }
  }, [joined, player?.x, player?.y, player?.teleportAt])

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
    const history = bubbleHistoryRef.current
    const active = new Set()
    const now = Date.now()
    for (const peer of players) {
      if (!peer?.id) continue
      active.add(peer.id)
      const old = map.get(peer.id)
      const cached = history.get(peer.id) || []
      const incoming = Array.isArray(peer.chatBubbles)
        ? peer.chatBubbles
        : (peer.chatText && peer.chatExpiresAt > now
          ? [{ id: peer.id + ':' + peer.chatExpiresAt, text: peer.chatText, at: peer.chatExpiresAt - 5000, expiresAt: peer.chatExpiresAt }]
          : [])
      const merged = new Map()
      for (const item of [...cached, ...incoming]) {
        if (item?.expiresAt > now && item.text) merged.set(item.id || (peer.id + ':' + item.at), item)
      }
      const bubbles = [...merged.values()].slice(-3)
      history.set(peer.id, bubbles)
      if (old) {
        const renderX = old.x
        const renderY = old.y
        Object.assign(old, peer, { chatBubbles: bubbles })
        old.x = renderX
        old.y = renderY
        old.targetX = Number.isFinite(peer.targetX) ? peer.targetX : peer.x
        old.targetY = Number.isFinite(peer.targetY) ? peer.targetY : peer.y
      } else {
        map.set(peer.id, {
          ...peer,
          chatBubbles: bubbles,
          x: Number.isFinite(peer.targetX) ? peer.targetX : peer.x,
          y: Number.isFinite(peer.targetY) ? peer.targetY : peer.y,
          targetX: Number.isFinite(peer.targetX) ? peer.targetX : peer.x,
          targetY: Number.isFinite(peer.targetY) ? peer.targetY : peer.y
        })
      }
    }
    for (const id of map.keys()) {
      if (!active.has(id)) {
        map.delete(id)
        history.delete(id)
      }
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
      const frozen = (peer.frozenUntil || 0) > Date.now()
      const scale = clamp(Number(peer.scale) || 1, 0.08, 8)
      const image = (!ghost && !privateProfile) ? avatarRef.current.get(id) : null
      const emoteActive = peer.emote && peer.emoteUntil > Date.now()
      const bubbleStack = (peer.chatBubbles || (peer.chatText ? [{ text: peer.chatText, at: peer.chatExpiresAt - 5000, expiresAt: peer.chatExpiresAt }] : [])).filter(item => item.expiresAt > Date.now()).slice(-3)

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
        // A clean white ghost silhouette: no scythe, dark robe, or purple body accents.
        ctx.save()
        ctx.translate(0, Math.sin(elapsed * 2.4) * 1.5)
        ctx.scale(peer.facing < 0 ? -1 : 1, 1)
        ctx.fillStyle = 'rgba(168,85,247,.10)'
        ctx.beginPath()
        ctx.ellipse(0, 1, 25, 31, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowColor = 'rgba(255,255,255,.28)'
        ctx.shadowBlur = 12
        ctx.fillStyle = '#ffffff'
        ctx.strokeStyle = 'rgba(225,230,235,.95)'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(-12, 0)
        ctx.quadraticCurveTo(-17, -8, -15, -19)
        ctx.quadraticCurveTo(-13, -31, 0, -31)
        ctx.quadraticCurveTo(13, -31, 15, -19)
        ctx.quadraticCurveTo(17, -8, 12, 0)
        ctx.lineTo(27, 20)
        ctx.quadraticCurveTo(20, 28, 12, 22)
        ctx.quadraticCurveTo(5, 17, 0, 24)
        ctx.quadraticCurveTo(-7, 31, -14, 24)
        ctx.quadraticCurveTo(-22, 18, -27, 25)
        ctx.lineTo(-12, 0)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.shadowBlur = 0
        ctx.fillStyle = '#333333'
        ctx.beginPath()
        ctx.ellipse(-5, -13, 1.8, 3.3, 0, 0, Math.PI * 2)
        ctx.ellipse(5, -13, 1.8, 3.3, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      } else if (image && image.complete && image.naturalWidth > 0) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(0, 0, 15, 0, Math.PI * 2)
        ctx.clip()
        ctx.drawImage(image, -15, -15, 30, 30)
        if (frozen) {
          ctx.fillStyle = 'rgba(91,190,239,.48)'
          ctx.fillRect(-15, -15, 30, 30)
        }
        ctx.restore()
        ctx.strokeStyle = frozen ? '#8bd8f5' : '#dce2d6'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(0, 0, 15, 0, Math.PI * 2)
        ctx.stroke()
      } else {
        const gradient = ctx.createRadialGradient(-6, -7, 2, 0, 0, 18)
        gradient.addColorStop(0, frozen ? '#d8f5ff' : '#c9cece')
        gradient.addColorStop(1, frozen ? '#4b9fc2' : '#727d7d')
        ctx.fillStyle = gradient
        ctx.strokeStyle = frozen ? '#397d9e' : '#485452'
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

      if (emoteActive) {
        const lift = Math.abs(Math.sin(elapsed * 8)) * 8
        ctx.font = '30px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(peer.emote, 0, -54 - lift)
      }

      if (peer.grabbedBy) {
        // Tight orbit bands read as a restraint effect without covering the avatar.
        ctx.save()
        ctx.rotate(elapsed * 1.6)
        ctx.strokeStyle = 'rgba(255,255,255,.88)'
        ctx.lineWidth = 2
        ctx.setLineDash([5, 5])
        ctx.beginPath()
        ctx.ellipse(0, 1, 27, 17, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.rotate(-elapsed * 3.2)
        ctx.strokeStyle = 'rgba(30,30,30,.48)'
        ctx.lineWidth = 1.5
        ctx.setLineDash([3, 6])
        ctx.beginPath()
        ctx.ellipse(0, 1, 22, 12, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.restore()
      }

      if (peer.jailed && !peer.grabbedBy) {
        const cage = jailImageRef.current
        if (cage?.complete && cage.naturalWidth > 0) {
          ctx.save()
          ctx.shadowColor = 'rgba(0,0,0,.2)'
          ctx.shadowBlur = 7
          ctx.drawImage(cage, -34, -45, 68, 88)
          ctx.restore()
        }
      }

      if (frozen) {
        ctx.save()
        const pulse = 1 + Math.sin(elapsed * 4) * .035
        ctx.scale(pulse, pulse)
        ctx.strokeStyle = 'rgba(220,246,255,.94)'
        ctx.fillStyle = 'rgba(137,211,241,.16)'
        ctx.lineWidth = 2
        ctx.shadowColor = 'rgba(116,207,244,.68)'
        ctx.shadowBlur = 12
        ctx.beginPath()
        ctx.ellipse(0, 1, 29, 24, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.shadowBlur = 0
        ctx.lineWidth = 1.5
        for (let i = 0; i < 4; i++) {
          const angle = elapsed * .34 + i * Math.PI / 2
          drawSnowflake(ctx, Math.cos(angle) * 31, -2 + Math.sin(angle) * 25, 5.2, elapsed * .2 + i)
        }
        ctx.restore()
      }

      // A ghost has no public name, country, profile, or status label.
      if (!ghost) {
        const displayName = String(peer.name || 'Guest').replace(/\s+/g, ' ').slice(0, 28)
        const label = displayName + (privateProfile || !peer.region ? '' : '  ' + flag(peer.region))
        ctx.font = '700 11px sans-serif'
        const width = Math.min(220, ctx.measureText(label).width + 22)
        const labelY = -47
        ctx.fillStyle = admin ? '#e7b93f' : 'rgba(19,29,42,.94)'
        rounded(ctx, -width / 2, labelY - 10, width, 21, 8)
        ctx.fill()
        ctx.fillStyle = admin ? '#171717' : '#f3f4ec'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, 0, labelY + 1, width - 12)
        if (admin) {
          ctx.font = '900 9px sans-serif'
          ctx.fillStyle = '#e7b93f'
          ctx.fillText('Admin', 0, labelY - 17)
        }
      }

      if (bubbleStack.length) {
        ctx.save()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        const now = Date.now()
        bubbleStack.forEach((item, index) => {
          const age = Math.max(0, now - item.at)
          const entry = clamp(age / 280, 0, 1)
          const rise = (1 - (1 - entry) ** 3) * 15
          const shiftAge = clamp((now - (item.shiftAt || item.at)) / 280, 0, 1)
          const shiftEase = 1 - (1 - shiftAge) ** 3
          const stackOffset = Math.max(0, Number(item.shiftFrom) || 0) * (1 - shiftEase)
          const fade = clamp((item.expiresAt - now) / 360, 0, 1)
          ctx.font = '700 12px Arial, sans-serif'
          const clean = String(item.text || '').replace(/\s+/g, ' ').trim()
          let text = clean
          while (text.length > 1 && ctx.measureText(text).width > 196) {
            text = text.slice(0, -1).trimEnd()
            if (ctx.measureText(text + '…').width <= 196) text += '…'
          }
          if (text !== clean && !text.endsWith('…')) text = text.slice(0, -1) + '…'
          const width = Math.min(224, Math.max(64, ctx.measureText(text).width + 26))
          const height = 34
          const y = -82 - (bubbleStack.length - 1 - index) * 41 + rise + stackOffset
          ctx.globalAlpha = fade
          const left = -width / 2
          const right = width / 2
          const top = y - height / 2
          const bottom = y + height / 2
          const radius = 12
          const hasTail = index === bubbleStack.length - 1
          ctx.shadowColor = 'rgba(0,0,0,.18)'
          ctx.shadowBlur = 8
          ctx.shadowOffsetY = 2
          ctx.fillStyle = '#ffffff'
          ctx.strokeStyle = 'rgba(24,24,24,.15)'
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(left + radius, top)
          ctx.lineTo(right - radius, top)
          ctx.quadraticCurveTo(right, top, right, top + radius)
          ctx.lineTo(right, bottom - radius)
          ctx.quadraticCurveTo(right, bottom, right - radius, bottom)
          if (hasTail) {
            ctx.lineTo(5, bottom)
            ctx.lineTo(0, bottom + 6)
            ctx.lineTo(-5, bottom)
          }
          ctx.lineTo(left + radius, bottom)
          ctx.quadraticCurveTo(left, bottom, left, bottom - radius)
          ctx.lineTo(left, top + radius)
          ctx.quadraticCurveTo(left, top, left + radius, top)
          ctx.closePath()
          ctx.fill()
          ctx.stroke()
          ctx.shadowBlur = 0
          ctx.shadowOffsetY = 0
          ctx.fillStyle = '#171717'
          ctx.fillText(text, 0, y, width - 18)
        })
        ctx.restore()
        ctx.globalAlpha = 1
      }

      ctx.restore()
    }

    const drawWaterEffects = (_width, _height, cx, cy) => {
      ctx.save()
      ctx.translate(-cx, -cy)
      // Soft moving highlights on the park pond and fountain basin.
      ctx.strokeStyle = 'rgba(235,255,249,.62)'
      ctx.lineWidth = 2
      for (let i = 0; i < 5; i++) {
        const radius = 22 + ((elapsed * 24 + i * 31) % 96)
        ctx.globalAlpha = 1 - (radius - 22) / 96
        ctx.beginPath()
        ctx.ellipse(WATERFALL.x, WATERFALL.y + 15, radius * 1.7, radius * .48, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      for (let i = 0; i < 4; i++) {
        const radius = 13 + ((elapsed * 21 + i * 27) % 68)
        ctx.globalAlpha = 1 - (radius - 13) / 68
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
      if (!mini || !mapRef.current) return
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
      miniCtx.drawImage(mapRef.current, 0, 0, WORLD.width, WORLD.height, 0, 0, width, height)
      const sx = width / WORLD.width
      const sy = height / WORLD.height
      miniCtx.fillStyle = '#f4fbff'
      miniCtx.beginPath()
      miniCtx.arc(posRef.current.x * sx, posRef.current.y * sy, 3.2, 0, Math.PI * 2)
      miniCtx.fill()
      miniCtx.fillStyle = '#ff8f82'
      for (const peer of remoteRef.current.values()) {
        miniCtx.beginPath()
        miniCtx.arc(peer.x * sx, peer.y * sy, 2.7, 0, Math.PI * 2)
        miniCtx.fill()
      }
      miniCtx.strokeStyle = 'rgba(255,255,255,.85)'
      miniCtx.lineWidth = 1
      miniCtx.strokeRect(cam.x * sx, cam.y * sy,
        Math.min(width, canvas.clientWidth) * sx,
        Math.min(height, canvas.clientHeight) * sy)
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
      if (Math.abs(dx) > .035) facingRef.current = dx > 0 ? 1 : -1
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
        const speed = (controlsRef.current.sprinting || keys.has('shift')) ? 405 : 278
        const radius = 18 * clamp(Number(currentPlayer.scale) || 1, .65, 1.8)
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
        const radius = 18 * clamp(Number(currentPlayer.scale) || 1, .65, 1.8)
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
          addParticle(position.x + (Math.random() - .5) * 22, position.y - 5, '#d5e1d0', .55, 2 + Math.random() * 3, (Math.random() - .5) * 35, -22)
        }
        if (fling.age > 3.2 || Math.abs(fling.vx) + Math.abs(fling.vy) < 65) {
          flingRef.current = null
          onMove(position.x, position.y, false, null)
        }
      }

      if (Math.abs(dx) > .04) facingRef.current = dx >= 0 ? 1 : -1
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

      // Reveal interiors only while a player is inside one of the marked homes.
      const occupants = [position, ...remoteRef.current.values()]
      for (const house of INTERIOR_BUILDINGS) {
        const occupied = occupants.some(actor => actor && actor.x > house.x &&
          actor.x < house.x + house.width && actor.y > house.y && actor.y < house.y + house.height)
        if (occupied) drawInterior(ctx, house)
      }

      const localBubbles = (Array.isArray(chatRef.current) ? chatRef.current : [])
        .filter(item => item?.expiresAt > Date.now()).slice(-3)
      const latestLocalBubble = localBubbles[localBubbles.length - 1]
      const local = {
        ...currentPlayer,
        facing: facingRef.current,
        x: position.x,
        y: position.y,
        chatBubbles: localBubbles,
        chatText: latestLocalBubble?.text || '',
        chatExpiresAt: latestLocalBubble?.expiresAt || 0
      }
      const visiblePeers = [...remoteRef.current.values()]
        .filter((peer) => peer.x > cameraX - 100 && peer.x < cameraX + width + 100 &&
          peer.y > cameraY - 120 && peer.y < cameraY + height + 100)
        .sort((a, b) => a.y - b.y)

      for (const peer of visiblePeers) {
        const angle = peer.fling ? Math.sin(elapsed * 18) * .38 : 0
        const movingPeer = Math.hypot((peer.targetX ?? peer.x) - peer.x, (peer.targetY ?? peer.y) - peer.y) > 1.2
        if (peer.isAdmin && !peer.ghostMode && !peer.safeMode && movingPeer && Math.random() < .36) {
          addParticle(peer.x + (Math.random() - .5) * 10, peer.y + 9, '#e7b93f', .52, 2.1 + Math.random() * 1.6, (Math.random() - .5) * 8, -5)
        }
        drawPlayer(peer, peer.id, peer.x, peer.y, angle)
      }

      if (local.isAdmin && !local.ghostMode && !local.safeMode && magnitude > 0 && now - lastGhostPuff > 42) {
        addParticle(position.x + (Math.random() - .5) * 10, position.y + 10, '#e7b93f', .55, 2 + Math.random() * 1.5, (Math.random() - .5) * 8, -6)
        lastGhostPuff = now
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
          Math.hypot(position.x - WATERFALL.x, position.y - WATERFALL.y - 15) < 220) &&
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

      // Minimap is intentionally removed from the HUD; the city remains fully explorable.

      const moving = joined && (magnitude > 0 || Boolean(flingRef.current) || Boolean(currentPlayer.grabTarget))
      const stamp = performance.now()
      const previous = lastSentRef.current
      const changed = !Number.isFinite(previous.x) || !Number.isFinite(previous.y) ||
        Math.abs(position.x - previous.x) > .25 || Math.abs(position.y - previous.y) > .25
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
      <canvas ref={canvasRef} className="game-canvas" aria-label="BrowserHangout residential city and park" />
    </>
  )
}
