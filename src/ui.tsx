import { createContext, useContext, useEffect, useId, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useDragControls, useIsPresent, useMotionValue, useTransform } from 'motion/react'
import { L } from './i18n.ts'
import type { ReactNode } from 'react'
import { ArrowSquareOutIcon, CheckIcon, ClockIcon, PencilSimpleLineIcon, WarningIcon, XIcon } from '@phosphor-icons/react'
import { account, money } from './engine.ts'
import type { Code, Entry, Source, State, Status } from './engine.ts'

export type Role = 'buchhaltung' | 'leitung'
export type Ctx = { s: State; set: (f: (s: State) => State, undoable?: boolean) => void; setHelp: (b: boolean) => void; role: Role; setRole: (r: Role) => void; say: (m: string) => void; help: boolean; go: (v: View) => void; edit?: string; setEdit: (n?: string) => void }
export type View = 'buchen' | 'pruefen' | 'freigeben' | 'veroeffentlichen' | 'kontrollieren' | 'konten' | 'berichte'
export const App = createContext<Ctx>(null!)
export const useApp = () => useContext(App)

const STATUS: Record<Status, [string, string]> = {
  INVALID: ['Fehler im Beleg', 'bad'], PENDING: ['Zuordnung fehlt', 'warn'], APPROVE: ['Bereit zur Prüfung', 'open'],
  PUBLISH: ['Fachlich freigegeben', 'open'], PUBLISHED: ['Voll freigegeben', 'good'],
}
export function StatusMark({ s }: { s: Status }) {
  const [t, c] = STATUS[s]
  return <Mark tone={c}>{L(t)}</Mark>
}
export function Mark({ tone, children }: { tone: string; children: ReactNode }) {
  const I = tone === 'good' ? CheckIcon : tone === 'open' ? ClockIcon : WarningIcon
  return <span className={`mark ${tone}`}><I weight="bold" aria-hidden />{children}</span>
}
export const CODE_TEXT: Record<Code, string> = {
  DOCUMENT_MUST_BE_PRESENT: 'Die Belegnummer fehlt.', AMOUNT_FCY_IS_ZERO: 'Der Betrag in der Belegwährung ist null.',
  AMOUNT_LCY_IS_ZERO: 'Der Betrag in Franken ist null.', ACCOUNT_CODE_DEBIT_IS_EMPTY: 'Das Sollkonto fehlt.',
  ACCOUNT_CODE_CREDIT_IS_EMPTY: 'Das Habenkonto fehlt.', CHART_OF_ACCOUNT_NOT_FOUND: 'Dieses Konto steht nicht im Kontenplan.',
  EVENT_DATA_NOT_FOUND: 'Für dieses Kontenpaar gibt es noch keinen Ereigniscode.', COST_CENTER_DATA_NOT_FOUND: 'Diese Kostenstelle ist unbekannt.',
  CURRENCY_DATA_NOT_FOUND: 'Diese Währung ist unbekannt.', ALL_TX_ITEMS_ERASED: 'Nach der Bereinigung bleibt keine Zeile übrig.',
  ENTRY_DATE_MUST_BE_PRESENT: 'Das Datum fehlt.', FX_RATE_MUST_BE_GREATER_THAN_ZERO: 'Der Wechselkurs muss grösser als null sein.',
}
export const SOURCE_TEXT: Record<Source, string> = { ERP: 'Fehler im Buchhaltungsprogramm', LOB: 'Fehlt in den Stammdaten von Reeve' }

const REPO = 'https://github.com/cardano-foundation/cf-reeve-platform/blob/main/'
export const SPRING = { type: 'spring', bounce: 0, duration: 0.4 } as const
/** Apples Formel: wohin würde der Schwung das Objekt noch tragen? */
export const project = (v: number, rate = 0.99) => ((v / 1000) * rate) / (1 - rate)

const mq = matchMedia('(max-width: 1399px)')
export function useNarrow() {
  return useSyncExternalStore((f) => { mq.addEventListener('change', f); return () => mq.removeEventListener('change', f) }, () => mq.matches)
}

export function Segmented<T extends string>({ label, value, set, options }: { label: string; value: T; set: (v: T) => void; options: [T, string][] }) {
  const id = useId()
  return (
    <div className="seg" role="group" aria-label={label}>{options.map(([v, n]) => (
      <button key={v} type="button" aria-pressed={v === value} onClick={() => set(v)}>{v === value && <motion.span className="thumb" layoutId={id} transition={SPRING} />}<span>{n}</span></button>
    ))}</div>
  )
}

