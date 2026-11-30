import test from 'node:test'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import * as E from '../src/engine.ts'
import { seed } from '../src/seed.ts'

const tx = (s: E.State, n: string) => s.txs.find((t) => t.voucher.number === n)!

test('IDs sind SHA3-256 über die Werte, die Reeves Code verwendet', () => {
  const ref = (x: string) => createHash('sha3-256').update(x).digest('hex')
  assert.equal(E.orgId('CH', 'CHE-184477354'), ref('CH::CHE-184477354'))
  const t = tx(seed(), 'B-1002')
  assert.equal(t.id, ref(`${E.ORG.id}::B-1002`))
  assert.equal(t.items[1].id, ref(`${t.id}::2`))
})
test('MWST wird herausgerechnet und geht auf, auch in Fremdwährung', () => {
  for (const [gross, rate] of [[108100, 1], [9999, 0.94], [1, 0.42], [33333, 0.937]] as const) {
    const l = E.buildLines({ type: 'VendorBill', debit: '6570', credit: '2000', gross, rate, vat: 8.1, costCenter: '' })
    assert.equal(l.reduce((a, x) => a + x.fcy, 0), gross)
    assert.equal(l.reduce((a, x) => a + x.lcy, 0), E.toLcy(gross, rate))
  }
})
test('Dezimalzahlen und Beträge', () => {
  assert.deepEqual([0, 5, 50, 100, 1000, 123456, -50].map(E.dec), ['0', '0.05', '0.5', '1', '10', '1234.56', '-0.5'])
  assert.deepEqual(["1'200.50", '1200,5', '7', '', 'abc', '1.234', '-5'].map(E.parseMoney), [120050, 120050, 700, null, null, null, null])
  assert.equal(E.money(123456789), '1’234’567.89')
})
test('Startdaten decken alle Stationen ab', () => {
  const s = seed()
  assert.equal(E.dispatchStatus(s, tx(s, 'B-1001')), 'FINALIZED')
  assert.deepEqual(['B-1004', 'B-1005', 'B-1006', 'B-1007'].map((n) => E.status(tx(s, n))), ['PUBLISH', 'APPROVE', 'PENDING', 'INVALID'])
  assert.equal(E.pendingImport(s).length, 2)
})
test('Fehlender Ereigniscode wird nach Ergänzung neu geprüft', () => {
  const s = seed(), v = tx(s, 'B-1006').violations
  assert.deepEqual(v.map((x) => x.code), ['EVENT_DATA_NOT_FOUND'])
  assert.equal(E.status(tx(E.addEvent(s, v[0].detail!, 'Anlage auf Rechnung'), 'B-1006')), 'APPROVE')
})
test('Konto auf sich selbst und gleiche Zeilen', () => {
  const v = structuredClone(tx(seed(), 'B-1005').voucher)
  v.lines = [{ ...v.lines[0], credit: v.lines[0].debit }]
  assert.deepEqual(E.runPipeline(v, {}, 'b').violations.map((x) => x.code), ['ALL_TX_ITEMS_ERASED'])
  const w = structuredClone(tx(seed(), 'B-1005').voucher)
  w.lines = [w.lines[0], { ...w.lines[0], no: 2 }]
  const r = E.runPipeline(w, seed().events, 'b')
  assert.deepEqual(r.items.map((i) => i.status), ['OK', 'ERASED_SUM_APPLIED'])
  assert.equal(r.items[0].lcy, w.lines[0].lcy * 2)
})
test('Ohne beide Freigaben geht nichts auf die Kette', () => {
  const s = seed(), id = tx(s, 'B-1005').id
  assert.equal(E.publish(s), s)
  assert.equal(E.publish(E.approve(s, [id])).blocks.length, s.blocks.length)
  assert.equal(tx(E.release(s, [id]), 'B-1005').released, false)
})
test('Kontonummern gelangen nicht in die Metadaten', () => {
  const s = seed(), body = s.blocks[0].body
  for (const a of E.ACCOUNTS) assert.ok(!body.includes(`"${a.code}"`), a.code)
  assert.ok(body.includes('"event"'))
})
test('Endgültigkeit, Rollback und erneuter Versand', () => {
  let s = seed(); const id = tx(s, 'B-1004').id
  s = E.publish(E.release(s, [id]))
  assert.equal(E.dispatchStatus(s, tx(s, 'B-1004')), 'DISPATCHED')
  const r = E.rollback(s)
  assert.equal(E.dispatchStatus(r, tx(r, 'B-1004')), 'RETRYING')
  assert.equal(E.dispatchStatus(E.publish(r), tx(E.publish(r), 'B-1004')), 'DISPATCHED')
  assert.equal(E.dispatchStatus(E.advance(s, 30), tx(s, 'B-1004')), 'COMPLETED')
  const f = E.advance(s, 2160)
  assert.equal(E.dispatchStatus(f, tx(f, 'B-1004')), 'FINALIZED')
  assert.equal(E.rollback(f), f)
})
test('Änderung im ERP nach der Veröffentlichung fällt im Abgleich auf', () => {
  const s = seed()
  s.vouchers = s.vouchers.map((v) => (v.number === 'B-1002' ? { ...v, lines: v.lines.map((l) => ({ ...l, lcy: l.lcy + 100 })) } : v))
  const after = E.importVouchers(s), r = E.reconcile(after)
  assert.equal(r.find((x) => x.number === 'B-1002')!.source, 'MISMATCH')
  assert.equal(r.find((x) => x.number === 'B-1001')!.source, 'OK')
  assert.equal(r.find((x) => x.number === 'B-1002')!.sink, 'OK')
})
test('Manipulierter Block bricht alle folgenden', () => {
  let s = seed(); s = E.publishReport(E.publishReport(s, 'BALANCE_SHEET'), 'INCOME_STATEMENT')
  assert.ok(E.checkChain(s.blocks).every((b) => b.ok))
  const bad = s.blocks.map((b, i) => (i === 0 ? { ...b, body: b.body.replace('50000', '90000') } : b))
  assert.deepEqual(E.checkChain(bad).map((b) => b.ok), [false, false, false])
})
test('Bilanz geht immer auf', () => {
  for (const vs of [seed().vouchers, E.onChainVouchers(seed())]) {
    const b = E.statements(vs)
    assert.equal(b.sumAktiv, b.sumPassiv + b.result)
  }
})
