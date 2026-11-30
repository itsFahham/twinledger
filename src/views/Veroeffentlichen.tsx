import { useLayoutEffect, useRef, useState } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { CaretDoubleRightIcon } from '@phosphor-icons/react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { MAX_BYTES, ORG, account, advance, canRollback, chainTx, checkChain, envelope, finality, money, nextBatch, publish, rollback } from '../engine.ts'
import { L } from '../i18n.ts'
import type { Block, Tx } from '../engine.ts'
import { Aside, Empty, Mark, Page, Segmented, short, useApp } from '../ui.tsx'

gsap.registerPlugin(useGSAP)
const bytes = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length

export function Veroeffentlichen() {
  const { s, set, say, go } = useApp()
  const batch = nextBatch(s)
  const [sel, setSel] = useState<string>()
  const t = batch.find((x) => x.id === sel) ?? batch[0]
  const env = envelope('INDIVIDUAL_TRANSACTIONS', { data: batch.map(chainTx) }, s.tip + 1)
  const size = bytes(env)
  return (
    <Page title={L('Auf die Blockchain schreiben', 'Write to the blockchain')} lead={L('Ein Teil der Buchung bleibt im Haus, der Rest wird öffentlich. Beides siehst du hier nebeneinander.', 'Part of the entry stays in house, the rest becomes public. Here you see both side by side.')}
      aside={<Aside title="Label 1447" src={[['onChainFormat.md', 'docs/onChainFormat.md'], ['API1MetadataSerialiser.java', 'blockchain_publisher/src/main/java/org/cardanofoundation/lob/app/blockchain_publisher/service/publish/module/transaction/API1MetadataSerialiser.java'], ['CardanoDispatcher.java', 'blockchain_publisher/src/main/java/org/cardanofoundation/lob/app/blockchain_publisher/service/publish/CardanoDispatcher.java']]}>
        {L(<>
          <p>Reeve schreibt lesbare Metadaten unter dem Label 1447 in eine Cardano-Transaktion. 1447 ist laut Reeve das Todesjahr von Luca Pacioli. Historisch ist es eher sein Geburtsjahr.</p>
        <p>Mehrere Buchungen teilen sich eine Transaktion. Passt nicht alles hinein, wartet der Rest auf den nächsten Lauf.</p>
        <dl><dt>DISPATCHED</dt><dd>Gesendet, aber noch frisch.</dd><dt>COMPLETED</dt><dd>Mindestens 30 Blöcke liegen darüber.</dd><dt>FINALIZED</dt><dd>2160 Blöcke, rund 12 Stunden. Jetzt ist es endgültig.</dd></dl>
        </>, <>
          <p>Reeve writes readable metadata under label 1447 into a Cardano transaction. According to Reeve, 1447 is the year Luca Pacioli died. Historically it is rather the year he was born.</p>
          <p>Several entries share one transaction. If not everything fits, the rest waits for the next run.</p>
          <dl><dt>DISPATCHED</dt><dd>Sent, but still fresh.</dd><dt>COMPLETED</dt><dd>At least 30 blocks lie on top.</dd><dt>FINALIZED</dt><dd>2160 blocks, about 12 hours. Now it is final.</dd></dl>
        </>)}
      </Aside>}>
      {t ? <>
        {batch.length > 1 && <Segmented label={L('Buchung wählen', 'Choose an entry')} value={t.id} set={setSel} options={batch.map((x) => [x.id, x.voucher.number] as [string, string])} />}
        <Seam t={t} />
        <div className="weight"><span>{size.toLocaleString('de-CH')} {L('von', 'of')} {MAX_BYTES.toLocaleString('de-CH')} {L('Bytes belegt', 'bytes used')}</span><progress max={MAX_BYTES} value={size} aria-label={L('Belegter Platz in der Transaktion', 'Space used in the transaction')} /></div>
        <Slide key={batch.map((x) => x.id).join()} label={batch.length === 1 ? L('1 Buchung veröffentlichen', 'Publish 1 entry') : L(`${batch.length} Buchungen veröffentlichen`, `Publish ${batch.length} entries`)} done={() => { set(publish, false); say(batch.length === 1 ? L('1 Buchung steht im neuen Block.', '1 entry is in the new block.') : L(`${batch.length} Buchungen stehen im neuen Block.`, `${batch.length} entries are in the new block.`)) }} />
        <details><summary>{L('Metadaten ansehen', 'Show metadata')}</summary><pre>{JSON.stringify(env, null, 2)}</pre></details>
      </> : <Empty action={<button className="second" onClick={() => go('freigeben')}>{L('Buchungen freigeben', 'Approve entries')}</button>}>{L('Es ist keine Buchung mit beiden Freigaben da.', 'There is no entry with both approvals.')}</Empty>}
      <Chain />
    </Page>
  )
}

