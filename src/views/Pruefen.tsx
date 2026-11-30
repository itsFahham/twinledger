import { useState } from 'react'
import { CheckIcon, WarningIcon } from '@phosphor-icons/react'
import { STEPS, addEvent, account, importVouchers, money, pendingImport, status } from '../engine.ts'
import { L } from '../i18n.ts'
import type { Item, Tx } from '../engine.ts'
import { Aside, CODE_TEXT, Empty, Mark, Page, SOURCE_TEXT, StatusMark, useApp } from '../ui.tsx'

const ERASED: Record<Exclude<Item['status'], 'OK'>, string> = { ERASED_ZERO_BALANCE: 'Nullbetrag', ERASED_SELF_PAYMENT: 'Konto auf sich selbst', ERASED_SUM_APPLIED: 'in gleicher Zeile summiert' }

export function Pruefen() {
  const { s, set, say } = useApp()
  const open = pendingImport(s)
  const list = [...s.txs].sort((a, b) => Number(!!b.violations.length) - Number(!!a.violations.length) || b.voucher.number.localeCompare(a.voucher.number))
  const [sel, setSel] = useState<string>()
  const t = list.find((x) => x.id === sel) ?? list[0]
  return (
    <Page title={L('Belege prüfen', 'Check vouchers')} lead={L('Reeve holt die Belege aus dem ERP und schickt jeden durch sieben Prüfschritte.', 'Reeve takes the vouchers from the ERP and sends each one through seven checks.')}
      action={<button className="primary" disabled={!open.length} onClick={() => { set(importVouchers); say(open.length === 1 ? L('1 Beleg ist importiert und geprüft.', '1 voucher is imported and checked.') : L(`${open.length} Belege sind importiert und geprüft.`, `${open.length} vouchers are imported and checked.`)) }}>{open.length === 0 ? L('Alles importiert', 'All imported') : open.length === 1 ? L('1 Beleg importieren', 'Import 1 voucher') : L(`${open.length} Belege importieren`, `Import ${open.length} vouchers`)}</button>}
      aside={<Aside title={L('Zwei Arten von Fehlern', 'Two kinds of errors')} src={[['BusinessRulesConfig.java', 'accounting_reporting_core/src/main/java/org/cardanofoundation/lob/app/accounting_reporting_core/config/BusinessRulesConfig.java'], ['TransactionViolationCode.java', 'accounting_reporting_core/src/main/java/org/cardanofoundation/lob/app/accounting_reporting_core/domain/core/TransactionViolationCode.java']]}>
        {L(<>
          <p><b>ERP:</b> Der Beleg selbst ist falsch. Er muss im Buchhaltungsprogramm korrigiert und neu importiert werden. Reeve zeigt INVALID.</p>
        <p><b>LOB:</b> Der Beleg stimmt, aber in Reeve fehlt eine Zuordnung. Nach dem Ergänzen prüft Reeve von selbst noch einmal. Bis dahin steht PENDING.</p>
        <p>LOB heisst Ledger on the Blockchain, der alte Name von Reeve.</p>
        <p>Ein <b>Ereigniscode</b> besteht aus dem Referenzcode des Sollkontos und dem des Habenkontos. Er ersetzt auf der Blockchain die Kontonummern.</p>
        </>, <>
          <p><b>ERP:</b> The voucher itself is wrong. It has to be fixed in the accounting software and imported again. Reeve shows INVALID.</p>
          <p><b>LOB:</b> The voucher is fine, but Reeve lacks a mapping. Once you add it, Reeve checks again on its own. Until then it shows PENDING.</p>
          <p>LOB stands for Ledger on the Blockchain, the former name of Reeve.</p>
          <p>An <b>event code</b> joins the reference code of the debit account and that of the credit account. It replaces the account numbers on the blockchain.</p>
        </>)}
      </Aside>}>
      {!list.length ? <Empty>{L('Noch ist nichts importiert. Buche einen Beleg und importiere ihn oben.', 'Nothing is imported yet. Book a voucher and import it above.')}</Empty> :
        <div className="master">
          <ul className="list" aria-label={L('Importierte Belege', 'Imported vouchers')}>{list.map((x) => (
            <li key={x.id}><button aria-pressed={x.id === t.id} onClick={() => { setSel(x.id); if (innerWidth <= 900) requestAnimationFrame(() => document.querySelector('.detail')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })) }}><span><b>{x.voucher.number}</b> {L(x.voucher.text)}</span>{x.txHash ? <Mark tone="good">{L('Veröffentlicht', 'Published')}</Mark> : <StatusMark s={status(x)} />}</button></li>
          ))}</ul>
          <Detail key={t.id + t.violations.length} t={t} />
        </div>}
    </Page>
  )
}

