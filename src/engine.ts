// Buchhaltungskern nach dem Vorbild von cf-reeve-platform. Beträge sind ganze Rappen, damit nie gerundet wird.
import { sha3_256 } from '@noble/hashes/sha3.js'
import { blake2b } from '@noble/hashes/blake2.js'

const utf8 = (s: string) => new TextEncoder().encode(s)
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
export const sha3 = (s: string) => hex(sha3_256(utf8(s)))
export const blake = (s: string) => hex(blake2b(utf8(s), { dkLen: 32 }))

export type AccountKind = 'aktiv' | 'passiv' | 'aufwand' | 'ertrag'
export type Account = { code: string; name: string; kind: AccountKind; ref: string }

export const ACCOUNTS: Account[] = [
  { code: '1020', name: 'Bank', kind: 'aktiv', ref: '1101' },
  { code: '1100', name: 'Forderungen', kind: 'aktiv', ref: '1102' },
  { code: '1170', name: 'Vorsteuer', kind: 'aktiv', ref: '1170' },
  { code: '1520', name: 'Büromaschinen', kind: 'aktiv', ref: '1520' },
  { code: '2000', name: 'Verbindlichkeiten', kind: 'passiv', ref: '2102' },
  { code: '2200', name: 'Geschuldete MWST', kind: 'passiv', ref: '2200' },
  { code: '2800', name: 'Kapital', kind: 'passiv', ref: '2800' },
  { code: '3400', name: 'Dienstleistungsertrag', kind: 'ertrag', ref: '3400' },
  { code: '5000', name: 'Löhne', kind: 'aufwand', ref: '6310' },
  { code: '6000', name: 'Miete', kind: 'aufwand', ref: '6000' },
  { code: '6570', name: 'Informatik', kind: 'aufwand', ref: '6570' },
  { code: '6640', name: 'Spesen', kind: 'aufwand', ref: '6640' },
]
export const account = (code: string) => ACCOUNTS.find((a) => a.code === code)

export const COST_CENTERS = [
  { code: '7000', name: 'Verwaltung' },
  { code: '7100', name: 'Entwicklung' },
]
export const CURRENCIES: Record<string, { id: string; rate: number }> = {
  CHF: { id: 'ISO_4217:CHF', rate: 1 },
  EUR: { id: 'ISO_4217:EUR', rate: 0.94 },
  ADA: { id: 'ISO_24165:ADA:HWGL1C2CK', rate: 0.42 },
}

export const TYPES = {
  VendorBill: 'Lieferantenrechnung',
  VendorPayment: 'Zahlung an Lieferant',
  CustomerInvoice: 'Kundenrechnung',
  CustomerPayment: 'Zahlung von Kunde',
  ExpenseReport: 'Spesenabrechnung',
  Journal: 'Journalbuchung',
} as const
export type TxType = keyof typeof TYPES

export const PRESETS: Record<TxType, { debit: string; credit: string; vat: 'in' | 'out' | null }> = {
  VendorBill: { debit: '6570', credit: '2000', vat: 'in' },
  VendorPayment: { debit: '2000', credit: '1020', vat: null },
  CustomerInvoice: { debit: '1100', credit: '3400', vat: 'out' },
  CustomerPayment: { debit: '1020', credit: '1100', vat: null },
  ExpenseReport: { debit: '6640', credit: '1020', vat: 'in' },
  Journal: { debit: '1020', credit: '2800', vat: null },
}

export type Line = { no: number; debit: string; credit: string; fcy: number; lcy: number; costCenter: string; vat: string }
/** Ein Beleg, wie er im Buchhaltungsprogramm (ERP) steht. */
export type Voucher = {
  number: string; type: TxType; date: string; text: string; party: string
  document: string; currency: string; rate: number; lines: Line[]
}