/** Unwiderruflich, darum geschoben statt geklickt. Der Regler folgt dem Finger 1:1. Auslösen zählt nur die Position, damit ein Schubs nichts veröffentlicht. */
function Slide({ label, done }: { label: string; done: () => void }) {
  const track = useRef<HTMLDivElement>(null), fired = useRef(false)
  const [max, setMax] = useState(0)
  const x = useMotionValue(0)
  const fill = useTransform(x, (v) => `inset(0 ${Math.max(0, max - v)}px 0 0 round 30px)`)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => setMax(track.current!.clientWidth - 60))
    ro.observe(track.current!)
    return () => ro.disconnect()
  }, [])
  const fire = (velocity = 0) => {
    if (fired.current) return
    fired.current = true
    let called = false
    const end = () => { if (!called) { called = true; done() } }
    animate(x, max, { type: 'spring', bounce: 0, duration: 0.3, velocity }).then(end)
    setTimeout(end, 600)
  }
  return (
    <div className="slide" ref={track}>
      <span>{label}</span>
      <motion.span className="sfill" style={{ clipPath: fill }} aria-hidden><span>{label}</span></motion.span>
      <motion.button className="knob" style={{ x }} aria-label={label} drag="x" dragMomentum={false} dragElastic={0.06} dragConstraints={{ left: 0, right: max }}
        onDragEnd={(_, i) => { if (x.get() > max * 0.85) fire(i.velocity.x); else animate(x, 0, { type: 'spring', bounce: 0.15, duration: 0.4, velocity: i.velocity.x }) }}
        onClick={(e) => { if (e.detail === 0) fire() }} onTap={() => { if (!fired.current && x.get() < 4) animate(x, [0, 28, 0], { duration: 0.45, ease: 'easeOut' }) }}>
        <CaretDoubleRightIcon aria-hidden />
      </motion.button>
    </div>
  )
}

function Seam({ t }: { t: Tx }) {
  const v = t.voucher, ok = t.items.filter((i) => i.status === 'OK')
  const rows: [string, string, string | null][] = [
    [L('Organisation', 'Organisation'), ORG.name, short(ORG.id)], [L('Beleg', 'Voucher'), v.number, `${v.number}, ${short(t.id)}`], [L('Art', 'Type'), v.type, v.type], [L('Datum', 'Date'), v.date, `${v.date}, ${L('Periode', 'period')} ${v.date.slice(0, 7)}`],
    [L('Text', 'Text'), L(v.text), null], [L('Gegenpartei', 'Counterparty'), L(v.party) || L('keine', 'none'), v.party || null], [L('Belegnummer', 'Document'), v.document, v.document],
  ]
  return (
    <div className="scroll"><table className="seam">
      <caption className="vh">{L('Vergleich der Daten im Haus und auf der Blockchain', 'Comparison of the data in house and on the blockchain')}</caption>
      <thead><tr><th>{L('Feld', 'Field')}</th><th>{L('Im Haus', 'In house')}</th><th>{L('Auf der Blockchain', 'On the blockchain')}</th></tr></thead>
      <tbody>
        {rows.map(([k, a, b]) => <tr key={k}><th scope="row">{k}</th><td>{b === null && k !== rows[5][0] ? <del>{a}</del> : a}</td><td>{b ?? <span className="no">{L('bleibt im Haus', 'stays in house')}</span>}</td></tr>)}
        {ok.map((i) => <tr key={i.id}><th scope="row">{L('Zeile', 'Line')} {i.no}</th><td><del>{i.debit} {L(account(i.debit)?.name ?? '')} {L('an', 'to')} {i.credit} {L(account(i.credit)?.name ?? '')}</del><b className="n">{money(i.lcy)} CHF</b></td><td><code>{i.event?.code}</code> {L(i.event?.name ?? '')}<b className="n">{money(i.fcy)} {v.currency}</b></td></tr>)}
      </tbody>
    </table></div>
  )
}