function Detail({ t }: { t: Tx }) {
  const { set, say, go, setEdit } = useApp()
  const [name, setName] = useState('')
  const [show, setShow] = useState<string>(t.violations[0]?.step ?? STEPS[0].id)
  const step = STEPS.find((x) => x.id === show)!, vs = t.violations.filter((v) => v.step === show)
  const gone = t.items.filter((i) => (show === 'preClean' && i.status === 'ERASED_ZERO_BALANCE') || (show === 'postClean' && (i.status === 'ERASED_SELF_PAYMENT' || i.status === 'ERASED_SUM_APPLIED')))
  const missing = t.violations.find((v) => v.code === 'EVENT_DATA_NOT_FOUND')
  const line = t.items.find((i) => i.no === missing?.line)
  return (
    <div className="detail">
      <h2>{t.voucher.number} {L(t.voucher.text)}</h2>
      <ol className="track" aria-label={L('Die sieben Prüfschritte', 'The seven checks')}>{STEPS.map((st) => {
        const v = t.violations.find((x) => x.step === st.id)
        return <li key={st.id}><button aria-pressed={show === st.id} className={v ? (v.source === 'ERP' ? 'bad' : 'warn') : 'good'} onClick={() => setShow(st.id)}>{v ? <WarningIcon weight="fill" aria-hidden /> : <CheckIcon weight="bold" aria-hidden />}<span className="vh">{L(st.name)}: {v ? L('Fehler', 'error') : L('in Ordnung', 'passed')}</span></button></li>
      })}</ol>
      <div className="step" aria-live="polite">
        <h3>{L(step.name)}</h3><p>{L(step.what)}</p>
        {vs.map((v) => <p className="viol" key={v.code + v.line}>{L(CODE_TEXT[v.code])}<span>{L(SOURCE_TEXT[v.source])}, <code>{v.code}</code>{v.detail && <> <code>{v.detail}</code></>}</span></p>)}
        {gone.map((i) => <p key={i.id}>{L(`Zeile ${i.no} gestrichen`, `Line ${i.no} removed`)}: {L(ERASED[i.status as keyof typeof ERASED])}.</p>)}
        {!vs.length && !gone.length && <p className="good">{L('In diesem Schritt ist alles in Ordnung.', 'Everything is fine in this step.')}</p>}
      </div>
      {missing && line && (
        <form className="fix" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; set((s) => addEvent(s, missing.detail!, name.trim())); say(L(`Ereigniscode ${missing.detail} ist angelegt. Reeve hat neu geprüft.`, `Event code ${missing.detail} is created. Reeve has checked again.`)) }}>
          <label>{L('Name für das Ereignis', 'Name for the event')} {L(account(line.debit)?.name ?? '')} {L('an', 'to')} {L(account(line.credit)?.name ?? '')}<input value={name} maxLength={40} required onChange={(e) => setName(e.target.value)} placeholder={L('Büromaschinen auf Rechnung', 'Office equipment on account')} /></label>
          <button className="primary">{L('Ereigniscode anlegen', 'Create event code')}</button>
        </form>
      )}
      {status(t) === 'INVALID' && <div className="actions"><button className="primary" onClick={() => { setEdit(t.voucher.number); go('buchen') }}>{L('Beleg korrigieren', 'Fix voucher')}</button></div>}
      <h3>{L('Zeilen nach der Prüfung', 'Lines after the check')}</h3>
      <div className="scroll"><table>
        <thead><tr><th>{L('Soll', 'Debit')}</th><th>{L('Haben', 'Credit')}</th><th>{L('Ereignis', 'Event')}</th><th className="r">CHF</th></tr></thead>
        <tbody>{t.items.map((i) => <tr key={i.id} className={i.status === 'OK' ? '' : 'gone'}><td>{i.debit || L('fehlt', 'missing')}</td><td>{i.credit || L('fehlt', 'missing')}</td><td>{i.event ? <><code>{i.event.code}</code> {L(i.event.name)}</> : L('ohne Code', 'no code')}</td><td className="r">{money(i.lcy)}</td></tr>)}</tbody>
      </table></div>
    </div>
  )
}
