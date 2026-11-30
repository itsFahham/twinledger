import { ACCOUNTS, HEIGHT0, advance, approve, buildLines, importVouchers, publish, release } from './engine.ts'
import type { EventMap, State, TxType, Voucher } from './engine.ts'

const ref = (c: string) => ACCOUNTS.find((a) => a.code === c)!.ref
const PAIRS: [string, string, string][] = [
  ['1020', '2800', 'Kapitaleinlage'], ['6570', '2000', 'Informatik auf Rechnung'], ['1170', '2000', 'Vorsteuer auf Rechnung'],
  ['6000', '2000', 'Miete auf Rechnung'], ['2000', '1020', 'Rechnung bezahlt'], ['1100', '3400', 'Leistung verrechnet'],
  ['1100', '2200', 'MWST verrechnet'], ['1020', '1100', 'Zahlungseingang'], ['6640', '1020', 'Spesen ausbezahlt'],
  ['1170', '1020', 'Vorsteuer bar'], ['5000', '1020', 'Lohn ausbezahlt'],
]
const events: EventMap = Object.fromEntries(PAIRS.map(([d, c, n]) => [ref(d) + ref(c), n]))

const mk = (n: number, type: TxType, date: string, text: string, party: string, document: string, debit: string, credit: string, gross: number, vat = 0, currency = 'CHF', rate = 1, costCenter = '7000'): Voucher =>
  ({ number: `B-${n}`, type, date, text, party, document, currency, rate, lines: buildLines({ type, debit, credit, gross: Math.round(gross * 100), rate, vat, costCenter }) })

export function seed(): State {
  let s: State = { v: 1, vouchers: [], txs: [], events, blocks: [], tip: HEIGHT0, batchNo: 0 }
  s = { ...s, vouchers: [
    mk(1001, 'Journal', '2026-11-02', 'Gründungskapital eingezahlt', 'Mitglieder', 'GV-2026', '1020', '2800', 50000),
    mk(1002, 'VendorBill', '2026-11-04', 'Hosting November', 'Serverraum AG', 'R-8841', '6570', '2000', 1297.2, 8.1, 'CHF', 1, '7100'),
    mk(1003, 'CustomerInvoice', '2026-11-06', 'Workshop Smart Contracts', 'Werkhof Nord', 'F-0001', '1100', '3400', 8648, 8.1),
  ] }
  s = advance(publish(release(approve(importVouchers(s), s0(importVouchers(s))), s0(importVouchers(s)))), 2400)
  s = { ...s, vouchers: [...s.vouchers,
    mk(1004, 'CustomerPayment', '2026-11-16', 'Werkhof Nord zahlt F-0001', 'Werkhof Nord', 'BA-311', '1020', '1100', 8648),
    mk(1005, 'VendorPayment', '2026-11-18', 'Hosting bezahlt', 'Serverraum AG', 'BA-312', '2000', '1020', 1297.2),
    mk(1006, 'VendorBill', '2026-11-19', 'Zwei Laptops', 'Computerladen Wipkingen', 'R-20077', '1520', '2000', 4324, 8.1, 'CHF', 1, '7100'),
    mk(1007, 'ExpenseReport', '2026-11-20', 'Zugbillett Bern', 'Team', '', '6640', '1020', 102),
  ] }
  s = importVouchers(s)
  const id = (n: string) => s.txs.find((t) => t.voucher.number === n)!.id
  s = approve(s, [id('B-1004')])
  return { ...s, vouchers: [...s.vouchers,
    mk(1008, 'VendorBill', '2026-11-25', 'Designlizenz', 'Atelier Lyon', 'R-552', '6570', '2000', 480, 0, 'EUR', 0.94, '7100'),
    mk(1009, 'Journal', '2026-11-27', 'Löhne November', 'Team', 'L-11', '5000', '1020', 12400),
  ] }
}
const s0 = (s: State) => s.txs.map((t) => t.id)