function Chain() {
  const { s, set, say } = useApp()
  const root = useRef<HTMLElement>(null), last = useRef(s.blocks.length)
  const [open, setOpen] = useState<number>()
  const ok = checkChain(s.blocks)
  useGSAP(() => {
    const grew = s.blocks.length > last.current
    last.current = s.blocks.length
    const el = root.current?.querySelector('.block')
    if (!grew || !el) return
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ defaults: { ease: 'power4.out' } })
        .from(el, { yPercent: -35, clipPath: 'inset(0 0 100% 0)', duration: 0.5 })
        .from(el.querySelectorAll('.stroke path'), { scaleX: 0, transformOrigin: 'left center', duration: 0.45, stagger: 0.12 }, '-=0.15')
    })
  }, { scope: root, dependencies: [s.blocks.length] })
  const shown = s.blocks.map((b, i) => ({ b, ok: ok[i].ok })).reverse()
  return (
    <section ref={root}>
      <div className="head sub"><div><h2>{L('Die Kette', 'The chain')}</h2><p>{L(`Spitze bei Block ${s.tip.toLocaleString('de-CH')}. Spul die Zeit vor und sieh zu, wie Blöcke endgültig werden.`, `Tip at block ${s.tip.toLocaleString('de-CH')}. Fast-forward time and watch blocks become final.`)}</p></div></div>
      <div className="actions">
        <button className="second" onClick={() => set((x) => advance(x, 30), false)}>{L('30 Blöcke warten', 'Wait 30 blocks')}</button>
        <button className="second" onClick={() => set((x) => advance(x, 2160), false)}>{L('12 Stunden warten', 'Wait 12 hours')}</button>
        <button className="second" disabled={!canRollback(s)} title={canRollback(s) ? undefined : L('Der letzte Block ist endgültig.', 'The last block is final.')} onClick={() => { set(rollback, false); say(L('Der letzte Block ist verschwunden. Seine Buchungen warten wieder auf den Versand.', 'The last block is gone. Its entries are waiting to be sent again.')) }}>{L('Rollback auslösen', 'Trigger rollback')}</button>
      </div>
      {!shown.length ? <Empty>{L('Noch steht kein Block in der Kette.', 'There is no block in the chain yet.')}</Empty> : <ol className="chain">{shown.map(({ b, ok }) => <BlockRow key={b.hash} b={b} ok={ok} n={s.tip - b.height} open={open === b.height} toggle={() => setOpen(open === b.height ? undefined : b.height)} />)}</ol>}
    </section>
  )
}
function BlockRow({ b, ok, n, open, toggle }: { b: Block; ok: boolean; n: number; open: boolean; toggle: () => void }) {
  const m = b.metadata['1447'], final = n >= 2160
  const what = m.type === 'REPORT' ? (m.subtype === 'BALANCE_SHEET' ? L('Bilanz', 'Balance sheet') : L('Erfolgsrechnung', 'Income statement')) : (m.data as { number: string }[]).map((d) => d.number).join(', ')
  return (
    <li className="block">
      <button aria-expanded={open} onClick={toggle}>
        <span className="what"><b>{what}</b><span>Block {b.height.toLocaleString('de-CH')}</span></span>
        <span className="hashes"><span>{L('Vorgänger', 'Previous')} <code>{short(b.prev)}</code></span><span>Hash <code>{short(b.hash)}</code></span></span>
        <span className="fin"><Mark tone={!ok ? 'bad' : final ? 'good' : 'open'}>{!ok ? L('Hash stimmt nicht', 'Hash does not match') : final ? L('Endgültig', 'Final') : n >= 30 ? L('Bestätigt', 'Confirmed') : L('Gesendet', 'Sent')}</Mark><span>{L(`${n.toLocaleString('de-CH')} Blöcke darüber`, `${n.toLocaleString('de-CH')} ${n === 1 ? 'block' : 'blocks'} on top`)}, {finality(n)}</span></span>
      </button>
      <svg className="stroke" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden><path d="M0 1H100" />{final && <path d="M0 5H100" />}</svg>
      {open && <pre>{JSON.stringify(b.metadata, null, 2)}</pre>}
    </li>
  )
}
