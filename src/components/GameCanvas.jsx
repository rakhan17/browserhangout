import { useEffect, useRef } from 'react'
import { getSpawnPoint, createMapCollisionMask, isWalkable, WORLD } from '../utils/mapData'
import { decodeAvatar } from '../utils/avatar'
import mapUrl from '../../map.svg?url'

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

function buildMap(onReady) {
  const canvas = document.createElement('canvas')
  canvas.width = WORLD.width
  canvas.height = WORLD.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const mapImage = new Image()
  mapImage.onload = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(mapImage, 0, 0, canvas.width, canvas.height)
    try {
      onReady?.(mapImage)
    } catch (error) {
      console.warn('Unable to prepare map collision:', error)
    }
  }
  mapImage.onerror = () => console.error('Unable to load the original map.svg asset.')
  mapImage.src = mapUrl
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
  const collisionMaskRef = useRef(null)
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
      // Do not cancel an in-flight decode just because another peer snapshot
      // refreshed the effect. That used to leave the source cached as "loaded"
      // while the image itself was discarded, producing a permanent question mark.
      if (avatarSrcRef.current.get(id) !== source) return
      if (image) avatarRef.current.set(id, image)
      else avatarSrcRef.current.delete(id)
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
    if (!mapRef.current) {
      mapRef.current = buildMap((image) => {
        collisionMaskRef.current = createMapCollisionMask(image)
      })
    }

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
        // A softer, rounded spirit: compact head, broad flowing robe and a
        // scalloped hem so the silhouette reads as one clean character.
        ctx.save()
        const bob = Math.sin(elapsed * 2.35) * 1.8
        ctx.translate(0, bob)
        ctx.scale(peer.facing < 0 ? -1 : 1, 1)

        const halo = ctx.createRadialGradient(0, -6, 2, 0, 0, 42)
        halo.addColorStop(0, 'rgba(255,255,255,.22)')
        halo.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.fillStyle = halo
        ctx.beginPath()
        ctx.ellipse(0, -2, 31, 38, 0, 0, Math.PI * 2)
        ctx.fill()

        const robe = ctx.createLinearGradient(0, -35, 0, 29)
        robe.addColorStop(0, '#ffffff')
        robe.addColorStop(.55, '#f7f8fb')
        robe.addColorStop(1, '#dfe4eb')
        ctx.shadowColor = 'rgba(255,255,255,.42)'
        ctx.shadowBlur = 15
        ctx.fillStyle = robe
        ctx.strokeStyle = 'rgba(255,255,255,.96)'
        ctx.lineWidth = 1.6
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(-11, 1)
        ctx.bezierCurveTo(-16, -5, -17, -11, -16, -19)
        ctx.bezierCurveTo(-15, -29, -8, -35, 0, -35)
        ctx.bezierCurveTo(10, -35, 17, -28, 17, -18)
        ctx.bezierCurveTo(18, -10, 16, -4, 11, 2)
        ctx.bezierCurveTo(16, 9, 22, 17, 25, 25)
        ctx.quadraticCurveTo(18, 31, 11, 25)
        ctx.quadraticCurveTo(5, 20, 0, 26)
        ctx.quadraticCurveTo(-7, 32, -14, 25)
        ctx.quadraticCurveTo(-21, 19, -26, 25)
        ctx.bezierCurveTo(-23, 15, -17, 7, -11, 1)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()

        ctx.shadowBlur = 0
        ctx.lineCap = 'round'
        ctx.strokeStyle = 'rgba(197,205,216,.58)'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(-12, 5)
        ctx.quadraticCurveTo(-8, 13, -11, 21)
        ctx.moveTo(11, 5)
        ctx.quadraticCurveTo(7, 14, 11, 21)
        ctx.stroke()

        ctx.fillStyle = '#343943'
        ctx.beginPath()
        ctx.ellipse(-5.7, -14, 2.1, 3.5, -.08, 0, Math.PI * 2)
        ctx.ellipse(5.7, -14, 2.1, 3.5, .08, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }else if (image && image.complete && image.naturalWidth > 0) {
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
      // Convert the visible viewport from CSS pixels into minimap pixels
      // before clamping. Comparing unlike coordinate spaces here collapsed
      // the viewport box on wide desktop and narrow mobile layouts.
      const viewW = Math.min(width - cam.x * sx, (canvas.clientWidth / 2) * sx)
      const viewH = Math.min(height - cam.y * sy, (canvas.clientHeight / 2) * sy)
      miniCtx.strokeStyle = 'rgba(255,255,255,.98)'
      miniCtx.lineWidth = 1.5
      miniCtx.fillStyle = 'rgba(255,255,255,.10)'
      miniCtx.fillRect(cam.x * sx, cam.y * sy, Math.max(0, viewW), Math.max(0, viewH))
      miniCtx.strokeRect(cam.x * sx, cam.y * sy, Math.max(0, viewW), Math.max(0, viewH))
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
        const radius = 9 * clamp(Number(currentPlayer.scale) || 1, .65, 1.8)
        const stepX = dx * speed * dt
        const stepY = dy * speed * dt
        // Sub-stepping prevents tunnelling through small obstacles on slow frames.
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(stepX), Math.abs(stepY)) / 6))
        for (let i = 0; i < steps; i++) {
          const nextX = position.x + stepX / steps
          const nextY = position.y + stepY / steps
          if (isWalkable(nextX, position.y, radius, collisionMaskRef.current)) position.x = nextX
          if (isWalkable(position.x, nextY, radius, collisionMaskRef.current)) position.y = nextY
        }
      }

      // Fling runs on the target's own simulation and streams its resulting position.
      const fling = flingRef.current
      if (joined && fling) {
        fling.age += dt
        fling.vy += 1380 * dt
        const radius = 9 * clamp(Number(currentPlayer.scale) || 1, .65, 1.8)
        const flingStepX = fling.vx * dt
        const flingStepY = fling.vy * dt
        const flingSteps = Math.max(1, Math.ceil(Math.max(Math.abs(flingStepX), Math.abs(flingStepY)) / 6))
        for (let i = 0; i < flingSteps; i++) {
          const nextX = position.x + flingStepX / flingSteps
          const nextY = position.y + flingStepY / flingSteps
          if (isWalkable(nextX, position.y, radius, collisionMaskRef.current)) position.x = nextX
          else fling.vx *= -.52
          if (isWalkable(position.x, nextY, radius, collisionMaskRef.current)) position.y = nextY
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
      // 2× camera zoom: preserve the authored map asset and collision world,
      // while making the playable city fill more of the viewport.
      const viewWidth = width / 2
      const viewHeight = height / 2
      const targetX = clamp(position.x - viewWidth / 2, 0, Math.max(0, WORLD.width - viewWidth))
      const targetY = clamp(position.y - viewHeight / 2, 0, Math.max(0, WORLD.height - viewHeight))
      const cameraAlpha = 1 - Math.pow(.001, dt)
      camera.x += (targetX - camera.x) * cameraAlpha
      camera.y += (targetY - camera.y) * cameraAlpha
      const cameraX = Math.round(camera.x)
      const cameraY = Math.round(camera.y)

      ctx.fillStyle = '#28677d'
      ctx.fillRect(0, 0, width, height)
      const visibleWidth = Math.max(0, Math.min(viewWidth, WORLD.width - cameraX))
      const visibleHeight = Math.max(0, Math.min(viewHeight, WORLD.height - cameraY))
      // Enlarge only the map artwork. The player layer is drawn in screen
      // coordinates below, so avatars, names and effects keep their normal size.
      ctx.save()
      ctx.scale(2, 2)
      if (visibleWidth && visibleHeight) {
        ctx.drawImage(mapRef.current, cameraX, cameraY, visibleWidth, visibleHeight, 0, 0, visibleWidth, visibleHeight)
      }
      ctx.restore()

      // World positions are doubled to line up with the enlarged map, but
      // drawPlayer's own geometry is not scaled.
      ctx.save()
      ctx.translate(-cameraX * 2, -cameraY * 2)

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
        .filter((peer) => peer.x > cameraX - 100 && peer.x < cameraX + viewWidth + 100 &&
          peer.y > cameraY - 120 && peer.y < cameraY + viewHeight + 100)
        .sort((a, b) => a.y - b.y)

      for (const peer of visiblePeers) {
        const angle = peer.fling ? Math.sin(elapsed * 18) * .38 : 0
        const movingPeer = Math.hypot((peer.targetX ?? peer.x) - peer.x, (peer.targetY ?? peer.y) - peer.y) > 1.2
        if (peer.isAdmin && !peer.ghostMode && !peer.safeMode && movingPeer && Math.random() < .36) {
          addParticle(peer.x + (Math.random() - .5) * 10, peer.y + 9, '#e7b93f', .52, 2.1 + Math.random() * 1.6, (Math.random() - .5) * 8, -5)
        }
        drawPlayer(peer, peer.id, peer.x * 2, peer.y * 2, angle)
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
        ctx.arc(particle.x * 2, particle.y * 2, particle.radius * (.55 + particle.life / particle.maxLife * .45), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      if (joined) {
        const flingAngle = flingRef.current ? Math.sin(elapsed * 17) * .45 : 0
        drawPlayer(local, '__self__', position.x * 2, position.y * 2, flingAngle)
      }
      ctx.restore()
      ctx.restore()
      drawMini({ x: cameraX, y: cameraY })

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
      const x = (event.clientX - rect.left) / 2 + camRef.current.x
      const y = (event.clientY - rect.top) / 2 + camRef.current.y
      let selected = null
      let closest = Infinity
      for (const peer of remoteRef.current.values()) {
        const distance = Math.hypot(peer.x - x, peer.y - y)
        const radius = Math.max(15, 9 * clamp(Number(peer.scale) || 1, .5, 2))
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
      <div className="minimap-wrap" aria-label="Player map">
        <span className="minimap-title">PLAYERS</span>
        <canvas ref={miniRef} className="minimap-canvas" aria-label="Map showing nearby players" />
      </div>
    </>
  )
}