export type Source = 'ERP' | 'LOB'
export type Code =
  | 'DOCUMENT_MUST_BE_PRESENT' | 'AMOUNT_FCY_IS_ZERO' | 'AMOUNT_LCY_IS_ZERO' | 'ACCOUNT_CODE_DEBIT_IS_EMPTY'
  | 'ACCOUNT_CODE_CREDIT_IS_EMPTY' | 'CHART_OF_ACCOUNT_NOT_FOUND' | 'EVENT_DATA_NOT_FOUND'
  | 'COST_CENTER_DATA_NOT_FOUND' | 'CURRENCY_DATA_NOT_FOUND' | 'ALL_TX_ITEMS_ERASED' | 'ENTRY_DATE_MUST_BE_PRESENT'
  | 'FX_RATE_MUST_BE_GREATER_THAN_ZERO'
export type Violation = { code: Code; source: Source; line?: number; detail?: string; step: StepId }

export const STEPS = [
  { id: 'sanity', name: 'Pflichtfelder', what: 'Datum und Wechselkurs sind vorhanden.' },
  { id: 'preClean', name: 'Nullzeilen streichen', what: 'Zeilen ohne Betrag fallen weg.' },
  { id: 'preValid', name: 'Beträge prüfen', what: 'Jede Zeile hat einen Betrag in ihrer Währung.' },
  { id: 'convert', name: 'Übersetzen', what: 'Konten, Währung und Kostenstelle werden in gemeinsame Codes übersetzt.' },
  { id: 'postClean', name: 'Zusammenfassen', what: 'Buchungen eines Kontos auf sich selbst fallen weg, gleiche Zeilen werden summiert.' },
  { id: 'postValid', name: 'Schlussprüfung', what: 'Soll, Haben und Beleg sind da, es bleibt mindestens eine Zeile.' },
  { id: 'sanity2', name: 'Pflichtfelder, zweites Mal', what: 'Das Ergebnis wird noch einmal wie am Anfang geprüft.' },
] as const
export type StepId = (typeof STEPS)[number]['id']

export type ItemStatus = 'OK' | 'ERASED_ZERO_BALANCE' | 'ERASED_SELF_PAYMENT' | 'ERASED_SUM_APPLIED'
export type Item = Line & { id: string; status: ItemStatus; event?: { code: string; name: string } }
export type Dispatch = 'NOT_DISPATCHED' | 'DISPATCHED' | 'COMPLETED' | 'FINALIZED' | 'RETRYING'
export type Tx = {
  id: string; batchId: string; voucher: Voucher; items: Item[]; violations: Violation[]
  approved: boolean; released: boolean; txHash?: string; retrying?: boolean
}
export type EventMap = Record<string, string>
export type Block = { height: number; slot: number; prev: string; hash: string; txHash: string; metadata: Metadata; body: string }
export type Metadata = { '1447': Record<string, unknown> & { type: string; data: unknown } }
export type State = { v: 1; vouchers: Voucher[]; txs: Tx[]; events: EventMap; blocks: Block[]; tip: number; batchNo: number }

export const ORG = (() => {
  const country_code = 'CH', tax_id_number = 'CHE-000000000'
  return { id: orgId(country_code, tax_id_number), name: 'Lerngenossenschaft Limmat', currency_id: 'ISO_4217:CHF', country_code, tax_id_number }
})()
export function orgId(country: string, tax: string) { return sha3(`${country}::${tax}`) }

export const toLcy = (fcy: number, rate: number) => Math.round(fcy * rate)
/** Wie BigDecimals.normaliseString: ohne unnötige Nullen. */
export const dec = (cents: number) => {
  const a = Math.abs(cents), frac = String(a % 100).padStart(2, '0').replace(/0+$/, '')
  return `${cents < 0 ? '-' : ''}${Math.floor(a / 100)}${frac ? `.${frac}` : ''}`
}

/** Aus Bruttobetrag und MWST-Satz werden eine oder zwei Buchungszeilen. */
export function buildLines(p: { type: TxType; debit: string; credit: string; gross: number; rate: number; vat: number; costCenter: string }): Line[] {
  const dir = PRESETS[p.type].vat
  const base = { costCenter: p.costCenter }
  const tax = dir && p.vat > 0 ? Math.round((p.gross * p.vat) / (100 + p.vat)) : 0
  const grossLcy = toLcy(p.gross, p.rate), taxLcy = toLcy(tax, p.rate)
  const lines: Line[] = [{ no: 1, debit: p.debit, credit: p.credit, fcy: p.gross - tax, lcy: grossLcy - taxLcy, vat: tax ? String(p.vat) : '', ...base }]
  if (tax) lines.push({ no: 2, debit: dir === 'in' ? '1170' : p.debit, credit: dir === 'in' ? p.credit : '2200', fcy: tax, lcy: taxLcy, vat: String(p.vat), ...base })
  return lines
}

