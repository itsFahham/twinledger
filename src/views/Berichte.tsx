import { useState } from 'react'
import { ACCOUNTS, ledger, money, onChainVouchers, publishReport, statements } from '../engine.ts'
import { L } from '../i18n.ts'
import type { ReportKind } from '../engine.ts'
import { Aside, Empty, Page, Segmented, TAccount, useApp } from '../ui.tsx'

function Scope({ all, set }: { all: boolean; set: (b: boolean) => void }) {
  return <Segmented label={L('Welche Buchungen', 'Which entries')} value={all ? 'alle' : 'kette'} set={(v) => set(v === 'alle')} options={[['alle', L('Alle Belege', 'All vouchers')], ['kette', L('Veröffentlichte', 'Published')]]} />
}

export function Konten() {
  const { s } = useApp()
  const [all, setAll] = useState(true)
  const l = ledger((all ? s.vouchers : onChainVouchers(s)).map((v) => ({ v })))
  const used = ACCOUNTS.filter((a) => l.has(a.code))
  return (
    <Page title={L('Konten', 'Accounts')} lead={L('Das Hauptbuch. Jeder Beleg steht in mindestens zwei Konten, einmal links und einmal rechts.', 'The general ledger. Every voucher appears in at least two accounts, once on the left and once on the right.')}
      action={<Scope all={all} set={setAll} />}
      aside={<Aside title={L('Kontenplan in Reeve', 'Chart of accounts in Reeve')} src={[[L('Beispiel als CSV', 'Example as CSV'), 'docs/examples/chart_of_account_csv_example.csv'], ['AccountEventCodesConversionTaskItem.java', 'accounting_reporting_core/src/main/java/org/cardanofoundation/lob/app/accounting_reporting_core/service/business_rules/items/AccountEventCodesConversionTaskItem.java']]}>
        {L(<>
          <p>Jedes Konto trägt zusätzlich einen Referenzcode. Organisationen haben verschiedene Kontonummern, aber dieselben Referenzcodes. So lassen sich ihre Buchungen vergleichen.</p>
        <p>Der <b>Saldo</b> füllt die kleinere Seite auf, bis beide gleich gross sind. Der Doppelstrich schliesst das Konto ab.</p>
        </>, <>
          <p>Every account also carries a reference code. Organisations have different account numbers but the same reference codes. That makes their entries comparable.</p>
          <p>The <b>balance</b> fills up the smaller side until both are equal. The double line closes the account.</p>
        </>)}
      </Aside>}>
      {used.length ? <div className="grid">{used.map((a) => <TAccount key={a.code} code={a.code} {...l.get(a.code)!} />)}</div> : <Empty>{L('Noch ist keine Buchung veröffentlicht.', 'No entry is published yet.')}</Empty>}
    </Page>
  )
}

type Row = { code: string; name: string; value: number }
function Side({ title, rows, extra, total }: { title: string; rows: Row[]; extra?: [string, number]; total: number }) {
  return <div className="half"><h3>{title}</h3><ul>{rows.map((r) => <li key={r.code}><span>{r.code} {L(r.name)}</span><b>{money(r.value)}</b></li>)}{extra && <li className="ink"><span>{extra[0]}</span><b>{money(extra[1])}</b></li>}</ul><div className="tot"><span>{L('Summe', 'Total')}</span><b>{money(total)}</b></div></div>
}
export function Berichte() {
  const { s, set, say } = useApp()
  const [all, setAll] = useState(true)
  const r = statements(all ? s.vouchers : onChainVouchers(s))
  const none = !onChainVouchers(s).length
  const pub = (k: ReportKind, n: string) => <button className="second" disabled={none} onClick={() => { set((x) => publishReport(x, k), false); say(L(`${n} steht in einem neuen Block, nur mit veröffentlichten Buchungen.`, `${n} is in a new block, with published entries only.`)) }}>{L(`${n} veröffentlichen`, `Publish ${n.toLowerCase()}`)}</button>
  const loss = r.result < 0
  return (
    <Page title={L('Berichte 2026', 'Reports 2026')} lead={L('Bilanz und Erfolgsrechnung entstehen direkt aus den Buchungen. Beträge in CHF.', 'Balance sheet and income statement come straight from the entries. Amounts in CHF.')}
      action={<Scope all={all} set={setAll} />}
      aside={<Aside title={L('Berichte auf der Kette', 'Reports on the chain')} src={[['onChainFormat.md', 'docs/onChainFormat.md'], [L('Beispiel als CSV', 'Example as CSV'), 'docs/examples/report_example.csv']]}>
        {L(<>
          <p>Ein Bericht ist in Reeve ein eigener Typ: <code>REPORT</code> mit Zeitraum und Untertyp. Die Zahlen stehen als Baum, ein Wert liegt unter <code>v</code>, die Reihenfolge unter <code>_o</code>.</p>
        <p>Hier fliessen nur Buchungen ein, die schon auf der Blockchain stehen. So kann jede Person von aussen nachrechnen.</p>
        <p>Die <b>{L('Bilanz', 'Balance sheet')}</b> zeigt einen Zeitpunkt, die <b>{L('Erfolgsrechnung', 'Income statement')}</b> einen Zeitraum. Ihr Ergebnis verbindet beide.</p>
        </>, <>
          <p>In Reeve a report is its own type: <code>REPORT</code> with a period and a subtype. The figures form a tree, a value sits under <code>v</code>, the order under <code>_o</code>.</p>
          <p>Only entries that are already on the blockchain count here. That way anyone outside can check the figures.</p>
          <p>The <b>balance sheet</b> shows a point in time, the <b>income statement</b> a period. Its result connects the two.</p>
        </>)}
      </Aside>}>
      <div className="head sub"><h2>{L('Bilanz', 'Balance sheet')}</h2>{pub('BALANCE_SHEET', L('Bilanz', 'Balance sheet'))}</div>
      <div className="stmt"><Side title={L('Aktiven', 'Assets')} rows={r.aktiv} total={r.sumAktiv} /><Side title={L('Passiven', 'Liabilities and equity')} rows={r.passiv} extra={[loss ? L('Verlust', 'Loss') : L('Gewinn', 'Profit'), r.result]} total={r.sumPassiv + r.result} /></div>
      <div className="head sub"><h2>{L('Erfolgsrechnung', 'Income statement')}</h2>{pub('INCOME_STATEMENT', L('Erfolgsrechnung', 'Income statement'))}</div>
      <div className="stmt"><Side title={L('Aufwand', 'Expenses')} rows={r.aufwand} extra={loss ? undefined : [L('Gewinn', 'Profit'), r.result]} total={r.sumAufwand + Math.max(0, r.result)} /><Side title={L('Ertrag', 'Revenue')} rows={r.ertrag} extra={loss ? [L('Verlust', 'Loss'), -r.result] : undefined} total={r.sumErtrag + Math.max(0, -r.result)} /></div>
    </Page>
  )
}
