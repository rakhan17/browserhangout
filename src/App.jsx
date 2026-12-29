import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  CircleHelp, Compass, Ghost, Leaf, LockKeyhole, LogOut, Maximize2, Map as MapIcon,
  MessageCircle, Minimize2, Send, Settings2, ShieldCheck, ShieldOff, Smile,
  Snowflake, Sparkles, Users, X, Zap
} from 'lucide-react'
import GameCanvas from './components/GameCanvas'
import { connectRoom, detectRegion, regionFlag } from './utils/network'
import { compressAvatar } from './utils/avatar'

const readStorage = (key) => { try { return localStorage.getItem(key) || '' } catch { return '' } }
const savedName = readStorage('browserhangout-name')
const savedAvatar = readStorage('browserhangout-avatar')
const EMOTES = ['👋', '❤️', '😂', '🔥', '😭']

function VirtualJoystick({ onChange }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const active = useRef(false)
  const move = (event) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const dx = event.clientX - rect.left - rect.width / 2
    const dy = event.clientY - rect.top - rect.height / 2
    const limit = rect.width * .34
    const length = Math.hypot(dx, dy)
    const factor = length > limit ? limit / length : 1
    const x = dx * factor
    const y = dy * factor
    setOffset({ x, y })
    onChange({ x: x / limit, y: y / limit })
  }
  const stop = () => {
    active.current = false
    setOffset({ x: 0, y: 0 })
    onChange({ x: 0, y: 0 })
  }
  return <div className="joystick" aria-label="Analog movement control"
    onPointerDown={event => { active.current = true; event.currentTarget.setPointerCapture(event.pointerId); move(event) }}
    onPointerMove={event => active.current && move(event)}
    onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
    <span className="joystick-ring" />
    <div className="joystick-knob" style={{ transform: 'translate(' + offset.x + 'px,' + offset.y + 'px)' }} />
  </div>
}

function DirectionPad({ onMove }) {
  const directions = [
    { key: 'up', x: 1, y: 0, Icon: ChevronUp, cls: 'dpad-up' },
    { key: 'left', x: 0, y: 1, Icon: ChevronLeft, cls: 'dpad-left' },
    { key: 'right', x: 0, y: 2, Icon: ChevronRight, cls: 'dpad-right' },
    { key: 'down', x: 1, y: 1, Icon: ChevronDown, cls: 'dpad-down' }
  ]
  return <div className="dpad" aria-label="Manual directional buttons">
    {directions.map(({ key, Icon, cls }) => <button key={key} className={'dpad-key ' + cls}
      aria-label={'Move ' + key}
      onPointerDown={event => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); onMove(key, true) }}
      onPointerUp={() => onMove(key, false)}
      onPointerCancel={() => onMove(key, false)}
      onLostPointerCapture={() => onMove(key, false)}>
      <Icon size={18} strokeWidth={2.5}/>
    </button>)}
  </div>
}

