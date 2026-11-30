import { useEffect, useRef, useState } from 'react'
import { MotionConfig, motion } from 'motion/react'
import { ArrowCounterClockwiseIcon, BooksIcon, BookOpenTextIcon, ChartBarHorizontalIcon, CubeIcon, MagnifyingGlassIcon, PencilSimpleLineIcon, ScalesIcon, SealCheckIcon } from '@phosphor-icons/react'
import { isReady, pendingImport, reconcile, status } from './engine.ts'
import { L, lang, setLang } from './i18n.ts'
import type { State } from './engine.ts'
import { seed } from './seed.ts'
import { App as Ctx, SPRING, Segmented, useNarrow } from './ui.tsx'
import type { Role, View } from './ui.tsx'
import { Buchen } from './views/Buchen.tsx'
import { Pruefen } from './views/Pruefen.tsx'
import { Freigeben } from './views/Freigeben.tsx'
import { Veroeffentlichen } from './views/Veroeffentlichen.tsx'
import { Kontrollieren } from './views/Kontrollieren.tsx'
import { Berichte, Konten } from './views/Berichte.tsx'

const KEY = 'twinledger.v1'
function load(): State {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? localStorage.getItem('gegenbuch.v1') ?? ''); if (s?.v === 1 && Array.isArray(s.blocks)) return s } catch { /* leerer oder alter Speicher */ }
  return seed()
}
type Item = [View, string, typeof CubeIcon]
const STEPS: Item[] = [['buchen', 'Buchen', PencilSimpleLineIcon], ['pruefen', 'Prüfen', MagnifyingGlassIcon], ['freigeben', 'Freigeben', SealCheckIcon], ['veroeffentlichen', 'Senden', CubeIcon], ['kontrollieren', 'Abgleich', ScalesIcon]]
const EXTRA: Item[] = [['konten', 'Konten', BooksIcon], ['berichte', 'Berichte', ChartBarHorizontalIcon]]
const VIEWS = { buchen: Buchen, pruefen: Pruefen, freigeben: Freigeben, veroeffentlichen: Veroeffentlichen, kontrollieren: Kontrollieren, konten: Konten, berichte: Berichte }
const fromHash = (): View => { const h = location.hash.slice(1); return h in VIEWS ? (h as View) : 'buchen' }

