import { joinRoom } from 'trystero'
import { getSpawnPoint, WORLD } from './mapData'

export const ROOM_ID = 'browserhangout-global-v6'
const APP_ID = 'rakhan17/browserhangout'
const MAX_CHAT = 180
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const makeId = () => (typeof crypto !== 'undefined' && crypto.randomUUID)
  ? crypto.randomUUID()
  : String(Date.now()) + '-' + Math.random().toString(36).slice(2)

export function detectRegion() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  const city = zone.split('/').pop() || ''
  const known = {
    Jakarta:'ID', Pontianak:'ID', Makassar:'ID', Jayapura:'ID', Balikpapan:'ID',
    Singapore:'SG', Tokyo:'JP', Seoul:'KR', Bangkok:'TH', Manila:'PH',
    Kolkata:'IN', Dubai:'AE', London:'GB', Paris:'FR', Berlin:'DE',
    New_York:'US', Los_Angeles:'US', Chicago:'US', Toronto:'CA',
    Sydney:'AU', Auckland:'NZ'
  }
  return known[city] || (zone.startsWith('Asia/') ? 'ID'
    : zone.startsWith('Europe/') ? 'EU'
    : zone.startsWith('America/') ? 'US' : 'XX')
}

export function regionFlag(code = 'XX') {
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'EU') return '🌐'
  return String.fromCodePoint(...[...code].map((letter) => 127397 + letter.charCodeAt(0)))
}

