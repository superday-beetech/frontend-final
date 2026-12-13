export type AccountingTab = 'journals' | 'trial-balance' | 'settings'

export interface ChartAccount {
  id: number
  code: string
  name: string
  account_type: string
  normal_balance: 'debit' | 'credit'
  parent_id: number | null
  is_system: number
  allow_posting: number
  is_active: number
}

export interface AccountMapping {
  id: number
  mapping_key: string
  organization_unit_id: number
  account_id: number
  account_code: string
  account_name: string
}

export interface JournalEntry {
  id: number
  journal_number: string
  journal_date: string
  description: string
  source_type: string
  source_id: number
  source_number: string
  journal_code: string
  total_debit: string | number
  total_credit: string | number
}

export interface JournalLine {
  id: number
  line_number: number
  account_id: number
  account_code: string
  account_name: string
  description: string | null
  debit: string | number
  credit: string | number
  partner_type: string | null
  partner_id: number | null
}

export interface JournalDetail extends JournalEntry {
  lines: JournalLine[]
}

export interface TrialBalanceRow {
  account_id: number
  code: string
  name: string
  account_type: string
  normal_balance: string
  opening_debit: string | number
  opening_credit: string | number
  period_debit: string | number
  period_credit: string | number
  closing_net: string | number
  closing_debit: string | number
  closing_credit: string | number
}

export interface GeneralLedgerResult {
  account_id: number
  date_from: string
  date_to: string
  opening_balance: string | number
  closing_balance: string | number
  items: Array<{
    journal_date: string
    journal_number: string
    journal_description: string
    line_number: number
    description: string | null
    debit: string | number
    credit: string | number
    running_balance: string | number
  }>
}