export default function App() {
  const [name, setName] = useState(savedName)
  const [avatar, setAvatar] = useState(savedAvatar)
  const [joined, setJoined] = useState(false)
  const [status, setStatus] = useState('idle')
  const [localPlayer, setLocalPlayer] = useState({ name: savedName, region: detectRegion(), avatar: savedAvatar, ping: null })
  const [players, setPlayers] = useState([])
  const [messages, setMessages] = useState([])
  const [chatOpen, setChatOpen] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [localChat, setLocalChat] = useState(null)
  const [safeMode, setSafeMode] = useState(false)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [adminTarget, setAdminTarget] = useState(null)
  const [adminPanel, setAdminPanel] = useState(false)
  const [ghostMode, setGhostMode] = useState(false)
  const [selfScale, setSelfScale] = useState('1')
  const [targetScale, setTargetScale] = useState('1')
  const [chatPanel, setChatPanel] = useState(false)
  const [mapVisible, setMapVisible] = useState(typeof window !== 'undefined' && window.innerWidth >= 768)
  const [emotePanel, setEmotePanel] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [moveVector, setMoveVector] = useState({ x: 0, y: 0 })
  const [sprinting, setSprinting] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const network = useRef(null)
  const originalName = useRef(savedName)
  const originalNameInput = useRef(savedName)
  const originalAvatar = useRef(savedAvatar)
  const localPosition = useRef({ x: 1540, y: 3660 })
  const chatEndRef = useRef(null)
  const chatInputRef = useRef(null)
  const avatarInputRef = useRef(null)
  const isChatOpenRef = useRef(false)
  const dpadKeys = useRef(new Set())

  const addChat = useCallback((message) => setMessages(old => [...old.slice(-49), message]), [])
  const sendPosition = useCallback((x, y, moving, fling) => {
    localPosition.current = { x, y }
    network.current?.sendPosition(x, y, moving, fling)
  }, [])

  const openChat = useCallback(() => {
    isChatOpenRef.current = true
    setChatOpen(true)
    setChatPanel(true)
    requestAnimationFrame(() => chatInputRef.current?.focus())
  }, [])
  const closeChat = useCallback(() => {
    isChatOpenRef.current = false
    setChatOpen(false)
    setChatInput('')
    chatInputRef.current?.blur()
  }, [])

  const connect = () => {
    const rawName = name.trim()
    originalNameInput.current = rawName
    const isAdmin = rawName.includes('[17102009]')
    const clean = rawName.replaceAll('[17102009]', '').replace(/\s+/g, ' ').trim().slice(0, 16)
    if (!clean || network.current) return
    document.activeElement?.blur()
    setName(clean)
    originalName.current = clean
    originalAvatar.current = avatar
    try { localStorage.setItem('browserhangout-name', clean) } catch {}
    setLocalPlayer({ name: clean, region: detectRegion(), avatar, ping: null, isAdmin })
    setJoined(true)
    setStatus('connecting')
    network.current = connectRoom({
      name: clean,
      avatar,
      isAdmin,
      onPlayers: ({ players: list, local }) => {
        setPlayers(list)
        if (Number.isFinite(local?.x) && Number.isFinite(local?.y)) localPosition.current = { x: local.x, y: local.y }
        setLocalPlayer(previous => ({ ...previous, ...local }))
      },
      onChat: addChat,
      onStatus: setStatus,
      onLocalId: (id) => setLocalPlayer(previous => ({ ...previous, id }))
    })
  }

  const leave = () => {
    network.current?.close()
    network.current = null
    closeChat()
    setJoined(false)
    setStatus('idle')
    setPlayers([])
    setMessages([])
    setLocalChat(null)
    localPosition.current = { x: 1540, y: 3660 }
    setName(originalNameInput.current)
    setSafeMode(false)
    setGhostMode(false)
    setAdminPanel(false)
    setAdminTarget(null)
    setMoveVector({ x: 0, y: 0 })
    setSprinting(false)
    dpadKeys.current.clear()
  }

  const sendChat = (event) => {
    event?.preventDefault()
    const text = chatInput.trim().slice(0, 180)
    if (!text || !network.current) return
    const at = Date.now()
    addChat({
      id: crypto.randomUUID(), peerId: localPlayer.id,
      name: localPlayer.ghostMode ? '?' : localPlayer.name,
      region: localPlayer.ghostMode || safeMode ? '' : localPlayer.region,
      text, at, isAdmin: localPlayer.isAdmin && !localPlayer.ghostMode,
      ghostMode: localPlayer.ghostMode, safeMode
    })
    setLocalChat({ text, expiresAt: at + 6000 })
    network.current.sendMessage(text)
    setChatInput('')
    closeChat()
  }

  const toggleSafeMode = () => {
    const next = !safeMode
    setSafeMode(next)
    const profile = next
      ? { name: 'GUEST#' + Math.floor(1000 + Math.random() * 9000), region: '', avatar: '', safeMode: true }
      : { name: originalName.current, region: detectRegion(), avatar: ghostMode ? '' : originalAvatar.current, safeMode: false }
    setLocalPlayer(previous => ({ ...previous, ...profile }))
    network.current?.updateProfile(profile)
  }

  const toggleGhostMode = () => {
    const next = !ghostMode
    setGhostMode(next)
    const profile = { ghostMode: next, avatar: next || safeMode ? '' : originalAvatar.current }
    setLocalPlayer(previous => ({ ...previous, ...profile }))
    network.current?.updateProfile(profile)
  }

  const applySelfScale = () => {
    const scale = Number(selfScale)
    if (!Number.isFinite(scale) || scale < .08 || scale > 8) return
    setLocalPlayer(previous => ({ ...previous, scale }))
    network.current?.updateProfile({ scale })
  }
  const applyTargetScale = () => {
    const scale = Number(targetScale)
    if (!adminTarget || !Number.isFinite(scale) || scale < .08 || scale > 8) return
    network.current?.sendAdminCommand(adminTarget.id, 'setScale', { scale })
    setAdminTarget(null)
  }
  const adminAction = (type, extra = {}) => {
    if (!adminTarget) return
    network.current?.sendAdminCommand(adminTarget.id, type, extra)
    setAdminTarget(null)
  }

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        const root = document.documentElement
        if (root.requestFullscreen) await root.requestFullscreen()
        else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen()
      } else if (document.exitFullscreen) await document.exitFullscreen()
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen()
    } catch {}
  }

  const onAvatarFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setAvatarBusy(true)
    setAvatarError('')
    try {
      const dataURL = await compressAvatar(file)
      setAvatar(dataURL)
      setLocalPlayer(previous => ({ ...previous, avatar: dataURL }))
      try { localStorage.setItem('browserhangout-avatar', dataURL) } catch {}
      if (!safeMode && !ghostMode) network.current?.updateAvatar(dataURL)
    } catch (error) {
      setAvatarError(error?.message || 'Tidak bisa memproses foto.')
    } finally {
      setAvatarBusy(false)
    }
  }

  const setPadDirection = (direction, active) => {
    if (active) dpadKeys.current.add(direction)
    else dpadKeys.current.delete(direction)
    const x = (dpadKeys.current.has('right') ? 1 : 0) - (dpadKeys.current.has('left') ? 1 : 0)
    const y = (dpadKeys.current.has('down') ? 1 : 0) - (dpadKeys.current.has('up') ? 1 : 0)
    setMoveVector(previous => {
      const analog = previous.analog || { x: 0, y: 0 }
      return { ...analog, x: Math.max(-1, Math.min(1, x + analog.x)), y: Math.max(-1, Math.min(1, y + analog.y)) }
    })
  }
  const onAnalogMove = (value) => setMoveVector(previous => {
    const x = (dpadKeys.current.has('right') ? 1 : 0) - (dpadKeys.current.has('left') ? 1 : 0)
    const y = (dpadKeys.current.has('down') ? 1 : 0) - (dpadKeys.current.has('up') ? 1 : 0)
    return { analog: value, x: Math.max(-1, Math.min(1, value.x + x)), y: Math.max(-1, Math.min(1, value.y + y)) }
  })

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!joined) return
      if (event.key === '/' && !isChatOpenRef.current) {
        event.preventDefault()
        openChat()
        return
      }
      if (event.key === 'Escape') {
        if (isChatOpenRef.current) { event.preventDefault(); closeChat() }
        else { setAdminPanel(false); setAdminTarget(null); setEmotePanel(false) }
      }
      if (event.key.toLowerCase() === 'e' && !isChatOpenRef.current) setEmotePanel(value => !value)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [joined, openChat, closeChat])

  useEffect(() => () => network.current?.close(), [])
  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement))
    document.addEventListener('fullscreenchange', update)
    document.addEventListener('webkitfullscreenchange', update)
    return () => {
      document.removeEventListener('fullscreenchange', update)
      document.removeEventListener('webkitfullscreenchange', update)
    }
  }, [])

  const online = players.length + (joined ? 1 : 0)
  const statusLabel = status === 'connected' ? 'ONLINE' : status === 'connecting' ? 'CONNECTING' :
    status === 'relay-error' ? 'RELAY ISSUE' : status === 'full' ? 'ROOM FULL' : status === 'solo' ? 'SOLO' : 'OFFLINE'

  return <main className="app-shell">
    <GameCanvas
      joined={joined} player={localPlayer} players={players} localChat={localChat}
      isChatOpenRef={isChatOpenRef} onMove={sendPosition} onSelectPlayer={setAdminTarget}
      onEmote={(emoji) => network.current?.sendEmote(emoji)}
      moveVector={moveVector} sprinting={sprinting} minimapVisible={mapVisible}
    />
    <div className="world-vignette" />

    {!joined ? <section className="lobby-screen">
      <div className="lobby-card">
        <div className="lobby-brand">
          <div className="brand-mark"><Compass size={22}/></div>
          <div><p className="brand-name">BrowserHangout</p><p className="brand-subtitle">A CITY MADE FOR HANGING OUT</p></div>
        </div>
        <div className="lobby-hero">
          <div className="lobby-avatar">{avatar ? <img src={avatar} alt="Avatar preview"/> : <span>?</span>}</div>
          <div className="lobby-hero-copy"><p>YOUR LITTLE CORNER</p><span>Meet people. Wander around. Stay a while.</span></div>
          <button className="quiet-button" type="button" onClick={() => avatarInputRef.current?.click()}><Camera size={15}/> {avatarBusy ? 'Processing' : 'Change photo'}</button>
        </div>
        <label className="field-label" htmlFor="player-name">DISPLAY NAME</label>
        <input id="player-name" className="text-field" maxLength={32} value={name}
          onChange={event => setName(event.target.value)}
          onKeyDown={event => event.key === 'Enter' && connect()}
          placeholder="Enter your name"/>
        <div className="field-foot"><span>Saved on this device only</span><span>{name.length}/32</span></div>
        {avatarError && <p className="inline-error">{avatarError}</p>}
        <button className="join-button" onClick={connect} disabled={!name.trim()}>
          Enter the city <ArrowUpRight size={18}/>
        </button>
        <div className="lobby-foot"><span className="live-dot"/> Peer-to-peer · No account · No database</div>
      </div>
    </section> : <>
      <header className="game-topbar">
        <div className="brand-lockup">
          <div className="brand-mark small"><Compass size={17}/></div>
          <div><p className="brand-name">BrowserHangout</p><p className="brand-subtitle">CITY DISTRICT / GLOBAL ROOM</p></div>
        </div>
        <div className="connection-pill"><span className={'status-light ' + (status === 'connected' ? 'online' : status === 'connecting' ? 'pending' : '')}/>{statusLabel}</div>
      </header>

      <nav className="top-tools" aria-label="Game panels">
        <button className={'tool-button ' + (chatPanel ? 'selected' : '')} onClick={() => setChatPanel(value => !value)} aria-label="Toggle chat"><MessageCircle size={17}/><span>Chat</span></button>
        <button className={'tool-button ' + (mapVisible ? 'selected' : '')} onClick={() => setMapVisible(value => !value)} aria-label="Toggle map"><MapIcon size={17}/><span>Map</span></button>
        <button className={'tool-button ' + (emotePanel ? 'selected' : '')} onClick={() => setEmotePanel(value => !value)} aria-label="Toggle emotes"><Smile size={17}/><span>Emotes</span></button>
        <button className="tool-button compact" onClick={toggleFullscreen} aria-label="Toggle fullscreen">{fullscreen ? <Minimize2 size={17}/> : <Maximize2 size={17}/>}</button>
      </nav>

      {emotePanel && <div className="emote-dock">{EMOTES.map(emoji =>
        <button key={emoji} onClick={() => network.current?.sendEmote(emoji)}>{emoji}</button>)}</div>}

      <aside className={'chat-window ' + (chatPanel ? 'is-open' : '')}>
        <div className="panel-heading">
          <div><p className="panel-eyebrow">LIVE CONVERSATION</p><h2>Global chat</h2></div>
          <div className="online-count"><span className="status-light online"/>{online} online</div>
          <button className="panel-close" onClick={() => setChatPanel(false)} aria-label="Close chat"><X size={16}/></button>
        </div>
        <div className="chat-scroll">
          {messages.length === 0 && <div className="chat-empty"><MessageCircle size={22}/><p>It's quiet in here.</p><span>Start the first conversation.</span></div>}
          {messages.map(message => <div key={message.id} className={'chat-message ' + (message.ghostMode ? 'ghost' : message.isAdmin ? 'admin' : '')}>
            <div className="chat-meta">{message.ghostMode ? '?' : message.name}{!message.ghostMode && message.region ? ' ' + regionFlag(message.region) : ''}</div>
            <p>{message.text}</p>
          </div>)}
          <div ref={chatEndRef}/>
        </div>
        <form className="chat-composer" onSubmit={sendChat}>
          <input ref={chatInputRef} value={chatInput} onChange={event => setChatInput(event.target.value)}
            maxLength={180} placeholder="Write a message…" aria-label="Chat message"/>
          <button disabled={!chatInput.trim()} aria-label="Send message"><Send size={16}/></button>
        </form>
      </aside>

      {online <= 1 && <div className="solo-note"><Users size={14}/> Open another tab or invite a friend to populate the city.</div>}

      {mapVisible && <div className="map-card">
        <div className="map-card-head"><span>MINIMAP</span><span>LIVE</span></div>
        <div className="map-card-canvas"><canvas id="minimap-placeholder" /></div>
      </div>}

      <div className="player-card">
        <div className={'player-avatar ' + (ghostMode ? 'ghost-avatar' : '')}>
          {ghostMode ? <Ghost size={19}/> : safeMode || !avatar ? <span>?</span> : <img src={avatar} alt="Your avatar"/>}
        </div>
        <div className="player-copy"><p>{ghostMode ? '?' : localPlayer.name}</p><span>{ghostMode ? 'UNKNOWN ENTITY' : safeMode ? 'PRIVATE PROFILE' : regionFlag(localPlayer.region) + '  ' + (localPlayer.region || 'GLOBAL')}</span></div>
        <span className="player-state-dot"/>
      </div>

      <div className="desktop-actionbar">
        <div className="control-hint"><kbd>W A S D</kbd><span>Move</span><kbd>/</kbd><span>Chat</span><kbd>1–5</kbd><span>Emote</span></div>
        <button className="soft-button" onClick={() => avatarInputRef.current?.click()} disabled={avatarBusy}><Camera size={15}/>{avatarBusy ? 'Processing' : 'Avatar'}</button>
        <button className={'soft-button ' + (safeMode ? 'active' : '')} onClick={toggleSafeMode}>{safeMode ? <ShieldOff size={15}/> : <ShieldCheck size={15}/>}Privacy</button>
        {localPlayer.isAdmin && <button className="admin-launch" onClick={() => setAdminPanel(true)}><Settings2 size={16}/> Admin tools</button>}
        <button className="leave-button" onClick={leave}><LogOut size={15}/> Leave</button>
      </div>

      <div className="mobile-controls">
        <VirtualJoystick onChange={onAnalogMove}/>
        <DirectionPad onMove={setPadDirection}/>
        <div className="mobile-action-stack">
          <button className={'mobile-action sprint ' + (sprinting ? 'active' : '')}
            onPointerDown={event => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); setSprinting(true) }}
            onPointerUp={() => setSprinting(false)} onPointerCancel={() => setSprinting(false)}
            onLostPointerCapture={() => setSprinting(false)}><Zap size={19}/><span>RUN</span></button>
          <button className="mobile-action" onClick={openChat}><MessageCircle size={19}/><span>CHAT</span></button>
          <button className="mobile-action" onClick={() => setEmotePanel(value => !value)}><Smile size={19}/><span>EMOTE</span></button>
        </div>
        <div className="mobile-utility-row">
          <button onClick={() => setMapVisible(value => !value)} aria-label="Toggle minimap"><MapIcon size={17}/></button>
          <button onClick={toggleSafeMode} aria-label="Toggle privacy">{safeMode ? <ShieldOff size={17}/> : <ShieldCheck size={17}/>}</button>
          <button onClick={toggleFullscreen} aria-label="Toggle fullscreen">{fullscreen ? <Minimize2 size={17}/> : <Maximize2 size={17}/>}</button>
          {localPlayer.isAdmin && <button onClick={() => setAdminPanel(true)} aria-label="Admin tools"><Settings2 size={17}/></button>}
        </div>
      </div>

      {adminPanel && localPlayer.isAdmin && <div className="modal-backdrop" onPointerDown={event => event.target === event.currentTarget && setAdminPanel(false)}>
        <section className="control-modal">
          <div className="modal-heading"><div className="modal-icon"><Settings2 size={19}/></div><div><p className="panel-eyebrow">PRIVILEGED CONTROLS</p><h2>Admin console</h2></div><button className="panel-close" onClick={() => setAdminPanel(false)}><X size={17}/></button></div>
          <div className="modal-section"><label className="field-label" htmlFor="self-scale">YOUR BODY SCALE</label><div className="scale-row">
            <input id="self-scale" className="text-field" type="number" min=".08" max="8" step=".05" value={selfScale} onChange={event => setSelfScale(event.target.value)}/>
            <button className="accent-button" onClick={applySelfScale}><Check size={15}/> Apply</button>
            <button className="quiet-button" onClick={() => { setSelfScale('1'); setLocalPlayer(p => ({...p, scale:1})); network.current?.updateProfile({scale:1}) }}>Reset</button>
          </div><p className="field-help">Enter a multiplier from 0.08× to 8×.</p></div>
          <button className={'ghost-toggle ' + (ghostMode ? 'enabled' : '')} onClick={toggleGhostMode}>
            <div className="ghost-toggle-icon"><Ghost size={19}/></div><div><b>Reaper disguise</b><span>{ghostMode ? 'Active · identity concealed' : 'Wear the spectral cloak and scythe'}</span></div><span className="toggle-state">{ghostMode ? 'ON' : 'OFF'}</span>
          </button>
          <div className="modal-footer"><span>Admin appearance is now cyan, not gold.</span><button onClick={() => setAdminPanel(false)}>Done</button></div>
        </section>
      </div>}

      {adminTarget && localPlayer.isAdmin && <div className="modal-backdrop" onPointerDown={event => event.target === event.currentTarget && setAdminTarget(null)}>
        <section className="control-modal target-modal">
          <div className="modal-heading"><div className="modal-icon target"><Users size={19}/></div><div><p className="panel-eyebrow">PLAYER MODERATION</p><h2>{adminTarget.name || 'Unknown player'}</h2></div><button className="panel-close" onClick={() => setAdminTarget(null)}><X size={17}/></button></div>
          <div className="admin-grid">
            {[
              ['jail','Jail'],['release','Release'],['grab','Grab'],['ungrab','Drop'],
              ['fling','Fling'],['freeze','Freeze 10s'],['summon','Summon']
            ].map(([type,label]) => <button key={type} className="admin-action-button" onClick={() =>
              adminAction(type, type === 'summon' ? localPosition.current : {})}>{label}</button>)}
          </div>
          <div className="modal-section"><label className="field-label" htmlFor="target-scale">TARGET BODY SCALE</label><div className="scale-row">
            <input id="target-scale" className="text-field" type="number" min=".08" max="8" step=".05" value={targetScale} onChange={event => setTargetScale(event.target.value)}/>
            <button className="accent-button" onClick={applyTargetScale}>Apply</button>
            <button className="quiet-button" onClick={() => adminAction('resetScale')}>Reset</button>
          </div></div>
        </section>
      </div>}
      {avatarError && <div className="toast-error">{avatarError}</div>}
    </>}

    <input ref={avatarInputRef} type="file" accept="image/*" onChange={onAvatarFile} className="hidden" aria-label="Upload avatar image"/>
  </main>
}
