import { approve, money, release, status } from '../engine.ts'
import { L } from '../i18n.ts'
import type { Tx } from '../engine.ts'
import { Aside, Empty, Page, day, useApp } from '../ui.tsx'
import type { Role } from '../ui.tsx'

export function Freigeben() {
  const { s, set, role, setRole, say, go } = useApp()
  const first = s.txs.filter((t) => status(t) === 'APPROVE'), second = s.txs.filter((t) => status(t) === 'PUBLISH')
  const block = (title: string, what: string, who: Role, whoName: string, list: Tx[], run: typeof approve, verb: string, done: string) => (
    <section>
      <div className="head sub"><div><h2>{title}</h2><p>{what}</p></div>
        {role === who
          ? list.length > 1 && <button className="second" onClick={() => { set((x) => run(x, list.map((t) => t.id))); say(L(`${list.length} Buchungen sind ${done}.`, `${list.length} entries are ${done}.`)) }}>{L(`Alle ${list.length} freigeben`, `Approve all ${list.length}`)}</button>
          : list.length > 0 && <button className="second" onClick={() => setRole(who)}>{L(`Zur ${whoName} wechseln`, `Switch to ${whoName}`)}</button>}
      </div>
      {!list.length ? <Empty>{L('Hier wartet gerade keine Buchung.', 'No entry is waiting here.')}</Empty> :
        <div className="scroll"><table>
          <thead><tr><th>{L('Beleg', 'Voucher')}</th><th>{L('Datum', 'Date')}</th><th>{L('Text', 'Text')}</th><th>{L('Gegenpartei', 'Counterparty')}</th><th className="r">CHF</th><th><span className="vh">{L('Aktion', 'Action')}</span></th></tr></thead>
          <tbody>{list.map((t) => <tr key={t.id}><td>{t.voucher.number}</td><td>{day(t.voucher.date)}</td><td>{L(t.voucher.text)}</td><td>{L(t.voucher.party) || L('keine', 'none')}</td><td className="r">{money(t.items.filter((i) => i.status === 'OK').reduce((a, i) => a + i.lcy, 0))}</td>
            <td className="r"><button className="second" disabled={role !== who} aria-label={`${verb}: ${t.voucher.number}`} onClick={() => { set((x) => run(x, [t.id])); say(L(`${t.voucher.number} ist ${done}.`, `${t.voucher.number} is ${done}.`)) }}>{verb}</button></td></tr>)}</tbody>
        </table></div>}
    </section>
  )
  return (
    <Page title={L('Buchungen freigeben', 'Approve entries')} lead={L('Zwei Freigaben, zwei Personen. Was auf der Blockchain steht, lässt sich nicht mehr löschen.', 'Two approvals, two people. What is on the blockchain can no longer be deleted.')}
      action={<button className="primary" onClick={() => go('veroeffentlichen')}>{L('Weiter zum Senden', 'Continue to publishing')}</button>}
      aside={<Aside title={L('Vier Augen', 'Four eyes')} src={[['TransactionEntity.java', 'accounting_reporting_core/src/main/java/org/cardanofoundation/lob/app/accounting_reporting_core/domain/entity/TransactionEntity.java'], ['OverallStatusTransactionEntityListener.java', 'accounting_reporting_core/src/main/java/org/cardanofoundation/lob/app/accounting_reporting_core/domain/entity/OverallStatusTransactionEntityListener.java']]}>
        {L(<>
          <p>In Reeve hat jede Buchung zwei Schalter: <code>transactionApproved</code> und <code>ledgerDispatchApproved</code>. Versendet wird nur, wenn beide auf wahr stehen und kein Fehler offen ist.</p>
        <p>Die Aufteilung auf Buchhaltung und Finanzleitung ist hier zum Üben gewählt. Deine Rolle wechselst du in der Navigation, auf dem Handy ganz oben.</p>
        <p>Ab der ersten Freigabe übernimmt ein neuer Import keine Änderungen aus dem ERP mehr.</p>
        </>, <>
          <p>In Reeve every entry has two switches: <code>transactionApproved</code> and <code>ledgerDispatchApproved</code>. It is only sent when both are true and no error is open.</p>
          <p>Splitting them between accounting and the finance lead is a choice made here for practice. You switch your role in the navigation, at the very top on a phone.</p>
          <p>From the first approval on, a new import no longer takes changes from the ERP.</p>
        </>)}
      </Aside>}>
      {block(L('Fachliche Freigabe', 'Accounting approval'), L('Stimmt die Buchung inhaltlich?', 'Is the entry correct?'), 'buchhaltung', L('Buchhaltung'), first, approve, L('Freigeben'), L('fachlich freigegeben', 'approved by accounting'))}
      {block(L('Freigabe zur Veröffentlichung', 'Approval for publishing'), L('Darf sie öffentlich und für immer sichtbar sein?', 'May it be public and visible forever?'), 'leitung', L('Finanzleitung'), second, release, L('Freigeben'), L('zur Veröffentlichung freigegeben', 'approved for publishing'))}
    </Page>
  )
}
