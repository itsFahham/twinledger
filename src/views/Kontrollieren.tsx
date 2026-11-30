import { L, diffText } from '../i18n.ts'
import { useState } from 'react'
import { blockHash, checkChain, money, reconcile } from '../engine.ts'
import { Aside, Empty, Mark, Page, short, useApp } from '../ui.tsx'

export function Kontrollieren() {
  const { s, set, say } = useApp()
  const [ran, setRan] = useState(false)
  const recs = reconcile(s)
  const victim = s.txs.find((t) => t.txHash && s.vouchers.some((v) => v.number === t.voucher.number && JSON.stringify(v) === JSON.stringify(t.voucher)))
  const changed = recs.filter((r) => r.source === 'MISMATCH')
  return (
    <Page title={L('Bücher abgleichen', 'Reconcile the books')} lead={L('Stimmen ERP, Reeve und Blockchain noch überein? Versuch, etwas zu fälschen, und gleiche dann ab.', 'Do ERP, Reeve and blockchain still agree? Try to forge something, then reconcile.')}
      action={<button className="primary" onClick={() => { setRan(true); say(changed.length ? L(`Abgleich fertig: ${changed.length} mit Abweichung.`, `Reconciliation done: ${changed.length} with a difference.`) : L('Abgleich fertig: keine Abweichung.', 'Reconciliation done: no differences.')) }}>{L('Abgleich starten', 'Start reconciliation')}</button>}
      aside={<Aside title={L('Quelle und Ziel', 'Source and sink')} src={[['ReconcilationRejectionCode.java', 'accounting_reporting_core/src/main/java/org/cardanofoundation/lob/app/accounting_reporting_core/domain/entity/reconcilation/ReconcilationRejectionCode.java'], [L('Datenfluss', 'Data flow'), 'docs/dataflow.md']]}>
        {L(<>
          <p>Der Abgleich vergleicht zweimal. <b>Source:</b> Steht im ERP noch dasselbe, was Reeve importiert hat? <b>Sink:</b> Liegt genau diese Buchung endgültig auf der Blockchain?</p>
        <p>Erst wenn beides stimmt, gilt die Buchung als abgeglichen.</p>
        <p>Eine Buchung auf der Kette korrigiert man nie. Man bucht eine Gegenbuchung, wie auf Papier.</p>
        </>, <>
          <p>Reconciliation compares twice. <b>Source:</b> does the ERP still hold what Reeve imported? <b>Sink:</b> is exactly this entry final on the blockchain?</p>
          <p>Only when both match does the entry count as reconciled.</p>
          <p>You never correct an entry on the chain. You book a reversing entry, just like on paper.</p>
        </>)}
      </Aside>}>
      <div className="actions">
        <button className="second" disabled={!victim} onClick={() => { set((x) => ({ ...x, vouchers: x.vouchers.map((v) => (v.number === victim!.voucher.number ? { ...v, lines: v.lines.map((l, i) => (i ? l : { ...l, fcy: l.fcy + 50000, lcy: l.lcy + Math.round(50000 * v.rate) })) } : v)) })); setRan(false); say(L(`${victim!.voucher.number} ist im ERP um ${money(50000)} ${victim!.voucher.currency} erhöht. Starte jetzt den Abgleich.`, `${victim!.voucher.number} is raised by ${money(50000)} ${victim!.voucher.currency} in the ERP. Now start the reconciliation.`)) }}>{victim ? L(`${victim.voucher.number} im ERP fälschen`, `Forge ${victim.voucher.number} in the ERP`) : L('Alle Belege sind gefälscht', 'All vouchers are forged')}</button>
        {changed.length > 0 && <button className="second" onClick={() => { set((x) => ({ ...x, vouchers: x.vouchers.map((v) => { const t = x.txs.find((y) => (y.txHash || y.released) && y.voucher.number === v.number); return t ? structuredClone(t.voucher) : v }) })); say(L('Die Belege im ERP stimmen wieder mit Reeve überein.', 'The vouchers in the ERP match Reeve again.')) }}>{L('Fälschungen zurücknehmen', 'Revert forgeries')}</button>}
      </div>
      {!recs.length ? <Empty>{L('Noch ist keine Buchung freigegeben oder veröffentlicht.', 'No entry is approved or published yet.')}</Empty> :
        <div className="scroll"><table>
          <thead><tr><th>{L('Beleg', 'Voucher')}</th><th>{L('Text', 'Text')}</th><th>{L('ERP gegen Reeve', 'ERP against Reeve')}</th><th>{L('Reeve gegen Blockchain', 'Reeve against blockchain')}</th></tr></thead>
          <tbody>{recs.map((r) => <tr key={r.number}><td>{r.number}</td><td>{L(r.text)}</td>
            {ran ? <><td><Mark tone={r.source === 'OK' ? 'good' : 'bad'}>{r.source === 'OK' ? L('Gleich', 'Match') : r.source === 'FEHLT' ? L('Fehlt im ERP', 'Missing in the ERP') : L('Weicht ab', 'Differs')}</Mark>{r.diff.map((d) => <div className="diff" key={d}>{diffText(d)}</div>)}</td>
              <td><Mark tone={r.sink === 'OK' ? 'good' : r.sink === 'WARTET' || r.sink === 'FEHLT' ? 'open' : 'bad'}>{{ OK: L('Gleich und endgültig', 'Match and final'), WARTET: L('Noch nicht endgültig', 'Not final yet'), FEHLT: L('Noch nicht auf der Kette', 'Not on the chain yet'), MISMATCH: L('Weicht ab', 'Differs') }[r.sink]}</Mark></td></>
              : <><td className="dim">{L('noch nicht abgeglichen', 'not reconciled yet')}</td><td className="dim">{L('noch nicht abgeglichen', 'not reconciled yet')}</td></>}</tr>)}</tbody>
        </table></div>}
      <Forge />
    </Page>
  )
}