export function runPipeline(v: Voucher, events: EventMap, batchId: string): Tx {
  const id = sha3(`${ORG.id}::${v.number}`)
  const violations: Violation[] = []
  let items: Item[] = v.lines.map((l) => ({ ...l, id: sha3(`${id}::${l.no}`), status: 'OK' }))
  const add = (step: StepId, code: Code, source: Source, line?: number, detail?: string) => {
    if (!violations.some((x) => x.code === code && x.line === line)) violations.push({ step, code, source, line, detail })
  }
  const live = () => items.filter((i) => i.status === 'OK')
  const sanity = (step: StepId) => {
    if (!v.date) add(step, 'ENTRY_DATE_MUST_BE_PRESENT', 'ERP')
    if (!(v.rate > 0)) add(step, 'FX_RATE_MUST_BE_GREATER_THAN_ZERO', 'ERP')
  }

  sanity('sanity')

  for (const i of live()) if (!i.fcy && !i.lcy) i.status = 'ERASED_ZERO_BALANCE'

  for (const i of live()) {
    if (i.lcy && !i.fcy) add('preValid', 'AMOUNT_FCY_IS_ZERO', 'ERP', i.no)
    if (!i.lcy && i.fcy) add('preValid', 'AMOUNT_LCY_IS_ZERO', 'ERP', i.no)
  }

  if (!CURRENCIES[v.currency]) add('convert', 'CURRENCY_DATA_NOT_FOUND', 'LOB', undefined, v.currency)
  for (const i of live()) {
    if (i.costCenter && !COST_CENTERS.some((c) => c.code === i.costCenter)) add('convert', 'COST_CENTER_DATA_NOT_FOUND', 'LOB', i.no, i.costCenter)
    const d = account(i.debit), c = account(i.credit)
    if (i.debit && !d) add('convert', 'CHART_OF_ACCOUNT_NOT_FOUND', 'LOB', i.no, i.debit)
    if (i.credit && !c) add('convert', 'CHART_OF_ACCOUNT_NOT_FOUND', 'LOB', i.no, i.credit)
    if (d && c) {
      const code = d.ref + c.ref
      if (events[code]) i.event = { code, name: events[code] }
      else if (d.code !== c.code) add('convert', 'EVENT_DATA_NOT_FOUND', 'LOB', i.no, code)
    }
  }

  for (const i of live()) if (i.debit && i.debit === i.credit) i.status = 'ERASED_SELF_PAYMENT'
  if (!violations.length) {
    const seen = new Map<string, Item>()
    for (const i of live()) {
      const key = [i.costCenter, v.document, i.vat, v.currency, v.party, i.event?.code, i.debit, i.credit].join('|')
      const first = seen.get(key)
      if (first) { first.fcy += i.fcy; first.lcy += i.lcy; i.status = 'ERASED_SUM_APPLIED' }
      else seen.set(key, i)
    }
  }

  for (const i of live()) {
    if (!i.debit) add('postValid', 'ACCOUNT_CODE_DEBIT_IS_EMPTY', 'ERP', i.no)
    if (!i.credit) add('postValid', 'ACCOUNT_CODE_CREDIT_IS_EMPTY', 'ERP', i.no)
  }
  if (!v.document.trim()) add('postValid', 'DOCUMENT_MUST_BE_PRESENT', 'ERP')
  if (!live().length) add('postValid', 'ALL_TX_ITEMS_ERASED', 'ERP')

  sanity('sanity2')
  items = [...items]
  return { id, batchId, voucher: structuredClone(v), items, violations, approved: false, released: false }
}

