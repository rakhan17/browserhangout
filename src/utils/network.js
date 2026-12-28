import { joinRoom } from 'trystero'

export const ROOM_ID = 'browserhangout-global-v1'
const APP_ID = 'rakhan17/browserhangout'

export function detectRegion() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  const region = zone.split('/')[0] === 'Asia' ? zone.split('/')[1] : zone.split('/')[0]
  const map = {
    Jakarta: 'ID', Pontianak: 'ID', Makassar: 'ID', Jayapura: 'ID',
    Singapore: 'SG', Tokyo: 'JP', Seoul: 'KR', Bangkok: 'TH', Manila: 'PH',
    Kolkata: 'IN', Dubai: 'AE', London: 'GB', Paris: 'EU', Berlin: 'EU',
    New_York: 'US', Los_Angeles: 'US', Chicago: 'US', Toronto: 'CA',
    Sydney: 'AU', Auckland: 'NZ'
  }
  return map[region] || (zone.startsWith('Asia/') ? 'ASIA' : zone.startsWith('Europe/') ? 'EU' : zone.startsWith('America/') ? 'AMER' : 'GLOBAL')
}

export function connectRoom({ name, onPlayers, onChat, onStatus, onLocalId }) {
  const room = joinRoom({ appId: APP_ID, relayConfig: { redundancy: 5, warnOnRelayFailure: false } }, ROOM_ID)
  const [state, sendState] = room.makeAction('player-state')
  const [chat, sendChat] = room.makeAction('global-chat')
  const [probe, sendProbe] = room.makeAction('latency-probe')
  const [reply, sendReply] = room.makeAction('latency-reply')
  const region = detectRegion()
  const peers = new Map()
  const pending = new Map()
  let closed = false
  let lastSent = 0
  const local = { id: '', name, region, x: 1200, y: 520, ping: 0, chatText: '', chatExpiresAt: 0 }
  const emit = () => onPlayers({ local: { ...local }, players: [...peers.values()] })
  const upsert = (id, data) => {
    if (!id || id === local.id || !data || typeof data !== 'object') return
    const old = peers.get(id) || { id, x: 1200, y: 520, targetX: 1200, targetY: 520, ping: null, chatText: '', chatExpiresAt: 0 }
    peers.set(id, {
      ...old,
      name: String(data.name || 'Guest').slice(0, 16),
      region: String(data.region || 'GLOBAL').slice(0, 8),
      targetX: Number.isFinite(Number(data.x)) ? Number(data.x) : old.targetX,
      targetY: Number.isFinite(Number(data.y)) ? Number(data.y) : old.targetY,
      chatText: typeof data.chatText === 'string' ? data.chatText.slice(0, 120) : old.chatText,
      chatExpiresAt: Number(data.chatExpiresAt) || old.chatExpiresAt,
      lastSeen: Date.now()
    })
    emit()
  }

  state.onMessage((data, { userId }) => upsert(userId, data))
  chat.onMessage((data, { userId }) => {
    if (!data || typeof data.text !== 'string') return
    const message = { id: crypto.randomUUID(), peerId: userId, name: String(data.name || 'Guest').slice(0, 16), region: String(data.region || 'GLOBAL'), text: data.text.slice(0, 180), at: Date.now() }
    onChat(message)
    const p = peers.get(userId)
    if (p) { p.chatText = message.text; p.chatExpiresAt = Date.now() + 5600; p.lastSeen = Date.now(); emit() }
  })
  probe.onMessage((data, { userId }) => {
    if (data?.ts) sendReply({ ts: data.ts }, { target: userId })
  })
  reply.onMessage((data, { userId }) => {
    const started = pending.get(data?.ts)
    if (started !== undefined) {
      const ms = Math.max(0, Math.round(performance.now() - started))
      pending.delete(data.ts)
      const p = peers.get(userId)
      if (p) { p.ping = ms; p.lastSeen = Date.now(); emit() }
    }
  })
  room.onPeerJoin(({ peerId }) => {
    sendState({ ...local }, { target: peerId })
    onStatus('connected')
  })
  room.onPeerLeave(({ userId }) => { peers.delete(userId); emit() })
  room.onError((error) => onStatus(error?.code === 'room-full' ? 'full' : 'relay-error'))

  room.getSelf().then(({ userId }) => {
    local.id = userId
    onLocalId(userId)
    onStatus('connected')
    emit()
  }).catch(() => onStatus('connecting'))

  const sendPosition = (x, y) => {
    local.x = x
    local.y = y
    const now = performance.now()
    if (now - lastSent >= 50) {
      lastSent = now
      sendState({ ...local })
    }
    emit()
  }
  const sendMessage = (text) => {
    const expires = Date.now() + 5600
    local.chatText = text.slice(0, 120)
    local.chatExpiresAt = expires
    sendState({ ...local })
    const payload = { name: local.name, region, text: text.slice(0, 180), at: Date.now() }
    sendChat(payload)
    onChat({ id: crypto.randomUUID(), peerId: local.id, name: local.name, region, text: payload.text, at: payload.at })
    emit()
  }
  const heartbeatTimer = setInterval(() => sendState({ ...local }), 2200)
  const pingTimer = setInterval(() => {
    for (const id of peers.keys()) {
      const ts = Date.now() + Math.random()
      pending.set(ts, performance.now())
      probe.send({ ts }, { target: id })
    }
    if (pending.size > 100) pending.clear()
  }, 2500)
  const pruneTimer = setInterval(() => {
    const cutoff = Date.now() - 18000
    for (const [id, p] of peers) if ((p.lastSeen || 0) < cutoff) peers.delete(id)
    emit()
  }, 6000)

  return {
    local, region, sendPosition, sendMessage,
    close: () => {
      if (closed) return
      closed = true
      clearInterval(heartbeatTimer)
      clearInterval(pingTimer)
      clearInterval(pruneTimer)
      room.leave()
    }
  }
}