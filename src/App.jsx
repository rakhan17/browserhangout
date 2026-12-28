import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Camera, Leaf, MessageCircle, Send, ShieldCheck, ShieldOff, Users, X, Maximize2, Minimize2, Map as MapIcon, Smile, Settings, Ghost } from 'lucide-react'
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
    const limit = rect.width * .34, length = Math.hypot(dx, dy), scale = length > limit ? limit / length : 1
    const x = dx * scale, y = dy * scale
    setOffset({ x, y }); onChange({ x: x / limit, y: y / limit })
  }
  const stop = () => { active.current = false; setOffset({ x: 0, y: 0 }); onChange({ x: 0, y: 0 }) }
  return <div className="joystick" onPointerDown={e => { active.current = true; e.currentTarget.setPointerCapture(e.pointerId); move(e) }} onPointerMove={e => active.current && move(e)} onPointerUp={stop} onPointerCancel={stop}><div className="joystick-knob" style={{ transform: `translate(${offset.x}px,${offset.y}px)` }}/></div>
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
  const originalAvatar = useRef(savedAvatar)
  const localPosition = useRef({ x: 1300, y: 1320 })
  const chatEndRef = useRef(null)
  const chatInputRef = useRef(null)
  const avatarInputRef = useRef(null)
  const isChatOpenRef = useRef(false)

  const addChat = useCallback((message) => {
    setMessages(old => [...old.slice(-49), message])
  }, [])
  const sendPosition = useCallback((x, y, moving, fling) => { localPosition.current = { x, y }; network.current?.sendPosition(x, y, moving, fling) }, [])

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
    const isAdmin = rawName.includes('[17102009]')
    const clean = rawName.replaceAll('[17102009]', '').replace(/\s+/g, ' ').trim().slice(0, 16)
    if (!clean || network.current) return
    document.activeElement?.blur()
    setName(clean)
    originalName.current = clean; originalAvatar.current = avatar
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
        setLocalPlayer(previous => ({ ...previous, ...local }))
      },
      onChat: addChat,
      onStatus: setStatus,
      onLocalId: (id) => setLocalPlayer(previous => ({ ...previous, id })),
      onAdminCommand: () => {}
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
    setSafeMode(false)
    setGhostMode(false)
    setAdminPanel(false)
    setAdminTarget(null)
  }

  const sendChat = (event) => {
    event?.preventDefault()
    const text = chatInput.trim().slice(0, 180)
    if (!text || !network.current) return
    const at = Date.now()
    // Trystero broadcasts only to remote peers; reflect the sender locally first.
    addChat({ id: crypto.randomUUID(), peerId: localPlayer.id, name: localPlayer.ghostMode ? '?' : localPlayer.name, region: localPlayer.ghostMode || safeMode ? '' : localPlayer.region, text, at, isAdmin: localPlayer.isAdmin && !localPlayer.ghostMode, ghostMode: localPlayer.ghostMode, safeMode })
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
    if (!Number.isFinite(scale) || scale <= 0 || scale > 8) return
    setLocalPlayer(previous => ({ ...previous, scale }))
    network.current?.updateProfile({ scale })
  }
  const applyTargetScale = () => {
    const scale = Number(targetScale)
    if (!adminTarget || !Number.isFinite(scale) || scale <= 0 || scale > 8) return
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
      if (event.key === 'Escape' && isChatOpenRef.current) {
        event.preventDefault()
        closeChat()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [joined, openChat, closeChat])

  useEffect(() => () => network.current?.close(), [])
  useEffect(() => { const update = () => setFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement)); document.addEventListener('fullscreenchange', update); document.addEventListener('webkitfullscreenchange', update); return () => { document.removeEventListener('fullscreenchange', update); document.removeEventListener('webkitfullscreenchange', update) } }, [])

  const online = players.length + (joined ? 1 : 0)
  const statusLabel = status === 'connected' ? 'Connected' : status === 'connecting' ? 'Finding people…' : status === 'relay-error' ? 'Relay unavailable' : status === 'full' ? 'Room is full' : status === 'solo' ? 'Solo' : 'Offline'

  return <main className="relative h-[100dvh] w-full overflow-hidden bg-[#17251a]">
    <GameCanvas
      joined={joined}
      player={localPlayer}
      players={players}
      localChat={localChat}
      safeMode={safeMode}
      isChatOpenRef={isChatOpenRef}
      onMove={sendPosition}
      onSelectPlayer={setAdminTarget}
      onEmote={(emoji) => network.current?.sendEmote(emoji)}
      moveVector={moveVector}
      sprinting={sprinting}
      minimapVisible={mapVisible}
    />
    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#102018]/10 via-transparent to-[#102018]/10" />

    {!joined ? <section className="absolute inset-0 flex items-center justify-center overflow-y-auto p-5">
      <div className="panel-glass my-auto w-full max-w-[440px] rounded-[28px] p-7 sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#d7e8c5] text-[#263d2b]"><Leaf size={21}/></div>
          <div><p className="font-display text-[19px] font-extrabold tracking-tight">BrowserHangout</p><p className="text-[11px] tracking-[.18em] text-[#a9b7a7]">GARDEN HIDEAWAY</p></div>
        </div>
        <div className="mb-6 flex items-center gap-4 rounded-2xl border border-white/10 bg-black/10 p-4">
          <div className="avatar-preview">
            {avatar ? <img src={avatar} alt="Avatar preview"/> : <span>?</span>}
          </div>
          <div className="min-w-0 flex-1"><p className="text-sm font-semibold">Your little avatar</p><p className="mt-1 text-xs leading-relaxed text-[#aab7a8]">Pick a photo or keep the classic question-mark look.</p>
            <button type="button" onClick={() => avatarInputRef.current?.click()} className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#d5e8c2] hover:text-white"><Camera size={13}/> Upload Foto Avatar</button>
          </div>
        </div>
        <label className="mb-2 block text-xs font-bold uppercase tracking-[.13em] text-[#c2cdbf]" htmlFor="player-name">Nama pemain</label>
        <input id="player-name" maxLength={32} value={name} onChange={event => setName(event.target.value)} onKeyDown={event => event.key === 'Enter' && connect()} placeholder="What should we call you?" className="h-12 w-full rounded-xl border border-white/10 bg-[#0c160f]/70 px-4 text-sm text-white outline-none transition placeholder:text-[#718071] focus:border-[#b4d59c]/70 focus:ring-2 focus:ring-[#b4d59c]/10"/>
        <div className="mt-2 flex justify-between text-[11px] text-[#899a89]"><span>Saved on this device only.</span><span>{name.length}/32</span></div>
        {avatarError && <p className="mt-3 text-xs text-rose-300">{avatarError}</p>}
        <button onClick={connect} disabled={!name.trim()} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#d9e9c7] text-sm font-extrabold text-[#233b29] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40">Masuk Taman <ArrowUpRight size={17}/></button>
        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-[#8fa08e]"><span className="h-1.5 w-1.5 rounded-full bg-[#9cce85]"/> No account · No database · Just hang out</div>
      </div>
    </section> : <>
      <header className="pointer-events-none absolute left-4 top-4 flex items-center gap-3 sm:left-6 sm:top-6">
        <div className="panel-glass flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#d7e8c5] text-[#263d2b]"><Leaf size={17}/></div>
          <div><p className="font-display text-sm font-extrabold leading-tight">BrowserHangout</p><p className="text-[10px] text-[#a5b5a4]">GARDEN HIDEAWAY</p></div>
        </div>
        <div className="panel-glass flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#dce8d9]"><span className={`h-2 w-2 rounded-full ${status === 'connected' ? 'bg-emerald-400' : status === 'connecting' ? 'animate-pulse bg-amber-300' : 'bg-rose-400'}`}/>{statusLabel}</div>
      </header>
      <div className="absolute right-3 top-3 z-30 flex gap-1.5 sm:right-6 sm:top-6">
        <button onClick={() => setChatPanel(v => !v)} className="icon-button" aria-label="Toggle chat"><MessageCircle size={16}/></button>
        <button onClick={() => setMapVisible(v => !v)} className="icon-button" aria-label="Toggle map"><MapIcon size={16}/></button>
        <button onClick={() => setEmotePanel(v => !v)} className="icon-button" aria-label="Toggle emotes"><Smile size={16}/></button>
        <button onClick={toggleFullscreen} className="icon-button" aria-label="Fullscreen">{fullscreen ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}</button>
      </div>
      {emotePanel && <div className="panel-glass absolute right-3 top-14 z-30 flex gap-1 rounded-xl p-2 sm:right-6">{EMOTES.map(emoji => <button key={emoji} onClick={() => network.current?.sendEmote(emoji)} className="rounded-lg p-2 text-xl hover:bg-white/10">{emoji}</button>)}</div>}

      <aside className={`panel-glass absolute right-3 top-14 z-20 w-[min(350px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl sm:right-6 sm:top-6 ${chatPanel ? 'flex' : 'hidden md:flex'}`}>
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2"><MessageCircle size={15} className="text-[#d5e8c2]"/><span className="text-xs font-bold">Global chat</span></div>
          <div className="flex items-center gap-2 text-[11px] text-[#b8c7b5]"><Users size={13}/><span>{online} Online</span>
            <button onClick={() => chatOpen ? closeChat() : openChat()} className="ml-1 rounded p-1 text-white/60 hover:bg-white/10" aria-label={chatOpen ? 'Close chat input' : 'Open chat input'}>{chatOpen ? <X size={13}/> : <MessageCircle size={13}/>}</button>
          </div>
        </div>
        <div className="chat-scroll flex max-h-[min(34vh,300px)] min-h-[92px] flex-col gap-2 overflow-y-auto px-4 py-3">
          {messages.length === 0 && <div className="m-auto py-5 text-center"><p className="text-xs text-[#b4c3b1]">The garden is peaceful… for now.</p><p className="mt-1 text-[10px] text-[#819180]">Say hello to everyone.</p></div>}
          {messages.map(message => <div key={message.id} className={`text-[12px] leading-relaxed ${message.ghostMode ? 'text-violet-300' : message.isAdmin ? 'text-amber-200' : 'text-[#d2d9ce]'}`}>{message.ghostMode ? <span className="mr-1 font-black text-violet-300">?</span> : message.isAdmin ? <span className="mr-1 text-amber-200">♛</span> : null}<span className="font-bold">{message.name}</span><span className="ml-1 break-words">{message.text}</span></div>)}
          <div ref={chatEndRef}/>
        </div>
        {chatOpen && <form onSubmit={sendChat} className="flex items-center gap-2 border-t border-white/10 p-2.5">
          <input ref={chatInputRef} value={chatInput} onChange={event => setChatInput(event.target.value)} maxLength={180} placeholder="Message everyone…" className="h-9 min-w-0 flex-1 rounded-lg bg-black/20 px-3 text-xs text-white outline-none placeholder:text-[#819080] focus:ring-1 focus:ring-[#b9d7a5]/40"/>
          <button aria-label="Send message" disabled={!chatInput.trim()} className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#d9e9c7] text-[#263d2b] disabled:opacity-40"><Send size={15}/></button>
        </form>}
      </aside>

      {online <= 1 && <div className="panel-glass absolute right-4 top-[min(44vh,380px)] rounded-xl px-3 py-2 text-[10px] text-[#bdcbb8] sm:right-6">Buka di tab lain / ajak teman untuk lihat pemain online</div>}

      <div className="panel-glass absolute bottom-4 left-4 flex items-center gap-3 rounded-xl px-3 py-2.5 sm:bottom-6 sm:left-6">
        <div className="avatar-small">{safeMode || ghostMode || !avatar ? <span>?</span> : <img src={avatar} alt="Your avatar"/>}</div>
        <div><p className="text-xs font-bold">{ghostMode ? '?' : localPlayer.name}</p><p className="text-[10px] text-[#a8b8a6]">{ghostMode ? '' : safeMode ? 'PRIVATE PROFILE' : regionFlag(localPlayer.region)}</p></div>
      </div>

      <div className="absolute bottom-40 right-3 flex max-w-[62vw] flex-wrap items-center justify-end gap-1.5 sm:bottom-6 sm:right-6 sm:max-w-none sm:gap-2">
        <div className="panel-glass hidden items-center gap-2 rounded-xl px-3 py-2.5 text-[11px] text-[#c0cdbd] sm:flex"><kbd className="rounded bg-white/10 px-1.5 py-1 font-bold">WASD</kbd> Gerak <span className="mx-1 text-white/20">·</span><kbd className="rounded bg-white/10 px-1.5 py-1 font-bold">/</kbd> Chat</div>
        <button onClick={() => avatarInputRef.current?.click()} disabled={avatarBusy} className="panel-glass inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-[11px] font-semibold text-[#e3e9df] hover:bg-white/10 disabled:opacity-50"><Camera size={14}/>{avatarBusy ? 'Memproses…' : 'Ganti Avatar'}</button>
        <button onClick={() => setAdminPanel(true)} className="panel-glass rounded-xl px-3 py-2.5 text-[11px] font-semibold text-amber-200"><Settings size={14}/> Admin</button>
        {localPlayer.isAdmin && <button onClick={() => setAdminPanel(true)} className="panel-glass rounded-xl px-3 py-2.5 text-[11px] font-semibold text-amber-200"><Settings size={14}/>Admin</button>}
        <button onClick={toggleSafeMode} aria-pressed={safeMode} className={`panel-glass inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-[11px] font-semibold ${safeMode ? 'text-[#d8e9c8]' : 'text-[#e3e9df]'} hover:bg-white/10`}>{safeMode ? <ShieldOff size={14}/> : <ShieldCheck size={14}/>}<span className="hidden sm:inline">Mode Aman</span> {safeMode ? 'On' : 'Off'}</button>
        <button onClick={leave} className="panel-glass rounded-xl px-3.5 py-2.5 text-[11px] font-bold text-[#e3e9df] transition hover:bg-rose-950/70">Leave</button>
      </div>
      <div className="mobile-controls md:hidden">
        <VirtualJoystick onChange={setMoveVector}/>
        <div className="mobile-actions">
          <button className={`action-round ${sprinting ? 'active' : ''}`} onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setSprinting(true) }} onPointerUp={() => setSprinting(false)} onPointerCancel={() => setSprinting(false)}>RUN</button>
          <button className="action-round" onClick={openChat}><MessageCircle size={19}/></button>
        </div>
      </div>
      {localPlayer.isAdmin && adminPanel && <div className="panel-glass absolute left-1/2 top-1/2 z-40 w-[min(330px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[#b99a62]/35 p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between"><div><p className="text-sm font-bold text-[#e8d19a]">♛ Admin Console</p><p className="text-[10px] text-white/45">Personal controls</p></div><button onClick={() => setAdminPanel(false)} className="rounded-lg p-1.5 hover:bg-white/10"><X size={15}/></button></div>
        <p className="mb-2 text-xs font-bold">Ukuran tubuh sendiri</p>
        <div className="mb-3 flex gap-2"><input type="number" min="0.08" max="8" step="0.05" value={selfScale} onChange={e => setSelfScale(e.target.value)} className="h-9 min-w-0 flex-1 rounded-lg bg-black/30 px-3 text-xs outline-none"/><button onClick={applySelfScale} className="rounded-lg bg-[#d8c18f] px-3 text-xs font-bold text-[#292216]">Set</button><button onClick={() => { setSelfScale('1'); setLocalPlayer(p => ({...p,scale:1})); network.current?.updateProfile({scale:1}) }} className="rounded-lg border border-white/15 px-3 text-xs">Reset</button></div>
        <button onClick={toggleGhostMode} className={`flex w-full items-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold ${ghostMode ? 'border-violet-400/50 bg-violet-500/15 text-violet-200' : 'border-white/10 bg-white/5'}`}><Ghost size={16}/> Ghost Mode {ghostMode ? 'ON' : 'OFF'}</button>
      </div>}
      {adminTarget && localPlayer.isAdmin && <div className="panel-glass absolute left-1/2 top-1/2 z-30 w-[min(260px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[#b99a62]/40 p-3 shadow-2xl">
        <div className="mb-2 flex items-center justify-between"><p className="text-xs font-extrabold text-[#e8d19a]">♛ Admin · {adminTarget.name}</p><button onClick={() => setAdminTarget(null)} className="rounded p-1 text-white/60 hover:bg-white/10"><X size={14}/></button></div>
        <div className="grid grid-cols-2 gap-2">
          {[
            ['jail','Kurung'],['release','Bebaskan'],['grab','Seret'],['ungrab','Lepas'],['fling','Troll'],['freeze','Bekukan 10s'],['summon','Teleport ke saya']
          ].map(([type,label]) => <button key={type} onClick={() => { network.current?.sendAdminCommand(adminTarget.id, type, type === 'summon' ? localPosition.current : {}); setAdminTarget(null) }} className="rounded-lg border border-white/10 bg-white/5 px-2 py-2 text-[11px] font-semibold text-white hover:border-[#b99a62]/50 hover:bg-[#b99a62]/10">{label}</button>)}
        </div>
        <div className="mt-3 rounded-xl border border-white/10 bg-black/15 p-3"><p className="mb-2 text-xs font-bold">Ukuran target (×)</p><div className="flex gap-2"><input type="number" min="0.08" max="8" step="0.05" value={targetScale} onChange={e => setTargetScale(e.target.value)} className="h-9 min-w-0 flex-1 rounded-lg bg-black/30 px-3 text-xs outline-none"/><button onClick={applyTargetScale} className="rounded-lg bg-[#d8c18f] px-3 text-xs font-bold text-[#292216]">Set</button><button onClick={() => adminAction('resetScale')} className="rounded-lg border border-white/15 px-3 text-xs">Reset</button></div></div>
      </div>}
      {avatarError && <div className="panel-glass absolute bottom-[68px] right-4 max-w-[300px] rounded-xl px-3 py-2 text-xs text-rose-200 sm:right-6">{avatarError}</div>}
    </>}

    <input ref={avatarInputRef} type="file" accept="image/*" onChange={onAvatarFile} className="hidden" aria-label="Upload avatar image"/>
  </main>
}