export function connectRoom({
  name,
  avatar = '',
  isAdmin = false,
  onPlayers,
  onChat,
  onStatus,
  onLocalId,
  onAdminCommand
}) {
  const room = joinRoom(
    { appId: APP_ID, relayConfig: { redundancy: 5, warnOnRelayFailure: false } },
    ROOM_ID
  )
  const stateAction = room.makeAction('player-state')
  const positionAction = room.makeAction('player-position')
  const pingAction = room.makeAction('player-ping')
  const chatAction = room.makeAction('global-chat')
  const avatarAction = room.makeAction('player-avatar')
  const adminAction = room.makeAction('adminCmd')
  const emoteAction = room.makeAction('player-emote')

  const peers = new Map()
  const grabbedTargets = new Set()
  const spawn = getSpawnPoint()
  let localId = ''
  let closed = false
  let lastPositionSent = 0
  let lastX = NaN
  let lastY = NaN
  let wasMoving = false
  let positionSequence = 0
  let freezeTimer = null

  const local = {
    id: '',
    name: String(name || 'Guest').replaceAll('[' + String(17_102_009) + ']', '').trim().slice(0, 16),
    region: detectRegion(),
    x: spawn.x,
    y: spawn.y,
    avatar,
    isAdmin: Boolean(isAdmin),
    ghostMode: false,
    safeMode: false,
    scale: 1,
    emote: '',
    emoteUntil: 0,
    jailed: false,
    jailedBy: '',
    grabbedBy: '',
    grabTarget: null,
    frozenUntil: 0,
    frozenBy: '',
    fling: null,
    chatText: '',
    chatExpiresAt: 0,
    chatBubbles: [],
    ping: null,
    teleportAt: 0
  }

  // Admin permission remains available while the visual identity is hidden.
  // The renderer independently suppresses the badge in privacy and ghost modes.
  const snapshot = () => ({
    ...local,
    name: local.ghostMode ? '?' : local.name,
    region: (local.ghostMode || local.safeMode) ? '' : local.region,
    avatar: undefined,
    positionSeq: positionSequence
  })

  const emit = () => {
    onPlayers?.({
      local: { ...local },
      players: [...peers.values()].filter(peer => peer.hasPosition).map((peer) => ({ ...peer }))
    })
  }

  const ensurePeer = (peerId) => {
    if (!peers.has(peerId)) {
      peers.set(peerId, {
        id: peerId,
        name: 'Guest',
        region: 'XX',
        x: spawn.x,
        y: spawn.y,
        targetX: spawn.x,
        targetY: spawn.y,
        hasPosition: false,
        positionSeq: -1,
        avatar: '',
        isAdmin: false,
        ghostMode: false,
        safeMode: false,
        scale: 1,
        emote: '',
        emoteUntil: 0,
        jailed: false,
        jailedBy: '',
        grabbedBy: '',
        grabTarget: null,
        frozenUntil: 0,
        frozenBy: '',
        fling: null,
        chatText: '',
        chatExpiresAt: 0,
        chatBubbles: [],
        ping: null,
        pingAt: 0,
        lastSeen: Date.now()
      })
    }
    return peers.get(peerId)
  }

  const upsert = (peerId, data) => {
    if (!peerId || peerId === localId || !data || typeof data !== 'object') return
    const peer = ensurePeer(peerId)
    const retainedBubbles = Array.isArray(peer.chatBubbles) ? peer.chatBubbles : []
    for (const key of [
      'name', 'region', 'isAdmin', 'ghostMode', 'safeMode', 'scale', 'emote',
      'emoteUntil', 'jailed', 'jailedBy', 'grabbedBy', 'grabTarget', 'frozenUntil',
      'fling', 'teleportAt', 'frozenBy', 'avatar'
    ]) {
      if (data[key] !== undefined) peer[key] = data[key]
    }
    peer.chatBubbles = retainedBubbles.filter(item => item.expiresAt > Date.now()).slice(-3)
    const newestBubble = peer.chatBubbles[peer.chatBubbles.length - 1]
    peer.chatText = newestBubble?.text || ''
    peer.chatExpiresAt = newestBubble?.expiresAt || 0
    if (Number.isFinite(data.x) && Number.isFinite(data.y)) {
      const incomingSeq = Number.isFinite(data.positionSeq) ? data.positionSeq : peer.positionSeq + 1
      // Drop delayed packets so a late join snapshot cannot rewind a moving player.
      if (!peer.hasPosition || incomingSeq > peer.positionSeq) {
        const nextX = clamp(data.x, 0, WORLD.width)
        const nextY = clamp(data.y, 0, WORLD.height)
        peer.x = nextX
        peer.y = nextY
        peer.targetX = nextX
        peer.targetY = nextY
        peer.positionSeq = incomingSeq
        peer.hasPosition = true
      }
    }
    peer.lastSeen = Date.now()
    onStatus?.('connected')
    emit()
  }

  stateAction.onMessage((data, { peerId }) => upsert(peerId, data))

  // Position packets use a small dedicated action so continuous movement is not
  // delayed behind profile, chat, or moderation snapshots.
  positionAction.onMessage((data, { peerId }) => {
    if (!Number.isFinite(data?.x) || !Number.isFinite(data?.y) || !Number.isFinite(data?.seq)) return
    upsert(peerId, {
      x: data.x,
      y: data.y,
      positionSeq: data.seq,
      ...(data.fling !== undefined ? { fling: data.fling } : {})
    })
  })

  const updateLocalPing = () => {
    const now = Date.now()
    const samples = [...peers.values()]
      .filter(peer => Number.isFinite(peer.ping) && now - (peer.pingAt || 0) < 9000)
      .map(peer => peer.ping)
    const next = samples.length ? Math.round(samples.reduce((sum, value) => sum + value, 0) / samples.length) : null
    if (local.ping !== next) {
      local.ping = next
      emit()
    }
  }

  const sendPing = (peerId) => {
    if (closed || !peerId) return
    pingAction.send({ kind: 'ping', sentAt: Date.now() }, { target: peerId })
  }

  pingAction.onMessage((data, { peerId }) => {
    if (data?.kind === 'ping' && Number.isFinite(data.sentAt)) {
      pingAction.send({ kind: 'pong', sentAt: data.sentAt }, { target: peerId })
      return
    }
    if (data?.kind !== 'pong' || !Number.isFinite(data.sentAt)) return
    const peer = ensurePeer(peerId)
    peer.ping = Math.max(0, Date.now() - data.sentAt)
    peer.pingAt = Date.now()
    peer.lastSeen = Date.now()
    updateLocalPing()
  })

  const sendAvatarTo = (peerId) => {
    if (closed || !peerId || !local.avatar || local.safeMode || local.ghostMode) return
    avatarAction.send({ avatar: local.avatar }, { target: peerId })
  }

  const requestAvatarFrom = (peerId) => {
    if (!closed && peerId) avatarAction.send({ request: true }, { target: peerId })
  }

  avatarAction.onMessage((data, { peerId }) => {
    if (data?.request === true) {
      sendAvatarTo(peerId)
      return
    }
    if (typeof data?.avatar !== 'string' || data.avatar.length > 18000) return
    const peer = ensurePeer(peerId)
    peer.avatar = data.avatar
    peer.lastSeen = Date.now()
    emit()
  })

  chatAction.onMessage((data, { peerId }) => {
    if (typeof data?.text !== 'string') return
    const peer = ensurePeer(peerId)
    const hidden = Boolean(data.ghostMode)
    const privateProfile = Boolean(data.safeMode)
    const message = {
      id: makeId(),
      peerId,
      name: hidden ? '?' : String(data.name || peer.name || 'Guest').slice(0, 24),
      region: hidden || privateProfile ? '' : String(data.region || peer.region || 'XX'),
      text: data.text.slice(0, MAX_CHAT),
      at: Number(data.at) || Date.now(),
      isAdmin: Boolean(data.isAdmin && !hidden && !privateProfile),
      ghostMode: hidden,
      safeMode: privateProfile
    }
    peer.name = message.name
    peer.region = message.region
    peer.isAdmin = Boolean(data.isAdmin)
    peer.ghostMode = hidden
    peer.safeMode = privateProfile
    const bubbleAt = Date.now()
    const expiresAt = bubbleAt + 5000
    const previousBubbles = (peer.chatBubbles || []).filter(item => item.expiresAt > Date.now()).map(item => ({ ...item, shiftFrom: 41, shiftAt: bubbleAt }))
    peer.chatBubbles = [...previousBubbles, { id: message.id, text: message.text, at: bubbleAt, expiresAt, shiftFrom: 0, shiftAt: bubbleAt }].slice(-3)
    peer.chatText = message.text
    peer.chatExpiresAt = expiresAt
    peer.lastSeen = Date.now()
    onChat?.(message)
    emit()
  })

  emoteAction.onMessage((data, { peerId }) => {
    const peer = ensurePeer(peerId)
    const valid = ['👋', '❤️', '😂', '🔥', '😭']
    if (!valid.includes(data?.emoji)) return
    peer.emote = data.emoji
    peer.emoteUntil = Date.now() + 3000
    peer.lastSeen = Date.now()
    emit()
  })

  adminAction.onMessage((data, { peerId }) => {
    // Reject commands from peers whose current player profile is not an admin.
    const sender = peers.get(peerId)
    if (!sender?.isAdmin || !data || data.target !== localId || typeof data.type !== 'string') return

    const until = Date.now() + 10000
    const clearFreeze = () => {
      if (freezeTimer) clearTimeout(freezeTimer)
      freezeTimer = null
      local.frozenUntil = 0
      local.frozenBy = ''
    }
    if (['jail', 'release', 'grab', 'ungrab', 'fling', 'summon'].includes(data.type)) clearFreeze()
    switch (data.type) {
      case 'jail':
        local.jailed = true
        local.jailedBy = peerId
        local.grabbedBy = ''
        local.grabTarget = null
        local.fling = null
        break
      case 'release':
        local.jailed = false
        local.jailedBy = ''
        local.grabbedBy = ''
        local.grabTarget = null
        break
      case 'grab':
        local.jailed = true
        local.jailedBy = peerId
        local.grabbedBy = peerId
        local.grabTarget = { x: local.x, y: local.y }
        local.fling = null
        break
      case 'ungrab':
        if (local.grabbedBy && local.grabbedBy !== peerId) return
        local.jailed = false
        local.jailedBy = ''
        local.grabbedBy = ''
        local.grabTarget = null
        break
      case 'grabFollow':
        if (local.grabbedBy === peerId && Number.isFinite(data.x) && Number.isFinite(data.y)) {
          local.grabTarget = {
            x: clamp(data.x + 34, 100, WORLD.width - 100),
            y: clamp(data.y + 22, 100, WORLD.height - 100)
          }
        }
        break
      case 'fling':
        local.jailed = false
        local.jailedBy = ''
        local.grabbedBy = ''
        local.grabTarget = null
        local.fling = {
          vx: (Math.random() - 0.5) * 1050,
          vy: -560 - Math.random() * 420,
          spin: (Math.random() - 0.5) * 10,
          startedAt: Date.now()
        }
        break
      case 'freeze':
        local.jailed = false
        local.jailedBy = ''
        local.grabbedBy = ''
        local.grabTarget = null
        clearFreeze()
        local.frozenUntil = until
        local.frozenBy = peerId
        freezeTimer = setTimeout(() => {
          if (local.frozenUntil !== until) return
          local.frozenUntil = 0
          local.frozenBy = ''
          freezeTimer = null
          stateAction.send(snapshot())
          emit()
        }, Math.max(0, until - Date.now()))
        break
      case 'summon':
        if (Number.isFinite(data.x) && Number.isFinite(data.y)) {
          local.jailed = false
          local.jailedBy = ''
          local.grabbedBy = ''
          local.grabTarget = null
          local.x = clamp(data.x + 42, 100, WORLD.width - 100)
          local.y = clamp(data.y + 28, 100, WORLD.height - 100)
          local.teleportAt = Date.now()
          positionSequence += 1
          positionAction.send({ x: local.x, y: local.y, seq: positionSequence, fling: null })
        }
        break
      case 'setScale':
        local.scale = clamp(Number(data.scale) || 1, 0.08, 8)
        break
      case 'resetScale':
        local.scale = 1
        break
      default:
        return
    }

    onAdminCommand?.({ ...data, from: peerId })
    stateAction.send(snapshot())
    emit()
  })

  const pendingPeerSync = new Set()
  const syncPeer = (peerId) => {
    if (closed) return
    // Include the compact avatar in targeted profile sync. The separate
    // avatar channel remains for updates, but this handshake is reliable even
    // when the first avatar request races peer data-channel readiness.
    stateAction.send({
      ...snapshot(),
      avatar: (!local.safeMode && !local.ghostMode) ? local.avatar : ''
    }, { target: peerId })
    sendAvatarTo(peerId)
  }

  room.onPeerJoin(({ peerId }) => {
    if (closed) return
    // Both sides request and resend profile art because peers can be announced
    // before their data channels are ready, especially after a mobile refresh.
    requestAvatarFrom(peerId)
    syncPeer(peerId)
    for (const delay of [180, 720, 1600, 3200]) {
      const timer = setTimeout(() => {
        pendingPeerSync.delete(timer)
        syncPeer(peerId)
        requestAvatarFrom(peerId)
      }, delay)
      pendingPeerSync.add(timer)
    }
    onStatus?.('connected')
    sendPing(peerId)
  }, { replay: true })

  room.onPeerLeave(({ peerId }) => {
    peers.delete(peerId)
    grabbedTargets.delete(peerId)
    if (local.grabbedBy === peerId || local.jailedBy === peerId) {
      local.jailed = false
      local.jailedBy = ''
      local.grabbedBy = ''
      local.grabTarget = null
      stateAction.send(snapshot())
    }
    if (local.frozenBy === peerId) {
      if (freezeTimer) clearTimeout(freezeTimer)
      freezeTimer = null
      local.frozenUntil = 0
      local.frozenBy = ''
      stateAction.send(snapshot())
    }
    updateLocalPing()
    emit()
    onStatus?.(peers.size ? 'connected' : 'solo')
  })

  room.onError((error) => {
    onStatus?.(error?.code === 'room-full' ? 'full' : 'relay-error')
  })

  room.getSelf().then(({ peerId }) => {
    if (closed) return
    localId = peerId
    local.id = localId
    onLocalId?.(localId)
    stateAction.send(snapshot())
    onStatus?.(peers.size ? 'connected' : 'solo')
    emit()
  }).catch((error) => {
    console.warn('Unable to resolve Trystero peer identity:', error)
    onStatus?.('connecting')
  })

  const sendPosition = (x, y, moving = false, fling = undefined) => {
    local.x = clamp(x, 0, WORLD.width)
    local.y = clamp(y, 0, WORLD.height)
    if (fling !== undefined) local.fling = fling
    const now = performance.now()
    const changed = !Number.isFinite(lastX) || !Number.isFinite(lastY) ||
      Math.abs(local.x - lastX) > 0.35 || Math.abs(local.y - lastY) > 0.35
    const stopped = wasMoving && !moving
    if (now - lastPositionSent < 60 || !(changed || stopped || Boolean(local.fling))) return

    lastPositionSent = now
    positionSequence += 1
    lastX = local.x
    lastY = local.y
    wasMoving = Boolean(moving)
    positionAction.send({ x: local.x, y: local.y, seq: positionSequence, fling: local.fling })

    // Grab follows the admin's authoritative local position.
    for (const target of grabbedTargets) {
      adminAction.send({ target, type: 'grabFollow', x: local.x, y: local.y }, { target })
    }
  }

  const sendMessage = (text) => {
    const clean = String(text || '').trim().slice(0, MAX_CHAT)
    if (!clean) return
    const at = Date.now()
    const messageId = makeId()
    const expiresAt = at + 5000
    const previousBubbles = (local.chatBubbles || []).filter(item => item.expiresAt > at).map(item => ({ ...item, shiftFrom: 41, shiftAt: at }))
    local.chatBubbles = [...previousBubbles, { id: messageId, text: clean, at, expiresAt, shiftFrom: 0, shiftAt: at }].slice(-3)
    local.chatText = clean
    local.chatExpiresAt = expiresAt
    stateAction.send(snapshot())
    chatAction.send({
      id: messageId,
      name: local.ghostMode ? '?' : local.name,
      region: (local.ghostMode || local.safeMode) ? '' : local.region,
      text: clean,
      at,
      isAdmin: Boolean(local.isAdmin && !local.ghostMode && !local.safeMode),
      ghostMode: local.ghostMode,
      safeMode: local.safeMode
    })
  }

  const updateAvatar = (value) => {
    local.avatar = value || ''
    if (!local.safeMode && !local.ghostMode) avatarAction.send({ avatar: local.avatar })
    emit()
  }

  const updateProfile = (patch) => {
    Object.assign(local, patch)
    if (patch.avatar !== undefined) {
      avatarAction.send({ avatar: (!local.safeMode && !local.ghostMode) ? local.avatar : '' })
    }
    stateAction.send(snapshot())
    emit()
  }

  const sendAdminCommand = (target, type, extra = {}) => {
    if (!local.isAdmin || !target || target === localId) return
    const peer = peers.get(target)
    if (!peer) return
    adminAction.send({ target, type, ...extra }, { target })
    if (type === 'grab') grabbedTargets.add(target)
    if (type === 'ungrab' || type === 'release' || type === 'fling' || type === 'summon' || type === 'jail' || type === 'freeze') {
      grabbedTargets.delete(target)
    }
  }

  const sendEmote = (emoji) => {
    if (!['👋', '❤️', '😂', '🔥', '😭'].includes(emoji)) return
    local.emote = emoji
    local.emoteUntil = Date.now() + 3000
    emoteAction.send({ emoji })
    emit()
  }

  const heartbeat = setInterval(() => {
    if (!closed) stateAction.send(snapshot())
  }, 1800)

  const avatarRetry = setInterval(() => {
    if (closed) return
    for (const peer of peers.values()) {
      if (!peer.avatar) requestAvatarFrom(peer.id)
    }
  }, 4500)

  const pingTimer = setInterval(() => {
    if (closed) return
    for (const peerId of peers.keys()) sendPing(peerId)
    updateLocalPing()
  }, 3000)

  const prune = setInterval(() => {
    const cutoff = Date.now() - 18000
    for (const [peerId, peer] of peers) {
      if (peer.lastSeen < cutoff) peers.delete(peerId)
    }
    emit()
    if (!peers.size) onStatus?.('solo')
  }, 5000)

  return {
    local,
    sendPosition,
    sendMessage,
    updateAvatar,
    updateProfile,
    sendAdminCommand,
    sendEmote,
    close: () => {
      if (closed) return
      for (const target of grabbedTargets) {
        adminAction.send({ target, type: 'ungrab' }, { target })
      }
      grabbedTargets.clear()
      closed = true
      clearInterval(heartbeat)
      clearInterval(avatarRetry)
      clearInterval(pingTimer)
      clearInterval(prune)
      if (freezeTimer) clearTimeout(freezeTimer)
      freezeTimer = null
      for (const timer of pendingPeerSync) clearTimeout(timer)
      pendingPeerSync.clear()
      room.leave()
    }
  }
}
