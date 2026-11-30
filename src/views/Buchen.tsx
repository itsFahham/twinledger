import { useState } from 'react'
import { CaretRightIcon } from '@phosphor-icons/react'
import { ACCOUNTS, COST_CENTERS, CURRENCIES, PRESETS, TYPES, buildLines, ledger, money, parseMoney, toLcy } from '../engine.ts'
import { L } from '../i18n.ts'
import type { TxType, Voucher } from '../engine.ts'
import { Aside, EditIcon, Page, TAccount, day, useApp } from '../ui.tsx'

const blank = { type: 'VendorBill' as TxType, date: '2026-11-30', text: '', party: '', document: '', currency: 'CHF', rate: '1', amount: '', debit: '6570', credit: '2000', vat: '8.1', costCenter: '7000' }
type Form = typeof blank
function toForm(v: Voucher): Form {
  const gross = v.lines.reduce((a, l) => a + l.fcy, 0), l = v.lines[0]
  return { type: v.type, date: v.date, text: v.text, party: v.party, document: v.document, currency: v.currency, rate: String(v.rate), amount: (gross / 100).toFixed(2), debit: l.debit, credit: l.credit, vat: l.vat || '0', costCenter: l.costCenter }
}

export function Buchen() {
  const { s, set, say, edit, setEdit, go } = useApp()
  const editing = s.vouchers.find((v) => v.number === edit)
  const [f, setF] = useState<Form>(editing ? toForm(editing) : blank)
  const [tried, setTried] = useState(false)
  const [more, setMore] = useState(false)
  const up = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }))
  const start = (v?: Voucher) => { setEdit(v?.number); setF(v ? toForm(v) : blank); setTried(false); if (v) scrollTo(0, 0) }

  const gross = parseMoney(f.amount), rate = Number(f.rate.replace(',', '.'))
  const err = {
    amount: gross === null ? L('Schreib einen Betrag wie 1200 oder 1200.50.', 'Enter an amount like 1200 or 1200.50.') : gross === 0 ? L('Der Betrag muss grösser als null sein.', 'The amount must be greater than zero.') : '',
    text: f.text.trim() ? '' : L('Schreib kurz, worum es geht.', 'Write briefly what it is about.'),
    date: f.date ? '' : L('Wähl ein Datum.', 'Pick a date.'),
    rate: rate > 0 && rate < 1e6 ? '' : L('Der Kurs muss grösser als null sein.', 'The rate must be greater than zero.'),
    credit: f.debit === f.credit ? L('Soll und Haben brauchen zwei verschiedene Konten.', 'Debit and credit need two different accounts.') : '',
  }
  const bad = Object.values(err).some(Boolean)
  const number = editing?.number ?? `B-${Math.max(1000, ...s.vouchers.map((v) => Number(v.number.slice(2)))) + 1}`
  const lines = gross && rate > 0 ? buildLines({ type: f.type, debit: f.debit, credit: f.credit, gross, rate, vat: Number(f.vat), costCenter: f.costCenter }) : []
  const draft: Voucher = { number, type: f.type, date: f.date, text: f.text.trim(), party: f.party.trim(), document: f.document.trim(), currency: f.currency, rate, lines }
  const others = s.vouchers.filter((v) => v.number !== number)
  const led = ledger([...others, draft].map((v) => ({ v })))
  const touched = [...new Set(lines.length ? lines.flatMap((l) => [l.debit, l.credit]) : [f.debit, f.credit])]
  const hasVat = PRESETS[f.type].vat !== null

  const save = (e: React.FormEvent) => {
    e.preventDefault(); setTried(true)
    if (bad) { if (err.date || err.rate || err.credit) setMore(true); requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()); return }
    set((x) => ({ ...x, vouchers: editing ? x.vouchers.map((v) => (v.number === number ? draft : v)) : [...x.vouchers, draft] }))
    if (editing && JSON.stringify(editing) === JSON.stringify(draft)) { say(L(`${number} ist unverändert.`, `${number} is unchanged.`)); start(); return }
    const t = s.txs.find((x) => x.voucher.number === number), frozen = !!t && (t.approved || !!t.txHash)
    say(frozen ? L(`${number} ist im ERP geändert. Reeve hat die Buchung schon freigegeben und übernimmt das nicht mehr. Der Abgleich zeigt die Abweichung.`, `${number} is changed in the ERP. Reeve has already approved the entry and no longer takes changes. Reconciliation shows the difference.`) : editing ? L(`${number} ist geändert. Importiere die Buchung unter Prüfen neu.`, `${number} is changed. Import it again under Check.`) : L(`${number} ist gebucht. Als Nächstes wird sie geprüft.`, `${number} is booked. Next it gets checked.`))
    const back = !!editing
    start()
    if (back) go(frozen ? 'kontrollieren' : 'pruefen')
  }
  const field = (k: keyof typeof err) => ({ id: `f-${k}`, 'aria-invalid': (tried && !!err[k]) || undefined, 'aria-describedby': tried && err[k] ? `e-${k}` : undefined })
  const msg = (k: keyof typeof err) => tried && err[k] ? <em id={`e-${k}`} className="err">{err[k]}</em> : null
  const accs = (kinds?: string[]) => ACCOUNTS.filter((a) => !kinds || kinds.includes(a.kind)).map((a) => <option key={a.code} value={a.code}>{a.code} {L(a.name)}</option>)

  return (
    <Page title={editing ? L(`Beleg ${number} ändern`, `Change voucher ${number}`) : L('Beleg buchen', 'Book a voucher')} lead={L('Jede Buchung trifft zwei Konten: eines im Soll, eines im Haben. Die T‑Konten zeigen sofort, was sich ändert.', 'Every entry hits two accounts: one on the debit side, one on the credit side. The T‑accounts show right away what changes.')}
      aside={<Aside title={L('Wo Reeve anfängt', 'Where Reeve starts')} src={[['TransactionType.java', 'accounting_reporting_core/src/main/java/org/cardanofoundation/lob/app/accounting_reporting_core/domain/core/TransactionType.java'], [L('CSV-Import', 'CSV import'), 'docs/csvImporter.md']]}>
        {L(<>
          <p>Reeve ist selbst kein Buchungsprogramm. Es holt fertige Belege aus einem ERP, zum Beispiel NetSuite, oder aus einer CSV-Datei.</p>
        <p>Dieses Formular spielt das ERP. Eine Zeile trägt immer Sollkonto, Habenkonto und Betrag. Darum ist sie von selbst ausgeglichen.</p>
        <dl><dt>{L('Soll', 'Debit')}</dt><dd>Linke Seite. Vermögen und Aufwand nehmen hier zu.</dd><dt>{L('Haben', 'Credit')}</dt><dd>Rechte Seite. Schulden, Kapital und Ertrag nehmen hier zu.</dd><dt>LCY und FCY</dt><dd>Betrag in Franken und in der Währung des Belegs.</dd></dl>
        </>, <>
          <p>Reeve is not bookkeeping software itself. It takes finished vouchers from an ERP, for example NetSuite, or from a CSV file.</p>
          <p>This form plays the ERP. A line always carries a debit account, a credit account and an amount. That is why it balances by itself.</p>
          <dl><dt>Debit</dt><dd>Left side. Assets and expenses grow here.</dd><dt>Credit</dt><dd>Right side. Debts, equity and revenue grow here.</dd><dt>LCY and FCY</dt><dd>The amount in francs and in the currency of the voucher.</dd></dl>
        </>)}
      </Aside>}>
      <div className="split">
        <form onSubmit={save} noValidate>
          <label className="amount"><span>{hasVat && Number(f.vat) > 0 ? L('Betrag inklusive MWST', 'Amount including VAT') : L('Betrag', 'Amount')}</span>
            <span className="big"><input {...field('amount')} inputMode="decimal" placeholder="0.00" autoComplete="off" value={f.amount} onChange={(e) => up({ amount: e.target.value })} /><span>{f.currency}</span></span>{msg('amount')}</label>
          <label>{L('Geschäftsfall', 'Type')}<select value={f.type} onChange={(e) => { const type = e.target.value as TxType, p = PRESETS[type]; up({ type, debit: p.debit, credit: p.credit }) }}>{Object.entries(TYPES).map(([k, n]) => <option key={k} value={k}>{L(n)}</option>)}</select></label>
          <label>{L('Worum geht es?', 'What is it about?')}<input {...field('text')} value={f.text} maxLength={60} autoComplete="off" onChange={(e) => up({ text: e.target.value })} />{msg('text')}</label>
          <div className="two">
            <label>{L('Gegenpartei', 'Counterparty')}<input value={f.party} maxLength={40} autoComplete="off" onChange={(e) => up({ party: e.target.value })} /></label>
            <label>{L('Belegnummer', 'Document number')}<input value={f.document} maxLength={24} autoComplete="off" onChange={(e) => up({ document: e.target.value })} /></label>
          </div>
          <details className="more" open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
            <summary><CaretRightIcon aria-hidden />{L('Weitere Angaben', 'More details')}<span>{day(f.date)}, {f.debit} {L('an', 'to')} {f.credit}</span></summary>
            <div className="moreb">
              <div className="two">
                <label>{L('Sollkonto', 'Debit account')}<select value={f.debit} onChange={(e) => up({ debit: e.target.value })}>{accs()}</select></label>
                <label>{L('Habenkonto', 'Credit account')}<select {...field('credit')} value={f.credit} onChange={(e) => up({ credit: e.target.value })}>{accs()}</select>{msg('credit')}</label>
              </div>
              <div className="two">
                <label>{L('Datum', 'Date')}<input {...field('date')} type="date" value={f.date} onChange={(e) => up({ date: e.target.value })} />{msg('date')}</label>
                <label>{L('MWST', 'VAT')}<select value={hasVat ? f.vat : '0'} disabled={!hasVat} onChange={(e) => up({ vat: e.target.value })}><option value="8.1">8.1 %</option><option value="2.6">2.6 %</option><option value="0">{L('keine', 'none')}</option></select></label>
              </div>
              <div className="two">
                <label>{L('Währung', 'Currency')}<select value={f.currency} onChange={(e) => up({ currency: e.target.value, rate: String(CURRENCIES[e.target.value].rate) })}>{Object.keys(CURRENCIES).map((c) => <option key={c}>{c}</option>)}</select></label>
                <label>{L('Kurs zu CHF', 'Rate to CHF')}<input {...field('rate')} inputMode="decimal" value={f.rate} disabled={f.currency === 'CHF'} onChange={(e) => up({ rate: e.target.value })} />{msg('rate')}</label>
              </div>
              <label>{L('Kostenstelle', 'Cost center')}<select value={f.costCenter} onChange={(e) => up({ costCenter: e.target.value })}>{COST_CENTERS.map((c) => <option key={c.code} value={c.code}>{L(c.name)}</option>)}</select></label>
            </div>
          </details>
          <div className="actions"><button className="primary">{editing ? L('Änderung speichern', 'Save change') : L('Beleg buchen', 'Book a voucher')}</button>{editing && <button type="button" className="second" onClick={() => start()}>{L('Abbrechen', 'Cancel')}</button>}</div>
        </form>
        <div className="preview">
          {touched.map((c) => <TAccount key={c} code={c} fresh={number} {...(led.get(c) ?? { debit: [], credit: [] })} />)}
          {f.currency !== 'CHF' && !!gross && rate > 0 && <p className="note">{money(gross)} {f.currency} × {f.rate} {L('ergibt', 'equals')} {money(toLcy(gross, rate))} CHF.</p>}
        </div>
      </div>
      <h2 className="gap">{L('Alle Belege', 'All vouchers')}</h2>
      <div className="scroll"><table>
        <thead><tr><th>{L('Beleg', 'Voucher')}</th><th>{L('Datum', 'Date')}</th><th>{L('Text', 'Text')}</th><th>{L('Soll', 'Debit')}</th><th>{L('Haben', 'Credit')}</th><th className="r">CHF</th><th><span className="vh">{L('Aktion', 'Action')}</span></th></tr></thead>
        <tbody>{[...s.vouchers].reverse().map((v) => (
          <tr key={v.number}><td>{v.number}</td><td>{day(v.date)}</td><td>{L(v.text)}</td><td>{v.lines.map((l) => l.debit).filter((x, i, a) => a.indexOf(x) === i).join(', ')}</td><td>{v.lines.map((l) => l.credit).filter((x, i, a) => a.indexOf(x) === i).join(', ')}</td><td className="r">{money(v.lines.reduce((a, l) => a + l.lcy, 0))}</td>
            <td className="r"><button className="icon" aria-label={L(`${v.number} ändern`, `Change ${v.number}`)} onClick={() => start(v)}><EditIcon aria-hidden /></button></td></tr>
        ))}</tbody>
      </table></div>
    </Page>
  )
}
