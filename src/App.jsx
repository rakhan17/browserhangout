import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight, Camera, Check, CircleHelp, Compass, Ghost, Leaf, LockKeyhole, LogOut,
  Maximize2, MessageCircle, Minimize2, Send, Settings, Settings2, ShieldCheck, ShieldOff,
  Smile, Snowflake, Sparkles, Users, X
} from 'lucide-react'
import GameCanvas from './components/GameCanvas'
import { connectRoom, detectRegion, regionFlag } from './utils/network'
import { compressAvatar } from './utils/avatar'
import { getSpawnPoint } from './utils/mapData'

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

export default function App() {
  const compactTouch = typeof window !== 'undefined' &&
    (window.innerWidth < 768 || Boolean(window.matchMedia?.('(pointer: coarse)').matches))
  const [name, setName] = useState(savedName)
  const [avatar, setAvatar] = useState(savedAvatar)
  const [joined, setJoined] = useState(false)
  const [status, setStatus] = useState('idle')
  const [localPlayer, setLocalPlayer] = useState({ name: savedName, region: detectRegion(), avatar: savedAvatar, ping: null })
  const [players, setPlayers] = useState([])
  const [messages, setMessages] = useState([])
  const [chatOpen, setChatOpen] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [localChat, setLocalChat] = useState([])
  const [safeMode, setSafeMode] = useState(false)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [adminTarget, setAdminTarget] = useState(null)
  const [adminPanel, setAdminPanel] = useState(false)
  const [ghostMode, setGhostMode] = useState(false)
  const [selfScale, setSelfScale] = useState('1')
  const [targetScale, setTargetScale] = useState('1')
  const [chatPanel, setChatPanel] = useState(!compactTouch)
  const [emotePanel, setEmotePanel] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [moveVector, setMoveVector] = useState({ x: 0, y: 0 })
  const [avatarError, setAvatarError] = useState('')
  const network = useRef(null)
  const originalName = useRef(savedName)
  const originalNameInput = useRef(savedName)
  const originalAvatar = useRef(savedAvatar)
  const localPosition = useRef(getSpawnPoint())
  const chatEndRef = useRef(null)
  const chatInputRef = useRef(null)
  const avatarInputRef = useRef(null)
  const isChatOpenRef = useRef(false)

  const addChat = useCallback((message) => setMessages(old => [...old.slice(-49), message]), [])
  const sendPosition = useCallback((x, y, moving, fling) => {
    localPosition.current = { x, y }
    network.current?.sendPosition(x, y, moving, fling)
  }, [])

  const openChat = useCallback(() => {
    isChatOpenRef.current = true
    setChatOpen(true)
    setChatPanel(true)
    setEmotePanel(false)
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
    setLocalChat([])
    localPosition.current = getSpawnPoint()
    setName(originalNameInput.current)
    setSafeMode(false)
    setGhostMode(false)
    setAdminPanel(false)
    setAdminTarget(null)
    setMoveVector({ x: 0, y: 0 })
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
      text, at, isAdmin: localPlayer.isAdmin && !localPlayer.ghostMode && !safeMode,
      ghostMode: localPlayer.ghostMode, safeMode
    })
    setLocalChat(old => {
      const active = (Array.isArray(old) ? old : []).filter(item => item.expiresAt > at)
      const shifted = active.map(item => ({ ...item, shiftFrom: 41, shiftAt: at }))
      return [...shifted, { id: crypto.randomUUID(), text, at, expiresAt: at + 5000, shiftFrom: 0, shiftAt: at }].slice(-3)
    })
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

  const onAnalogMove = (value) => setMoveVector({ x: value.x, y: value.y })

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!joined) return

      // Game shortcuts must never steal keystrokes from text fields, editors,
      // selects, or any other editable control (including dynamically mounted UI).
      const target = event.target
      const typing = target instanceof Element && (
        target.isContentEditable ||
        Boolean(target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]'))
      )
      if (typing || event.defaultPrevented || event.isComposing || event.repeat) return

      if (event.key === '/' && !isChatOpenRef.current) {
        event.preventDefault()
        openChat()
        return
      }
      if (event.key === 'Escape') {
        if (isChatOpenRef.current) { event.preventDefault(); closeChat() }
        else { setAdminPanel(false); setAdminTarget(null); setEmotePanel(false) }
        return
      }
      if (event.key.toLowerCase() === 'e' && !isChatOpenRef.current && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault()
        setChatPanel(false)
        setEmotePanel(value => !value)
      }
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
      moveVector={moveVector} sprinting={false} minimapVisible={true}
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
      <div className="hud-left" aria-label="Player controls">
        <button className="hud-circle" onClick={leave} aria-label="Leave room" title="Leave"><LogOut size={18}/></button>
        <button className={'hud-circle ' + (safeMode ? 'is-active' : '')} onClick={toggleSafeMode} aria-label="Toggle privacy" title="Privacy">
          {safeMode ? <ShieldOff size={18}/> : <ShieldCheck size={18}/>}
        </button>
        <button className="hud-circle hud-avatar" onClick={() => avatarInputRef.current?.click()} aria-label="Change avatar" title="Avatar">
          {avatar ? <img src={avatar} alt=""/> : <Camera size={17}/>}
        </button>
      </div>

      <nav className="hud-right" aria-label="Game controls">
        <button className={'hud-pill-button ' + (chatPanel ? 'is-active' : '')} onClick={() => { setEmotePanel(false); setChatPanel(value => !value) }} aria-label="Toggle chat" title="Chat"><MessageCircle size={18}/></button>
        <button className={'hud-pill-button ' + (emotePanel ? 'is-active' : '')} onClick={() => { setChatPanel(false); setEmotePanel(value => !value) }} aria-label="Toggle emotes" title="Emotes"><Smile size={18}/></button>
        <button className="hud-pill-button" onClick={toggleFullscreen} aria-label="Toggle fullscreen" title="Fullscreen">
          {fullscreen ? <Minimize2 size={18}/> : <Maximize2 size={18}/>}
        </button>
      </nav>

      {emotePanel && <div className="emote-dock">{EMOTES.map(emoji =>
        <button key={emoji} onClick={() => network.current?.sendEmote(emoji)}>{emoji}</button>)}</div>}

      <aside className={'chat-window ' + (chatPanel ? 'is-open' : '')}>
        <div className="panel-heading">
          <div><p className="panel-eyebrow">ROOM CHAT</p><h2>Chat</h2></div>
          <div className="online-count"><span className="status-light online"/>{online}</div>
          <button className="panel-close" onClick={() => setChatPanel(false)} aria-label="Close chat"><X size={16}/></button>
        </div>
        <div className="chat-scroll">
          {messages.length === 0 && <div className="chat-empty"><MessageCircle size={22}/><p>No messages yet</p><span>Say something to the room.</span></div>}
          {messages.map(message => <div key={message.id} className={'chat-message ' + (message.ghostMode ? 'ghost' : message.isAdmin ? 'admin' : '')}>
            <div className="chat-meta">{message.ghostMode ? '?' : message.name}{!message.ghostMode && message.region ? ' ' + regionFlag(message.region) : ''}</div>
            <p>{message.text}</p>
          </div>)}
          <div ref={chatEndRef}/>
        </div>
        <form className="chat-composer" onSubmit={sendChat}>
          <input ref={chatInputRef} value={chatInput} onChange={event => setChatInput(event.target.value)}
            maxLength={180} placeholder="Message..." aria-label="Chat message"/>
          <button disabled={!chatInput.trim()} aria-label="Send message"><Send size={16}/></button>
        </form>
      </aside>

      <div className="player-card" aria-label="Player profile">
        <div className={'player-avatar ' + (ghostMode ? 'ghost-avatar' : '')}>
          {ghostMode ? <Ghost size={19}/> : safeMode || !avatar ? <span>?</span> : <img src={avatar} alt="Your avatar"/>}
        </div>
        <div className="player-copy"><p>{ghostMode ? '?' : localPlayer.name}</p></div>
        {localPlayer.isAdmin && <button className="profile-admin" onClick={() => setAdminPanel(true)} aria-label="Admin panel" title="Admin panel"><Settings size={17}/></button>}
      </div>

      <div className="mobile-controls">
        <VirtualJoystick onChange={onAnalogMove}/>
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
            <div className="ghost-toggle-icon"><Ghost size={19}/></div><div><b>Ghost mode</b><span>{ghostMode ? 'Active · identity concealed' : 'Become a quiet white ghost'}</span></div><span className="toggle-state">{ghostMode ? 'ON' : 'OFF'}</span>
          </button>
          <div className="modal-footer"><span>A plain white ghost with a violet movement trail.</span><button onClick={() => setAdminPanel(false)}>Done</button></div>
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