function Forge() {
  const { s } = useApp()
  const [at, setAt] = useState(0)
  const [text, setText] = useState<string>()
  if (!s.blocks.length) return null
  const i = Math.min(at, s.blocks.length - 1), b = s.blocks[i], body = text ?? b.body
  const trial = s.blocks.map((x, j) => (j === i ? { ...x, body } : x)), res = checkChain(trial)
  return (
    <section>
      <div className="head sub"><div><h2>{L('Einen Block fälschen', 'Forge a block')}</h2><p>{L('Ändere ein Zeichen. Der Hash passt nicht mehr, und alle Blöcke danach verlieren ihren Halt. Die echte Kette bleibt unberührt.', 'Change one character. The hash no longer matches, and every block after it loses its footing. The real chain stays untouched.')}</p></div></div>
      <div className="split forge">
        <div>
          <label>Block<select value={i} onChange={(e) => { setAt(Number(e.target.value)); setText(undefined) }}>{s.blocks.map((x, j) => <option key={x.hash} value={j}>{x.height}</option>)}</select></label>
          <label>{L('Inhalt', 'Content')}<textarea className="mono" rows={9} spellCheck={false} value={body} onChange={(e) => setText(e.target.value)} /></label>
          <div className="actions"><button className="second" disabled={text === undefined || text === b.body} onClick={() => setText(undefined)}>{L('Original zurückholen', 'Restore original')}</button></div>
        </div>
        <div aria-live="polite">
          <dl className="hash"><dt>{L('Gespeicherter Hash', 'Stored hash')}</dt><dd><code>{b.hash}</code></dd><dt>{L('Neu berechnet', 'Recalculated')}</dt><dd><code className={body === b.body ? '' : 'wrong'}>{blockHash({ ...b, body })}</code></dd></dl>
          <ul className="links">{res.map((r, j) => <li key={r.height}><span>Block {r.height.toLocaleString('de-CH')} <code>{short(s.blocks[j].hash)}</code></span><Mark tone={r.ok ? 'good' : 'bad'}>{r.ok ? L('Gültig', 'Valid') : L('Gebrochen', 'Broken')}</Mark></li>)}</ul>
        </div>
      </div>
    </section>
  )
}
