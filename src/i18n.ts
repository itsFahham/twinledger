import type { ReactNode } from 'react'

export type Lang = 'de' | 'en'
const KEY = 'twinledger.lang'
const first = (): Lang => {
  const q = new URLSearchParams(location.search).get('lang') ?? localStorage.getItem(KEY)
  if (q === 'de' || q === 'en') return q
  return navigator.language.startsWith('de') ? 'de' : 'en'
}
let current = first()
export const lang = () => current
export function setLang(l: Lang) { current = l; localStorage.setItem(KEY, l) }

/** Feste Begriffe und Beispieldaten. Sätze stehen zweisprachig direkt an der Stelle, wo sie gebraucht werden. */
const EN: Record<string, string> = {
  // Navigation und Rollen
  Buchen: 'Book', Prüfen: 'Check', Freigeben: 'Approve', Senden: 'Publish', Abgleich: 'Reconcile', Konten: 'Accounts', Berichte: 'Reports',
  Buchhaltung: 'Accounting', Finanzleitung: 'Finance lead', Leitung: 'Finance',
  // Konten, Kostenstellen, Geschäftsfälle
  Bank: 'Bank', Forderungen: 'Receivables', Vorsteuer: 'Input VAT', Büromaschinen: 'Office equipment', Verbindlichkeiten: 'Payables',
  'Geschuldete MWST': 'VAT payable', Kapital: 'Equity', Dienstleistungsertrag: 'Service revenue', Löhne: 'Salaries', Miete: 'Rent', Informatik: 'IT costs', Spesen: 'Expenses',
  Verwaltung: 'Administration', Entwicklung: 'Development',
  Lieferantenrechnung: 'Vendor bill', 'Zahlung an Lieferant': 'Vendor payment', Kundenrechnung: 'Customer invoice', 'Zahlung von Kunde': 'Customer payment', Spesenabrechnung: 'Expense report', Journalbuchung: 'Journal entry',
  // Ereignisse
  Kapitaleinlage: 'Capital contribution', 'Informatik auf Rechnung': 'IT costs on account', 'Vorsteuer auf Rechnung': 'Input VAT on account', 'Miete auf Rechnung': 'Rent on account',
  'Rechnung bezahlt': 'Bill paid', 'Leistung verrechnet': 'Service invoiced', 'MWST verrechnet': 'VAT invoiced', Zahlungseingang: 'Payment received', 'Spesen ausbezahlt': 'Expenses paid', 'Vorsteuer bar': 'Input VAT paid', 'Lohn ausbezahlt': 'Salary paid',
  // Beispielbelege
  'Gründungskapital eingezahlt': 'Founding capital paid in', 'Hosting November': 'Hosting November', 'Workshop Smart Contracts': 'Smart contract workshop', 'Werkhof Nord zahlt F-0001': 'Werkhof Nord pays F-0001',
  'Hosting bezahlt': 'Hosting paid', 'Zwei Laptops': 'Two laptops', 'Zugbillett Bern': 'Train ticket to Bern', Designlizenz: 'Design license', 'Löhne November': 'Salaries November', Mitglieder: 'Members',
  // Prüfschritte
  Pflichtfelder: 'Required fields', 'Datum und Wechselkurs sind vorhanden.': 'The date and the exchange rate are present.',
  'Nullzeilen streichen': 'Drop zero lines', 'Zeilen ohne Betrag fallen weg.': 'Lines without an amount are removed.',
  'Beträge prüfen': 'Check amounts', 'Jede Zeile hat einen Betrag in ihrer Währung.': 'Every line has an amount in its currency.',
  Übersetzen: 'Convert', 'Konten, Währung und Kostenstelle werden in gemeinsame Codes übersetzt.': 'Accounts, currency and cost center are converted to shared codes.',
  Zusammenfassen: 'Collapse', 'Buchungen eines Kontos auf sich selbst fallen weg, gleiche Zeilen werden summiert.': 'Lines from an account to itself are removed, identical lines are summed.',
  Schlussprüfung: 'Final check', 'Soll, Haben und Beleg sind da, es bleibt mindestens eine Zeile.': 'Debit, credit and document are present, and at least one line is left.',
  'Pflichtfelder, zweites Mal': 'Required fields, second pass', 'Das Ergebnis wird noch einmal wie am Anfang geprüft.': 'The result goes through the first check again.',
  Nullbetrag: 'zero amount', 'Konto auf sich selbst': 'account to itself', 'in gleicher Zeile summiert': 'summed into an identical line',
  // Status und Fehler
  'Fehler im Beleg': 'Error in the voucher', 'Zuordnung fehlt': 'Mapping missing', 'Bereit zur Prüfung': 'Ready for approval', 'Fachlich freigegeben': 'Approved by accounting', 'Voll freigegeben': 'Fully approved',
  'Die Belegnummer fehlt.': 'The document number is missing.', 'Der Betrag in der Belegwährung ist null.': 'The amount in the document currency is zero.', 'Der Betrag in Franken ist null.': 'The amount in francs is zero.',
  'Das Sollkonto fehlt.': 'The debit account is missing.', 'Das Habenkonto fehlt.': 'The credit account is missing.', 'Dieses Konto steht nicht im Kontenplan.': 'This account is not in the chart of accounts.',
  'Für dieses Kontenpaar gibt es noch keinen Ereigniscode.': 'There is no event code for this pair of accounts yet.', 'Diese Kostenstelle ist unbekannt.': 'This cost center is unknown.', 'Diese Währung ist unbekannt.': 'This currency is unknown.',
  'Nach der Bereinigung bleibt keine Zeile übrig.': 'No line is left after clean-up.', 'Das Datum fehlt.': 'The date is missing.', 'Der Wechselkurs muss grösser als null sein.': 'The exchange rate must be greater than zero.',
  'Fehler im Buchhaltungsprogramm': 'Error in the accounting software', 'Fehlt in den Stammdaten von Reeve': 'Missing in the Reeve master data',
  'Buchungszeilen weichen ab': 'Lines differ',
}
const FIELDS: Record<string, [string, string]> = { date: ['Datum', 'Date'], document: ['Beleg', 'Document'], party: ['Gegenpartei', 'Counterparty'], currency: ['Währung', 'Currency'], rate: ['Kurs', 'Rate'], type: ['Art', 'Type'], Betrag: ['Betrag', 'Amount'] }
export const diffText = (d: string) => { const m = /^(\w+): (.*)$/.exec(d), f = m && FIELDS[m[1]]; return f ? `${L(...f)}: ${m![2]}` : L(d) }

export function L(de: string, en?: string): string
export function L(de: ReactNode, en: ReactNode): ReactNode
export function L(de: ReactNode, en?: ReactNode): ReactNode {
  if (current === 'de') return de
  return en ?? (typeof de === 'string' ? EN[de] ?? de : de)
}
