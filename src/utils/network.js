import { joinRoom } from 'trystero'
import { getSpawnPoint } from './mapData'

export const ROOM_ID = 'browserhangout-global-v1'
const APP_ID = 'rakhan17/browserhangout'
const MAX_CHAT = 180

export function detectRegion() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  const city = zone.split('/').pop() || ''
  const known = { Jakarta: 'ID', Pontianak: 'ID', Makassar: 'ID', Jayapura: 'ID', Balikpapan: 'ID', Singapore: 'SG', Tokyo: 'JP', Seoul: 'KR', Bangkok: 'TH', Manila: 'PH', Kolkata: 'IN', Dubai: 'AE', London: 'GB', Paris: 'EU', Berlin: 'EU', New_York: 'US', Los_Angeles: 'US', Chicago: 'US', Toronto: 'CA', Sydney: 'AU', Auckland: 'NZ' }
  return known[city] || (zone.startsWith('Asia/') ? 'ASIA' : zone.startsWith('Europe/') ? 'EU' : zone.startsWith('America/') ? 'AMER' : 'GLOBAL')
}

export function connectRoom({ name, avatar = '', isAdmin = false, onPlayers, onChat, onStatus, onLocalId, onAdminCommand }) {
  const room = joinRoom({ appId: APP_ID, relayConfig: { redundancy: 5, warnOnRelayFailure: false } }, ROOM_ID)
  const stateAction = room.makeAction('player-state')
  const chatAction = room.makeAction('global-chat')
  const avatarAction = room.makeAction('player-avatar')
  const pingAction = room.makeAction('ping')
  const pongAction = room.makeAction('pong')
  const adminAction = room.makeAction('adminCmd')
  const region = detectRegion()
  const peers = new Map()
  const grabbedTargets = new Set()
  const pendingPings = new Map()
  const spawn = getSpawnPoint()
  let localId = ''
  let lastPositionSent = 0
  let lastSentX = NaN, lastSentY = NaN, wasMoving = false, closed = false
  const local = { id: '', name, region, x: spawn.x, y: spawn.y, ping: null, avgPing: null, avatar, isAdmin, emote: '', emoteUntil: 0, jailed: false, frozenUntil: 0, scale: 1, grabbedBy: '', teleportAt: 0, chatText: '', chatExpiresAt: 0 }
  const emit = () => {
    const pings = [...peers.values()].map(p => p.ping).filter(Number.isFinite)
    local.avgPing = pings.length ? Math.round(pings.reduce((a, b) => a + b, 0) / pings.length) : null
    onPlayers({ local: { ...local }, players: [...peers.values()] })
  }
  const stateSnapshot = () => { const { avatar: ignoredAvatar, ...snapshot } = local; return snapshot }
  const ensurePeer = (peerId) => {
    if (!peers.has(peerId)) peers.set(peerId, { id: peerId, name: 'Guest', region: 'GLOBAL', x: spawn.x, y: spawn.y, targetX: spawn.x, targetY: spawn.y, ping: null, avatar: '', isAdmin: false, emote: '', emoteUntil: 0, jailed: false, frozenUntil: 0, scale: 1, grabbedBy: '', chatText: '', chatExpiresAt: 0, lastSeen: Date.now() })
    return peers.get(peerId)
  }
  const upsertState = (peerId, data) => {
    if (!peerId || peerId === localId || !data || typeof data !== 'object') return
    const p = ensurePeer(peerId)
    p.name = String(data.name || 'Guest').slice(0, 16)
    p.region = String(data.region || 'GLOBAL').slice(0, 8)
    p.isAdmin = Boolean(data.isAdmin)
    for (const key of ['emote', 'emoteUntil', 'jailed', 'frozenUntil', 'scale', 'grabbedBy', 'fling']) if (data[key] !== undefined) p[key] = data[key]
    const x = Number(data.x), y = Number(data.y)
    if (Number.isFinite(x) && Number.isFinite(y)) { p.targetX = Math.max(0, Math.min(4800, x)); p.targetY = Math.max(0, Math.min(3600, y)) }
    if (typeof data.chatText === 'string') p.chatText = data.chatText.slice(0, 120)
    if (Number.isFinite(Number(data.chatExpiresAt))) p.chatExpiresAt = Number(data.chatExpiresAt)
    p.lastSeen = Date.now()
    onStatus('connected')
    emit()
  }

  stateAction.onMessage((data, { peerId }) => upsertState(peerId, data))
  chatAction.onMessage((data, { peerId }) => {
    if (!data || typeof data.text !== 'string') return
    const p = ensurePeer(peerId)
    const message = { id: crypto.randomUUID(), peerId, name: String(data.name || p.name || 'Guest').slice(0, 16), region: String(data.region || p.region || 'GLOBAL').slice(0, 8), text: data.text.slice(0, MAX_CHAT), at: Number(data.at) || Date.now(), isAdmin: Boolean(data.isAdmin) }
    p.name = message.name; p.region = message.region; p.isAdmin = message.isAdmin
    p.chatText = message.text; p.chatExpiresAt = Date.now() + 6000; p.lastSeen = Date.now()
    onChat(message); emit()
  })
  avatarAction.onMessage((data, { peerId }) => {
    if (!data || typeof data.avatar !== 'string' || data.avatar.length > 18000) return
    const p = ensurePeer(peerId); p.avatar = data.avatar; p.lastSeen = Date.now(); emit()
  })
  pingAction.onMessage((data, { peerId }) => { if (Number.isFinite(data?.t)) pongAction.send({ t: data.t }, { target: peerId }) })
  pongAction.onMessage((data, { peerId }) => {
    const started = pendingPings.get(peerId)
    if (started === undefined || !Number.isFinite(data?.t) || data.t !== started) return
    const p = peers.get(peerId); pendingPings.delete(peerId)
    if (p) { p.ping = Math.max(0, Math.round(performance.now() - started)); p.lastSeen = Date.now(); emit() }
  })
  adminAction.onMessage((data, { peerId }) => {
    if (!data || data.target !== localId || typeof data.type !== 'string') return
    // Commands are intentionally peer-to-peer; this client-side role is a social feature, not a security boundary.
    onAdminCommand?.({ ...data, from: peerId })
    const until = Date.now() + 10000
    if (data.type === 'jail') { local.jailed = true; local.grabbedBy = '' }
    if (data.type === 'release') { local.jailed = false; local.grabbedBy = '' }
    if (data.type === 'freeze') local.frozenUntil = until
    if (data.type === 'unfreeze') local.frozenUntil = 0
    if (data.type === 'scale') local.scale = local.scale === 1 ? 1.8 : 1
    if (data.type === 'small') local.scale = local.scale === .6 ? 1 : .6
    if (data.type === 'grab') { local.grabbedBy = peerId; local.jailed = true }
    if (data.type === 'ungrab') { local.grabbedBy = ''; local.jailed = false }
    if (data.type === 'fling') { local.jailed = false; local.grabbedBy = ''; local.fling = { vx: (Math.random() - .5) * 950, vy: -500 - Math.random() * 500 } }
    if (data.type === 'summon' && Number.isFinite(data.x) && Number.isFinite(data.y)) { local.x = data.x + 34; local.y = data.y + 12; local.teleportAt = Date.now() }
    if (data.type === 'drag' && Number.isFinite(data.x) && Number.isFinite(data.y)) { local.x = data.x + 28; local.y = data.y + 18; local.teleportAt = Date.now() }
    stateAction.send(stateSnapshot()); emit()
  })

  room.onPeerJoin(({ peerId }) => {
    stateAction.send(stateSnapshot(), { target: peerId })
    if (local.avatar) avatarAction.send({ avatar: local.avatar }, { target: peerId })
    onStatus('connected')
  })
  room.onPeerLeave(({ peerId }) => { peers.delete(peerId); pendingPings.delete(peerId); emit(); onStatus(peers.size ? 'connected' : 'solo') })
  room.onError(error => onStatus(error?.code === 'room-full' ? 'full' : 'relay-error'))
  room.getSelf().then(({ peerId, userId }) => { localId = peerId || userId; local.id = localId; onLocalId(localId); onStatus(peers.size ? 'connected' : 'solo'); emit() }).catch(() => onStatus('connecting'))

  const sendPosition = (x, y, moving = false) => {
    local.x = x; local.y = y
    const now = performance.now()
    const changed = Math.abs(x - lastSentX) > .8 || Math.abs(y - lastSentY) > .8
    const stopped = wasMoving && !moving
    if (now - lastPositionSent >= 60 && (changed || stopped)) {
      lastPositionSent = now; lastSentX = x; lastSentY = y; wasMoving = moving
      stateAction.send(stateSnapshot())
    }
  }
  const sendMessage = text => {
    const clean = String(text).trim().slice(0, MAX_CHAT)
    if (!clean) return
    local.chatText = clean.slice(0, 120); local.chatExpiresAt = Date.now() + 6000
    stateAction.send(stateSnapshot()); chatAction.send({ name: local.name, region, text: clean, at: Date.now(), isAdmin: local.isAdmin })
  }
  const updateAvatar = nextAvatar => { local.avatar = nextAvatar || ''; avatarAction.send({ avatar: local.avatar }); emit() }
  const sendAdminCommand = (target, type, extra = {}) => {
    if (!isAdmin || !target) return
    adminAction.send({ target, type, ...extra }, { target })
    if (type === 'grab') grabbedTargets.add(target)
    if (type === 'ungrab' || type === 'release') grabbedTargets.delete(target)
  }
  const sendEmote = emoji => { local.emote = emoji; local.emoteUntil = Date.now() + 3000; stateAction.send(stateSnapshot()); emit() }
  const heartbeatTimer = setInterval(() => stateAction.send(stateSnapshot()), 3000)
  const pingTimer = setInterval(() => { for (const peerId of peers.keys()) { const t = performance.now(); pendingPings.set(peerId, t); pingAction.send({ t }, { target: peerId }) } }, 2500)
  const pruneTimer = setInterval(() => {
    const cutoff = Date.now() - 20000
    for (const [peerId, peer] of peers) if ((peer.lastSeen || 0) < cutoff) { peers.delete(peerId); pendingPings.delete(peerId) }
    emit(); if (!peers.size) onStatus('solo')
  }, 5000)
  return {
    local, region, sendPosition, sendMessage, updateAvatar, sendAdminCommand, sendEmote,
    close: () => { if (closed) return; closed = true; clearInterval(heartbeatTimer); clearInterval(pingTimer); clearInterval(pruneTimer); room.leave() }
  }
}