export function App() {
  const narrow = useNarrow()
  const [s, setS] = useState(load)
  const [view, setView] = useState<View>(fromHash)
  const [role, setRole] = useState<Role>('buchhaltung')
  const [help, setHelp] = useState(() => !narrow && localStorage.getItem('twinledger.hilfe') !== 'aus')
  const [edit, setEdit] = useState<string>()
  const [msg, setMsg] = useState<{ text: string; undo?: State }>()
  const [, redraw] = useState(0)
  useEffect(() => { document.documentElement.lang = lang() === 'de' ? 'de-CH' : 'en'; document.title = L('Twinledger: Buchhaltung auf der Blockchain lernen', 'Twinledger: learn bookkeeping on the blockchain') })
  const before = useRef<State>(undefined)

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* Speicher gesperrt: läuft ohne */ } }, [s])
  useEffect(() => { const f = () => setView(fromHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => { scrollTo(0, 0); if (narrow) setHelp(false) }, [view, narrow])
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(undefined), msg.undo ? 8000 : 5000); return () => clearTimeout(t) }, [msg])

  const toggle = (on: boolean) => { setHelp(on); if (!narrow) localStorage.setItem('twinledger.hilfe', on ? 'an' : 'aus') }
  // Alles lässt sich zurücknehmen, ausser was auf der Kette passiert.
  const set = (f: (s: State) => State, undoable = true) => { before.current = undoable ? s : undefined; if (!undoable) setMsg(undefined); setS(f) }
  const say = (text: string) => { setMsg({ text, undo: before.current }); before.current = undefined }
  const go = (v: View) => { location.hash = v }
  const reset = () => { set(() => seed()); setEdit(undefined); say(L('Die Beispieldaten sind wieder da.', 'The sample data is back.')) }

  const count: Partial<Record<View, number>> = {
    pruefen: pendingImport(s).length + s.txs.filter((t) => t.violations.length).length,
    freigeben: s.txs.filter((t) => ['APPROVE', 'PUBLISH'].includes(status(t))).length,
    veroeffentlichen: s.txs.filter(isReady).length,
    kontrollieren: reconcile(s).filter((r) => r.source !== 'OK' || r.sink === 'MISMATCH').length,
  }
  const V = VIEWS[view]
  const link = ([v, n, I]: Item, where: string) => (
    <a key={v} href={`#${v}`} aria-current={view === v ? 'page' : undefined}>
      {view === v && <motion.span className="pill" layoutId={`pill-${where}`} transition={SPRING} />}
      <I aria-hidden weight={view === v ? 'fill' : 'regular'} /><span>{L(n)}</span>
      {!!count[v] && <span className="count" aria-label={`${count[v]} ${L('offen', 'open')}`}>{count[v]}</span>}
    </a>
  )
  const brand = <a className="brand" href="#buchen"><svg viewBox="0 0 32 32" aria-hidden><g stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round"><path fill="currentColor" d="M4.3 6.3L13.2 9.8V26.7L4.3 23.2Z" /><path d="M27.7 6.3L18.8 9.8V26.7L27.7 23.2Z" /></g></svg>Twinledger</a>
  const roles = <Segmented label={L('Deine Rolle', 'Your role')} value={role} set={setRole} options={[['buchhaltung', L('Buchhaltung')], ['leitung', L('Leitung')]]} />
  const langs = <Segmented label={L('Sprache', 'Language')} value={lang()} set={(l) => { setLang(l); redraw((x) => x + 1) }} options={[['de', 'DE'], ['en', 'EN']]} />
  const helpBtn = <button className="tool" aria-pressed={help} aria-label={help ? L('Erklärungen schliessen', 'Close explanations') : L('Erklärungen öffnen', 'Open explanations')} onClick={() => toggle(!help)}><BookOpenTextIcon aria-hidden /><span>{L('Erklärungen', 'Explanations')}</span></button>
  const resetBtn = <button className="tool" aria-label={L('Beispieldaten laden', 'Load sample data')} onClick={reset}><ArrowCounterClockwiseIcon aria-hidden /><span>{L('Beispieldaten', 'Sample data')}</span></button>

  return (
    <MotionConfig reducedMotion="user">
      <Ctx.Provider value={{ s, set, role, setRole, say, help, setHelp: toggle, go, edit, setEdit }}>
        <a className="skip" href="#inhalt" onClick={(e) => { e.preventDefault(); document.getElementById('inhalt')?.focus() }}>{L('Zum Inhalt', 'Skip to content')}</a>
        <div className={help && !narrow ? 'shell with' : 'shell'}>
          <motion.header layoutRoot className="side">
            {brand}
            <nav aria-label={L('Ablauf', 'Steps')}><div className="flow">{STEPS.map((x) => link(x, 'side'))}</div><div className="extra">{EXTRA.map((x) => link(x, 'side'))}</div></nav>
            <div className="foot">{langs}{roles}{helpBtn}{resetBtn}</div>
          </motion.header>
          <motion.header layoutRoot className="top">{brand}<nav aria-label={L('Bücher', 'Books')}>{EXTRA.map((x) => link(x, 'top'))}</nav>{helpBtn}{resetBtn}</motion.header>
          <div className="stage">
            <div className="rolebar">{roles}{langs}</div>
            <V key={view} />
            <footer>{L('Lernprogramm nach dem Vorbild von Reeve. Deine Daten bleiben in diesem Browser. Die Blockchain ist nachgebaut und kein Teil von Cardano.', 'A learning tool modelled on Reeve. Your data stays in this browser. The blockchain is simulated and not part of Cardano.')}</footer>
          </div>
          <motion.nav layoutRoot className="tabbar" aria-label={L('Ablauf', 'Steps')}>{STEPS.map((x) => link(x, 'tab'))}</motion.nav>
        </div>
        <div className={msg ? 'toast on' : 'toast'}>
          <span role="status">{msg?.text}</span>
          {msg?.undo && <button onClick={() => { setS(msg.undo!); setMsg(undefined) }}>{L('Rückgängig', 'Undo')}</button>}
        </div>
      </Ctx.Provider>
    </MotionConfig>
  )
}