export type Status = 'INVALID' | 'PENDING' | 'APPROVE' | 'PUBLISH' | 'PUBLISHED'
export function status(t: Tx): Status {
  if (t.violations.some((v) => v.source === 'ERP')) return 'INVALID'
  if (t.violations.length) return 'PENDING'
  if (t.released || t.txHash) return 'PUBLISHED'
  return t.approved ? 'PUBLISH' : 'APPROVE'
}
export const isReady = (t: Tx) => status(t) === 'PUBLISHED' && !t.txHash

export function confirmations(s: State, txHash?: string) {
  const b = s.blocks.find((x) => x.txHash === txHash)
  return b ? s.tip - b.height : -1
}
export function dispatchStatus(s: State, t: Tx): Dispatch {
  if (t.retrying && !t.txHash) return 'RETRYING'
  if (!t.txHash) return 'NOT_DISPATCHED'
  const n = confirmations(s, t.txHash)
  return n >= 2160 ? 'FINALIZED' : n >= 30 ? 'COMPLETED' : 'DISPATCHED'
}
export function finality(n: number) {
  return n >= 2160 ? 'FINAL' : n >= 250 ? 'ULTRA_HIGH' : n >= 100 ? 'VERY_HIGH' : n >= 30 ? 'HIGH' : n >= 15 ? 'MEDIUM' : n >= 5 ? 'LOW' : 'VERY_LOW'
}

/** Nur diese Felder verlassen das Haus. Soll- und Habenkonto sind nicht dabei, nur der Ereigniscode. */
export function chainTx(t: Tx) {
  const v = t.voucher
  return {
    id: t.id, number: v.number, batch_id: t.batchId, type: v.type, date: v.date, accounting_period: v.date.slice(0, 7),
    items: t.items.filter((i) => i.status === 'OK').map((i) => ({
      id: i.id, amount: dec(i.fcy), amount_lcy: dec(i.lcy),
      ...(i.event ? { event: i.event } : {}),
      ...(i.costCenter ? { cost_center: { cust_code: i.costCenter, name: COST_CENTERS.find((c) => c.code === i.costCenter)?.name ?? '' } } : {}),
      fx_rate: String(v.rate),
      document: {
        number: v.document, currency: { id: CURRENCIES[v.currency]?.id ?? v.currency, cust_code: v.currency },
        ...(i.vat ? { vat: { cust_code: `CH-${i.vat}`, rate: i.vat } } : {}),
        ...(v.party ? { counterparty: { cust_code: v.party, type: v.type.startsWith('Customer') ? 'CLIENT' : 'VENDOR' } } : {}),
      },
    })),
  }
}
const SLOT0 = 172_000_000
const slotOf = (height: number) => SLOT0 + (height - HEIGHT0) * 20
export const HEIGHT0 = 12_800_000
export function envelope(type: string, rest: Record<string, unknown>, height: number): Metadata {
  return { '1447': { data: undefined, org: ORG, metadata: { creation_slot: slotOf(height), timestamp: new Date(1_790_000_000_000 + (height - HEIGHT0) * 20_000).toISOString(), version: '1.1' }, type, ...rest } }
}
export const blockHash = (b: { height: number; prev: string; body: string }) => blake(`${b.height}|${b.prev}|${b.body}`)

function append(s: State, metadata: Metadata): { state: State; block: Block } {
  const height = s.tip + 1, prev = s.blocks.at(-1)?.hash ?? '0'.repeat(64), body = JSON.stringify(metadata)
  const block: Block = { height, slot: slotOf(height), prev, body, metadata, txHash: blake(body), hash: blockHash({ height, prev, body }) }
  return { state: { ...s, blocks: [...s.blocks, block], tip: height }, block }
}

export function importVouchers(s: State): State {
  const known = new Map(s.txs.map((t) => [t.voucher.number, t]))
  const batchNo = s.batchNo + 1, batchId = sha3(`${ORG.id}::batch::${batchNo}`)
  const txs = s.vouchers.map((v) => {
    const old = known.get(v.number)
    // Freigegebene Buchungen sind eingefroren (TX_VERSION_CONFLICT_TX_NOT_MODIFIABLE).
    if (old && (old.approved || old.txHash || (same(old.voucher, v) && !old.violations.length))) return old
    if (old && same(old.voucher, v)) return runPipeline(v, s.events, old.batchId)
    return runPipeline(v, s.events, batchId)
  })
  return { ...s, txs, batchNo }
}
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
export const pendingImport = (s: State) => s.vouchers.filter((v) => {
  const t = s.txs.find((x) => x.voucher.number === v.number)
  return !t || (!t.approved && !t.txHash && !same(t.voucher, v))
})

