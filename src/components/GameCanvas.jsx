import { useEffect, useRef } from 'react'
import {
  ALL_TREES, BENCHES, COAST, FLOWER_BEDS, FOUNTAIN, getSpawnPoint,
  isWalkable, PLAZA, ROCKS, WATERFALL, WORLD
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

  const sea = ctx.createLinearGradient(0, 0, WORLD.width, WORLD.height)
  sea.addColorStop(0, '#397c91')
  sea.addColorStop(.55, '#28677d')
  sea.addColorStop(1, '#1d5268')
  ctx.fillStyle = sea
  ctx.fillRect(0, 0, WORLD.width, WORLD.height)

  // Warm sand rim and layered grassy island.
  ctx.fillStyle = '#cfb27e'
  rounded(ctx, 60, 60, WORLD.width - 120, WORLD.height - 120, 180)
  ctx.fill()
  ctx.fillStyle = '#9aaa79'
  rounded(ctx, 83, 83, WORLD.width - 166, WORLD.height - 166, 162)
  ctx.fill()
  ctx.fillStyle = '#8da979'
  rounded(ctx, 104, 104, WORLD.width - 208, WORLD.height - 208, 144)
  ctx.fill()
  ctx.strokeStyle = 'rgba(237,222,176,.48)'
  ctx.lineWidth = 5
  rounded(ctx, 75, 75, WORLD.width - 150, WORLD.height - 150, 170)
  ctx.stroke()

  // Subtle lawn texture, kept deterministic so the cache is stable.
  for (let i = 0; i < 2700; i++) {
    const x = 145 + (i * 173) % 2310
    const y = 145 + (i * 97) % 1610
    ctx.fillStyle = i % 4 === 0 ? 'rgba(222,238,191,.12)' : 'rgba(48,89,55,.075)'
    ctx.beginPath()
    ctx.ellipse(x, y, 1.5 + i % 3, 1 + i % 2, (i % 9) * .12, 0, Math.PI * 2)
    ctx.fill()
  }

  // A quiet, pale-stone garden promenade with no city streets or buildings.
  ctx.fillStyle = '#b7b39f'
  ctx.beginPath()
  ctx.ellipse(PLAZA.x, PLAZA.y, PLAZA.rx + 32, PLAZA.ry + 27, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#d7d2bf'
  ctx.beginPath()
  ctx.ellipse(PLAZA.x, PLAZA.y, PLAZA.rx, PLAZA.ry, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#b8b49f'
  ctx.lineWidth = 7
  ctx.beginPath()
  ctx.ellipse(PLAZA.x, PLAZA.y, PLAZA.rx - 43, PLAZA.ry - 38, 0, 0, Math.PI * 2)
  ctx.stroke()

  // Four soft paths converge on the fountain.
  ctx.strokeStyle = '#c2bca8'
  ctx.lineWidth = 24
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(PLAZA.x - 360, PLAZA.y)
  ctx.lineTo(PLAZA.x + 360, PLAZA.y)
  ctx.moveTo(PLAZA.x, PLAZA.y - 285)
  ctx.lineTo(PLAZA.x, PLAZA.y + 285)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(245,241,222,.42)'
  ctx.lineWidth = 2
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath()
    ctx.arc(PLAZA.x, PLAZA.y, 260 + i * 13, -.18, Math.PI * 1.18)
    ctx.stroke()
  }

  // Waterfall terrace, cascade and natural pool at the north of the plaza.
  ctx.fillStyle = 'rgba(38,67,67,.18)'
  ctx.beginPath()
  ctx.ellipse(WATERFALL.x + 5, WATERFALL.y + 108, 255, 108, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#c4c2ad'
  rounded(ctx, WATERFALL.x - 205, WATERFALL.y - 85, 410, 180, 34)
  ctx.fill()
  ctx.fillStyle = '#788d78'
  rounded(ctx, WATERFALL.x - 184, WATERFALL.y - 67, 368, 145, 26)
  ctx.fill()
  ctx.fillStyle = '#4d8790'
  ctx.beginPath()
  ctx.ellipse(WATERFALL.x, WATERFALL.y + 105, 238, 92, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#79b7b6'
  rounded(ctx, WATERFALL.x - 165, WATERFALL.y - 54, 330, 106, 12)
  ctx.fill()
  ctx.fillStyle = 'rgba(227,250,239,.55)'
  for (let i = 0; i < 12; i++) {
    ctx.fillRect(WATERFALL.x - 151 + i * 27, WATERFALL.y - 49, 3, 96)
  }
  ctx.strokeStyle = 'rgba(228,248,233,.7)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(WATERFALL.x - 184, WATERFALL.y + 49)
  ctx.quadraticCurveTo(WATERFALL.x, WATERFALL.y + 76, WATERFALL.x + 184, WATERFALL.y + 49)
  ctx.stroke()

  // Fountain basin and its stone lip.
  ctx.fillStyle = '#aaa995'
  ctx.beginPath()
  ctx.arc(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.r + 20, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#4e8e99'
  ctx.beginPath()
  ctx.arc(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.r, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(231,246,231,.76)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.r - 8, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#e5ddc4'
  ctx.beginPath()
  ctx.arc(FOUNTAIN.x, FOUNTAIN.y, 15, 0, Math.PI * 2)
  ctx.fill()

  // Flower beds, ornamental stones and orderly seating facing the fountain.
  for (const bed of FLOWER_BEDS) {
    ctx.fillStyle = '#5d7950'
    ctx.beginPath()
    ctx.ellipse(bed.x, bed.y, bed.r + 7, bed.r, 0, 0, Math.PI * 2)
    ctx.fill()
    const colors = ['#e8c9bd', '#f0dfaa', '#e6e9d1', '#d9b6d0']
    for (let i = 0; i < 7; i++) {
      const angle = i * Math.PI * 2 / 7
      ctx.fillStyle = colors[(i + Math.round(bed.x)) % colors.length]
      ctx.beginPath()
      ctx.arc(bed.x + Math.cos(angle) * 11, bed.y + Math.sin(angle) * 9, 3.3, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#d4b66f'
    ctx.beginPath()
    ctx.arc(bed.x, bed.y, 3, 0, Math.PI * 2)
    ctx.fill()
  }

  for (const bench of BENCHES) {
    ctx.save()
    ctx.translate(bench.x, bench.y)
    ctx.rotate(bench.a)
    ctx.fillStyle = 'rgba(35,48,36,.2)'
    rounded(ctx, -35, -7, 70, 22, 5)
    ctx.fill()
    ctx.fillStyle = '#704d35'
    rounded(ctx, -34, -13, 68, 23, 5)
    ctx.fill()
    ctx.fillStyle = '#bd9160'
    ctx.fillRect(-29, -9, 58, 8)
    ctx.fillStyle = '#8b6240'
    ctx.fillRect(-29, 4, 58, 4)
    ctx.restore()
  }

  for (const rock of ROCKS) {
    ctx.fillStyle = '#8e9887'
    ctx.beginPath()
    ctx.ellipse(rock.x, rock.y, rock.r, rock.r * .7, -.28, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(239,241,218,.3)'
    ctx.beginPath()
    ctx.ellipse(rock.x - 4, rock.y - 4, rock.r * .42, rock.r * .22, -.28, 0, Math.PI * 2)
    ctx.fill()
  }

  for (const tree of ALL_TREES) drawTree(ctx, tree)

  // Pebble clusters add scale and polish without obstructing paths.
  for (let i = 0; i < 96; i++) {
    const x = 190 + (i * 211) % 2200
    const y = 190 + (i * 137) % 1500
    if (Math.abs(x - PLAZA.x) < 530 && Math.abs(y - PLAZA.y) < 410) continue
    ctx.fillStyle = 'rgba(231,223,190,.38)'
    ctx.beginPath()
    ctx.ellipse(x, y, 4 + i % 4, 2.5, (i % 8) * .25, 0, Math.PI * 2)
    ctx.fill()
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
        const pulse = 1 + Math.sin(elapsed * 3.1) * .07
        ctx.save()
        ctx.rotate(elapsed * .42)
        ctx.strokeStyle = 'rgba(168,85,247,.28)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(0, 2, 27 * pulse, 17, .25, 0, Math.PI * 2)
        ctx.stroke()
        ctx.strokeStyle = 'rgba(196,181,253,.25)'
        ctx.beginPath()
        ctx.ellipse(0, 2, 33, 23, -.35, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()

        // Flowing purple cloak.
        ctx.shadowColor = '#9333ea'
        ctx.shadowBlur = 22
        ctx.fillStyle = '#32164f'
        ctx.beginPath()
        ctx.moveTo(-12, -12)
        ctx.quadraticCurveTo(-23, 0, -19, 17)
        ctx.quadraticCurveTo(-18, 31, -29, 34)
        ctx.quadraticCurveTo(-8, 29, 0, 36)
        ctx.quadraticCurveTo(10, 29, 29, 34)
        ctx.quadraticCurveTo(18, 18, 18, 1)
        ctx.quadraticCurveTo(18, -17, 0, -20)
        ctx.closePath()
        ctx.fill()
        ctx.shadowBlur = 0

        // Hood and violet face shadow.
        ctx.fillStyle = '#20102f'
        ctx.beginPath()
        ctx.arc(0, -7, 15, Math.PI, 0)
        ctx.lineTo(13, 5)
        ctx.quadraticCurveTo(0, 15, -13, 5)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = '#a78bfa'
        ctx.globalAlpha = .9
        ctx.beginPath()
        ctx.ellipse(0, -3, 6, 4, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1

        // Scythe shaft and curved blade.
        ctx.strokeStyle = '#c4b5fd'
        ctx.lineWidth = 3
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(12, -13)
        ctx.lineTo(27, -39)
        ctx.stroke()
        ctx.strokeStyle = '#e9d5ff'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(24, -37)
        ctx.quadraticCurveTo(42, -57, 53, -42)
        ctx.quadraticCurveTo(40, -47, 31, -31)
        ctx.stroke()
        ctx.fillStyle = '#8b5cf6'
        ctx.beginPath()
        ctx.arc(12, -13, 3, 0, Math.PI * 2)
        ctx.fill()
      } else if (image && image.complete && image.naturalWidth > 0) {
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
        ctx.shadowColor = 'rgba(229,192,111,.72)'
        ctx.shadowBlur = 18
        ctx.strokeStyle = 'rgba(245,218,156,.92)'
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.arc(0, 0, 21, 0, Math.PI * 2)
        ctx.stroke()
        ctx.shadowBlur = 0
        const crownY = -28 + Math.sin(elapsed * 2.3) * 2
        ctx.fillStyle = '#f2d38d'
        ctx.strokeStyle = '#815e2e'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(-10, crownY + 5)
        ctx.lineTo(-9, crownY - 5)
        ctx.lineTo(-3, crownY + 1)
        ctx.lineTo(0, crownY - 8)
        ctx.lineTo(4, crownY + 1)
        ctx.lineTo(10, crownY - 5)
        ctx.lineTo(10, crownY + 5)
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
        ctx.strokeStyle = '#adb8bd'
        ctx.lineWidth = 2.5
        for (let offset = -17; offset <= 17; offset += 8.5) {
          ctx.beginPath()
          ctx.moveTo(offset, -22)
          ctx.lineTo(offset, 24)
          ctx.stroke()
        }
        ctx.strokeStyle = '#d2d9dc'
        ctx.lineWidth = 2
        ctx.strokeRect(-22, -23, 44, 47)
        ctx.fillStyle = 'rgba(148,163,184,.12)'
        ctx.fillRect(-20, -21, 40, 43)
      }

      if ((peer.frozenUntil || 0) > Date.now()) {
        ctx.fillStyle = 'rgba(125,211,252,.33)'
        ctx.strokeStyle = 'rgba(186,230,253,.95)'
        ctx.lineWidth = 2
        ctx.fillRect(-23, -23, 46, 46)
        ctx.strokeRect(-23, -23, 46, 46)
        ctx.fillStyle = 'rgba(224,242,254,.8)'
        ctx.fillRect(-3, -22, 2, 44)
        ctx.fillRect(-22, -3, 44, 2)
      }

      // A ghost has no public name, country, profile, or status label.
      if (!ghost) {
        const displayName = String(peer.name || 'Guest').replace(/\s+/g, ' ').slice(0, 28)
        const label = displayName + (privateProfile || !peer.region ? '' : '  ' + flag(peer.region))
        ctx.font = '700 11px sans-serif'
        const width = Math.min(220, ctx.measureText(label).width + (admin ? 34 : 22))
        const labelY = -47
        ctx.fillStyle = admin ? 'rgba(50,39,20,.96)' : 'rgba(23,37,28,.91)'
        rounded(ctx, -width / 2, labelY - 10, width, 21, 8)
        ctx.fill()
        if (admin) {
          ctx.strokeStyle = 'rgba(240,207,139,.88)'
          ctx.lineWidth = 1
          ctx.stroke()
          ctx.fillStyle = '#f0d08b'
          ctx.font = 'bold 12px sans-serif'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.fillText('♛', -width / 2 + 8, labelY + 1)
        }
        ctx.fillStyle = admin ? '#f5dfad' : '#f3f4ec'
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
        peer.x += (peer.targetX - peer.x) * interpolation
        peer.y += (peer.targetY - peer.y) * interpolation
        if (peer.ghostMode && Math.hypot(peer.x - previousX, peer.y - previousY) > .18 && now - lastGhostPuff > 35) {
          addParticle(peer.x + (Math.random() - .5) * 30, peer.y + 15, '#a855f7', .8, 3 + Math.random() * 4, (Math.random() - .5) * 18, -10 - Math.random() * 18)
          lastGhostPuff = now
        }
      }

      const local = {
        ...currentPlayer,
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