/** Erklärungen: rechts als Tafel, auf schmalen Bildschirmen als Blatt von unten. Am Griff wegziehbar. */
export function Aside(p: { title: string; children: ReactNode; src: [string, string][] }) {
  const { help } = useApp()
  return createPortal(<AnimatePresence initial={false}>{help && <Panel key="panel" {...p} />}</AnimatePresence>, document.body)
}
function Panel({ title, children, src }: { title: string; children: ReactNode; src: [string, string][] }) {
  const { setHelp } = useApp()
  const narrow = useNarrow(), drag = useDragControls(), box = useRef<HTMLElement>(null), present = useIsPresent()
  const x = useMotionValue(0), y = useMotionValue(0)
  const dim = useTransform(y, [0, 480], [1, 0])
  const close = () => setHelp(false)
  useEffect(() => {
    if (!narrow || !present) return
    const root = document.getElementById('root')!, from = document.activeElement as HTMLElement | null
    root.inert = true
    box.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    addEventListener('keydown', key)
    return () => { root.inert = false; removeEventListener('keydown', key); from?.focus?.({ preventScroll: true }) }
  }, [narrow, present])
  const hidden = narrow ? { y: '110%', opacity: 1 } : { x: 340, opacity: 0.6 }
  return (
    <>
      {narrow && <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}><motion.i style={{ opacity: dim }} /></motion.div>}
      <motion.aside ref={box} key={String(narrow)} className={narrow ? 'panel sheet' : 'panel'} tabIndex={-1} aria-label={title} {...(narrow ? { role: 'dialog', 'aria-modal': true } : {})}
        style={narrow ? { y } : { x }} initial={hidden} animate={{ x: 0, y: 0, opacity: 1 }} exit={hidden} transition={SPRING}
        drag={narrow ? 'y' : 'x'} dragListener={false} dragControls={drag} dragMomentum={false} dragConstraints={{ top: 0, left: 0, right: 0, bottom: 0 }}
        dragElastic={narrow ? { top: 0.08, bottom: 1 } : { left: 0.08, right: 1 }} dragTransition={{ bounceStiffness: 400, bounceDamping: 40 }}
        onDragEnd={(_, i) => { const end = narrow ? i.offset.y + project(i.velocity.y) : i.offset.x + project(i.velocity.x); if (end > (narrow ? 200 : 150)) close() }}>
        <div className="grip" onPointerDown={(e) => { if (!(e.target as Element).closest('button')) drag.start(e) }}>
          <h2>{title}</h2><button className="icon" aria-label={L('Erklärungen schliessen', 'Close explanations')} onClick={close}><XIcon aria-hidden /></button>
        </div>
        <div className="ptext">{children}
          <p className="srch">{L('Im Reeve-Code nachlesen', 'Read it in the Reeve code')}</p>
          <ul className="src">{src.map(([n, p]) => <li key={p}><a href={REPO + p} target="_blank" rel="noreferrer"><span>{n}</span><ArrowSquareOutIcon aria-hidden /></a></li>)}</ul>
        </div>
      </motion.aside>
    </>
  )
}
export function Page({ title, lead, action, children, aside }: { title: string; lead: string; action?: ReactNode; children: ReactNode; aside: ReactNode }) {
  return (
    <main id="inhalt" tabIndex={-1}>
      <div className="head"><div><h1>{title}</h1><p>{lead}</p></div>{action}</div>
      {children}
      {aside}
    </main>
  )
}
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="empty"><p>{children}</p>{action}</div>
}

const sum = (e: Entry[]) => e.reduce((a, x) => a + x.amount, 0)
/** Das klassische T-Konto: links Soll, rechts Haben, Saldo und Doppelstrich. */
export function TAccount({ code, debit, credit, fresh }: { code: string; debit: Entry[]; credit: Entry[]; fresh?: string }) {
  const a = account(code), d = sum(debit), c = sum(credit), top = Math.max(d, c), diff = d - c
  const row = (e: Entry, i: number) => <li key={i} className={e.number === fresh ? 'ink' : ''}><span title={L(e.text)}>{e.number === fresh ? L('neu', 'new') : e.number}</span><b>{money(e.amount)}</b></li>
  return (
    <section className="tacc" aria-label={`${L('Konto', 'Account')} ${code} ${L(a?.name ?? '')}`}>
      <h3><span>{L('Soll', 'Debit')}</span><strong>{code} {a ? L(a.name) : L('Unbekanntes Konto', 'Unknown account')}</strong><span>{L('Haben', 'Credit')}</span></h3>
      <div className="tbody">
        <ul>{debit.map(row)}{diff < 0 && <li className="saldo"><span>{L('Saldo', 'Balance')}</span><b>{money(-diff)}</b></li>}</ul>
        <ul>{credit.map(row)}{diff > 0 && <li className="saldo"><span>{L('Saldo', 'Balance')}</span><b>{money(diff)}</b></li>}</ul>
      </div>
      <div className="tsum"><b>{money(top)}</b><b>{money(top)}</b></div>
    </section>
  )
}
export const EditIcon = PencilSimpleLineIcon
export const short = (h: string) => `${h.slice(0, 8)}…${h.slice(-6)}`
export const day = (d: string) => (d ? d.split('-').reverse().join('.') : L('ohne Datum', 'no date'))