export function addEvent(s: State, code: string, name: string): State {
  const events = { ...s.events, [code]: name }
  return { ...s, events, txs: s.txs.map((t) => (t.violations.some((v) => v.source === 'LOB') ? runPipeline(t.voucher, events, t.batchId) : t)) }
}
export function approve(s: State, ids: string[]): State {
  return { ...s, txs: s.txs.map((t) => (ids.includes(t.id) && status(t) === 'APPROVE' ? { ...t, approved: true } : t)) }
}
export function release(s: State, ids: string[]): State {
  return { ...s, txs: s.txs.map((t) => (ids.includes(t.id) && status(t) === 'PUBLISH' ? { ...t, released: true } : t)) }
}
/** Packt so viele Buchungen in eine Transaktion, wie in 16 KB passen. Der Rest wartet auf den nächsten Lauf. */
export const MAX_BYTES = 16_384
export function nextBatch(s: State): Tx[] {
  const out: Tx[] = []
  for (const t of s.txs.filter(isReady)) {
    const size = utf8(JSON.stringify(envelope('INDIVIDUAL_TRANSACTIONS', { data: [...out, t].map(chainTx) }, s.tip + 1))).length
    if (size > MAX_BYTES && out.length) break
    out.push(t)
  }
  return out
}
export function publish(s: State): State {
  const batch = nextBatch(s)
  if (!batch.length) return s
  const { state, block } = append(s, envelope('INDIVIDUAL_TRANSACTIONS', { data: batch.map(chainTx) }, s.tip + 1))
  const ids = new Set(batch.map((t) => t.id))
  return { ...state, txs: s.txs.map((t) => (ids.has(t.id) ? { ...t, txHash: block.txHash, retrying: false } : t)) }
}
export const advance = (s: State, blocks: number): State => ({ ...s, tip: s.tip + blocks })
/** Ein Rollback nimmt den letzten Block weg. Endgültige Blöcke sind davor geschützt. */
export function canRollback(s: State) {
  const b = s.blocks.at(-1)
  return !!b && s.tip - b.height < 2160
}
export function rollback(s: State): State {
  if (!canRollback(s)) return s
  const b = s.blocks.at(-1)!
  return { ...s, tip: b.height - 1, blocks: s.blocks.slice(0, -1), txs: s.txs.map((t) => (t.txHash === b.txHash ? { ...t, txHash: undefined, retrying: true } : t)) }
}

export function checkChain(blocks: Block[]): { height: number; ok: boolean }[] {
  let prev = '0'.repeat(64), broken = false
  return blocks.map((b) => {
    const real = blockHash(b)
    const ok = !broken && b.prev === prev && b.hash === real
    if (!ok) broken = true
    prev = b.hash
    return { height: b.height, ok }
  })
}

export type Rec = { number: string; text: string; source: 'OK' | 'MISMATCH' | 'FEHLT'; sink: 'OK' | 'MISMATCH' | 'FEHLT' | 'WARTET'; diff: string[] }
export function reconcile(s: State): Rec[] {
  const onChain = new Map<string, string>()
  for (const b of s.blocks) {
    const m = JSON.parse(b.body) as Metadata
    if (m['1447'].type === 'INDIVIDUAL_TRANSACTIONS') for (const d of m['1447'].data as { id: string }[]) onChain.set(d.id, JSON.stringify(d))
  }
  return s.txs.filter((t) => t.txHash || t.released).map((t) => {
    const v = s.vouchers.find((x) => x.number === t.voucher.number)
    const diff: string[] = []
    if (v) {
      for (const k of ['date', 'document', 'party', 'currency', 'rate', 'type'] as const) if (v[k] !== t.voucher[k]) diff.push(`${k}: ${t.voucher[k]} → ${v[k]}`)
      const sum = (x: Voucher) => x.lines.reduce((a, l) => a + l.lcy, 0)
      if (sum(v) !== sum(t.voucher)) diff.push(`Betrag: ${money(sum(t.voucher))} → ${money(sum(v))}`)
      else if (!same(v.lines, t.voucher.lines)) diff.push('Buchungszeilen weichen ab')
    }
    const c = onChain.get(t.id)
    const sink = !c ? 'FEHLT' : c !== JSON.stringify(chainTx(t)) ? 'MISMATCH' : dispatchStatus(s, t) === 'FINALIZED' ? 'OK' : 'WARTET'
    return { number: t.voucher.number, text: t.voucher.text, source: !v ? 'FEHLT' : diff.length ? 'MISMATCH' : 'OK', sink, diff }
  })
}

