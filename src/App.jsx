import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Leaf, MessageCircle, Send, Users, Wifi, X } from 'lucide-react'
import GameCanvas from './components/GameCanvas'
import { connectRoom, detectRegion, ROOM_ID } from './utils/network'

const savedName = localStorage.getItem('browserhangout-name') || ''
const initialPlayer = { name: savedName, region: detectRegion() }
export default function App() {
  const [name, setName] = useState(savedName)
  const [joined, setJoined] = useState(false)
  const [status, setStatus] = useState('idle')
  const [localPlayer, setLocalPlayer] = useState(initialPlayer)
  const [players, setPlayers] = useState([])
  const [messages, setMessages] = useState([])
  const [chatOpen, setChatOpen] = useState(true)
  const [chatInput, setChatInput] = useState('')
  const network = useRef(null)
  const chatEnd = useRef(null)
  const inputRef = useRef(null)
  const sendPosition = useCallback((x,y) => network.current?.sendPosition(x,y), [])
  const addChat = useCallback((message) => setMessages(old => [...old.slice(-49), message]), [])
  const connect = () => {
    const clean = name.trim().slice(0,16)
    if (!clean || network.current) return
    localStorage.setItem('browserhangout-name', clean)
    setLocalPlayer({ name: clean, region: detectRegion() })
    setJoined(true); setStatus('connecting')
    network.current = connectRoom({
      name: clean,
      onPlayers: ({ players: list, local }) => { setPlayers(list); setLocalPlayer(p => ({ ...p, ...local })) },
      onChat: addChat,
      onStatus: setStatus,
      onLocalId: (id) => setLocalPlayer(p => ({ ...p, id }))
    })
  }
  const leave = () => { network.current?.close(); network.current = null; setJoined(false); setStatus('idle'); setPlayers([]); setMessages([]) }
  const sendChat = (e) => {
    e?.preventDefault()
    const text = chatInput.trim()
    if (!text || !network.current) return
    network.current.sendMessage(text); setChatInput('')
  }
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])
  useEffect(() => {
    const key = (e) => {
      if (e.key === '/' && joined && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); inputRef.current?.focus() }
      if (e.key === 'Escape' && document.activeElement === inputRef.current) { setChatInput(''); inputRef.current.blur() }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [joined])
  useEffect(() => () => network.current?.close(), [])
  const online = players.length + (joined ? 1 : 0)
  const statusLabel = status === 'connected' ? 'Connected' : status === 'connecting' ? 'Finding people…' : status === 'relay-error' ? 'Relay unavailable' : status === 'full' ? 'Room is full' : 'Offline'

  return <main className="relative h-full w-full overflow-hidden bg-[#17251a]">
    <GameCanvas joined={joined} player={localPlayer} players={players} onMove={sendPosition} />
    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0c160e]/20 via-transparent to-[#0c160e]/20" />
    {!joined ? <section className="absolute inset-0 flex items-center justify-center p-5">
      <div className="panel-glass w-full max-w-[430px] rounded-[28px] p-7 sm:p-9">
        <div className="mb-7 flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#d7e8c5] text-[#263d2b]"><Leaf size={21}/></div><div><p className="font-display text-[19px] font-extrabold tracking-tight">BrowserHangout</p><p className="text-[11px] tracking-[.18em] text-[#a9b7a7]">A LITTLE PLACE TO BE</p></div></div>
        <div className="mb-7 flex items-center gap-4 rounded-2xl border border-white/10 bg-black/10 p-4">
          <div className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full border-[3px] border-[#555e60] bg-[#92999c] text-2xl font-extrabold text-white shadow-lg">?</div>
          <div><p className="text-sm font-semibold">Your little avatar</p><p className="mt-1 text-xs leading-relaxed text-[#aab7a8]">A quiet garden, new faces, and conversations that happen along the way.</p></div>
        </div>
        <label className="mb-2 block text-xs font-bold uppercase tracking-[.13em] text-[#c2cdbf]" htmlFor="player-name">Nama pemain</label>
        <input id="player-name" autoFocus maxLength={16} value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>e.key==='Enter'&&connect()} placeholder="What should we call you?" className="h-12 w-full rounded-xl border border-white/10 bg-[#0c160f]/70 px-4 text-sm text-white outline-none transition placeholder:text-[#718071] focus:border-[#b4d59c]/70 focus:ring-2 focus:ring-[#b4d59c]/10"/>
        <div className="mt-2 flex justify-between text-[11px] text-[#899a89]"><span>Your name is saved on this device.</span><span>{name.length}/16</span></div>
        <button onClick={connect} disabled={!name.trim()} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#d9e9c7] text-sm font-extrabold text-[#233b29] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40">Masuk Map <ArrowUpRight size={17}/></button>
        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-[#8fa08e]"><span className="h-1.5 w-1.5 rounded-full bg-[#9cce85]"/> No account · No downloads · Just hang out</div>
      </div>
    </section> : <>
      <header className="pointer-events-none absolute left-4 top-4 flex items-center gap-3 sm:left-6 sm:top-6">
        <div className="panel-glass flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5"><div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#d7e8c5] text-[#263d2b]"><Leaf size={17}/></div><div><p className="font-display text-sm font-extrabold leading-tight">BrowserHangout</p><p className="text-[10px] text-[#a5b5a4]">GLOBAL GARDEN</p></div></div>
        <div className="panel-glass flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#dce8d9]"><span className={`h-2 w-2 rounded-full ${status==='connected'?'bg-emerald-400':status==='connecting'?'animate-pulse bg-amber-300':'bg-rose-400'}`}/>{statusLabel}</div>
      </header>
      <aside className="panel-glass absolute right-4 top-4 flex w-[min(350px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl sm:right-6 sm:top-6">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><div className="flex items-center gap-2"><MessageCircle size={15} className="text-[#d5e8c2]"/><span className="text-xs font-bold">Global chat</span></div><div className="flex items-center gap-2 text-[11px] text-[#b8c7b5]"><Users size={13}/><span>{online} Online</span><button onClick={()=>setChatOpen(v=>!v)} className="ml-1 rounded p-1 text-white/60 hover:bg-white/10">{chatOpen?<X size={13}/>:<MessageCircle size={13}/>}</button></div></div>
        {chatOpen && <><div className="chat-scroll flex max-h-[min(38vh,330px)] min-h-[100px] flex-col gap-2 overflow-y-auto px-4 py-3">
          {messages.length===0 && <div className="m-auto py-5 text-center"><p className="text-xs text-[#b4c3b1]">The garden is peaceful… for now.</p><p className="mt-1 text-[10px] text-[#819180]">Say hello to everyone.</p></div>}
          {messages.map(m=><div key={m.id} className="text-[12px] leading-relaxed"><span className="mr-1 text-[10px] font-bold text-[#b9d7a5]">[{m.region}]</span><span className="font-bold text-[#edf2e9]">{m.name}:</span><span className="ml-1 break-words text-[#d2d9ce]">{m.text}</span></div>)}
          <div ref={chatEnd}/>
        </div><form onSubmit={sendChat} className="flex items-center gap-2 border-t border-white/10 p-2.5"><input ref={inputRef} value={chatInput} onChange={e=>setChatInput(e.target.value)} maxLength={180} placeholder="Message everyone…  ( / )" className="h-9 min-w-0 flex-1 rounded-lg bg-black/20 px-3 text-xs text-white outline-none placeholder:text-[#819080] focus:ring-1 focus:ring-[#b9d7a5]/40"/><button aria-label="Send message" disabled={!chatInput.trim()} className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#d9e9c7] text-[#263d2b] disabled:opacity-40"><Send size={15}/></button></form></>}
      </aside>
      <div className="panel-glass absolute bottom-4 left-4 flex items-center gap-3 rounded-xl px-3.5 py-2.5 sm:bottom-6 sm:left-6"><div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#555e60] bg-[#92999c] text-sm font-extrabold">?</div><div><p className="text-xs font-bold">{localPlayer.name}</p><p className="text-[10px] text-[#a8b8a6]">{localPlayer.region} · {localPlayer.ping || 0}ms</p></div></div>
      <div className="absolute bottom-4 right-4 flex items-center gap-3 sm:bottom-6 sm:right-6"><div className="panel-glass hidden items-center gap-2 rounded-xl px-3 py-2.5 text-[11px] text-[#c0cdbd] sm:flex"><kbd className="rounded bg-white/10 px-1.5 py-1 font-bold">WASD</kbd> Move <span className="mx-1 text-white/20">·</span><kbd className="rounded bg-white/10 px-1.5 py-1 font-bold">/</kbd> Chat</div><button onClick={leave} className="panel-glass rounded-xl px-4 py-2.5 text-xs font-bold text-[#e3e9df] transition hover:bg-rose-950/70">Leave</button></div>
      <div className="pointer-events-none absolute bottom-[76px] left-1/2 -translate-x-1/2 rounded-full bg-[#18271c]/55 px-3 py-1.5 text-[10px] text-white/70 backdrop-blur sm:hidden">WASD / arrows to move · / to chat</div>
    </>}
  </main>
}