export type Entry = { number: string; text: string; amount: number; contra: string }
export function ledger(lines: { v: Voucher }[]) {
  const m = new Map<string, { debit: Entry[]; credit: Entry[] }>()
  const get = (c: string) => m.get(c) ?? m.set(c, { debit: [], credit: [] }).get(c)!
  for (const { v } of lines) for (const l of v.lines) {
    if (l.debit) get(l.debit).debit.push({ number: v.number, text: v.text, amount: l.lcy, contra: l.credit })
    if (l.credit) get(l.credit).credit.push({ number: v.number, text: v.text, amount: l.lcy, contra: l.debit })
  }
  return m
}
const sumE = (e: Entry[]) => e.reduce((a, x) => a + x.amount, 0)
export function balance(code: string, l: ReturnType<typeof ledger>) {
  const a = account(code), e = l.get(code)
  if (!a || !e) return 0
  const d = sumE(e.debit) - sumE(e.credit)
  return a.kind === 'aktiv' || a.kind === 'aufwand' ? d : -d
}
export function statements(vs: Voucher[]) {
  const l = ledger(vs.map((v) => ({ v })))
  const of = (k: AccountKind) => ACCOUNTS.filter((a) => a.kind === k).map((a) => ({ ...a, value: balance(a.code, l) })).filter((a) => a.value)
  const t = (x: { value: number }[]) => x.reduce((a, b) => a + b.value, 0)
  const aktiv = of('aktiv'), passiv = of('passiv'), aufwand = of('aufwand'), ertrag = of('ertrag')
  return { aktiv, passiv, aufwand, ertrag, sumAktiv: t(aktiv), sumPassiv: t(passiv), sumAufwand: t(aufwand), sumErtrag: t(ertrag), result: t(ertrag) - t(aufwand) }
}
export type ReportKind = 'BALANCE_SHEET' | 'INCOME_STATEMENT'
export function publishReport(s: State, kind: ReportKind): State {
  const st = statements(onChainVouchers(s))
  const sect = (rows: { name: string; value: number }[], o: number) => ({ _o: o, ...Object.fromEntries(rows.map((r, i) => [r.name, { v: dec(r.value), _o: i }])) })
  const data = kind === 'BALANCE_SHEET'
    ? { _o: 0, aktiven: sect(st.aktiv, 0), passiven: sect([...st.passiv, { name: 'Jahresergebnis', value: st.result }], 1) }
    : { _o: 0, ertrag: sect(st.ertrag, 0), aufwand: sect(st.aufwand, 1), ergebnis: { v: dec(st.result), _o: 2 } }
  return append(s, envelope('REPORT', { interval: 'YEARLY', year: '2026', period: 1, subtype: kind, data }, s.tip + 1)).state
}
export const onChainVouchers = (s: State) => s.txs.filter((t) => t.txHash).map((t) => t.voucher)

export function money(c: number) {
  const a = Math.abs(c), int = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+$)/g, '’')
  return `${c < 0 ? '−' : ''}${int}.${String(a % 100).padStart(2, '0')}`
}
/** Liest "1'200.50", "1200,5" oder "1200". Alles andere ist kein Betrag. */
export function parseMoney(s: string): number | null {
  const t = s.trim().replace(/['’\s]/g, '').replace(',', '.')
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(t)) return null
  const [i, f = ''] = t.split('.')
  return Number(i) * 100 + Number(f.padEnd(2, '0'))
}
