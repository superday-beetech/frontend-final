export interface PrintDocumentData {
  title: string
  number: string
  date?: string | null
  status?: string | null
  partyLabel?: string | null
  partyName?: string | null
  partyDetails?: string[]
  organizationName?: string | null
  organizationAddress?: string | null
  metadata?: Array<{ label: string; value: string | number | null | undefined }>
  columns: Array<{ key: string; label: string; align?: 'left' | 'center' | 'right' }>
  rows: Array<Record<string, string | number | null | undefined>>
  totals?: Array<{ label: string; value: string | number }>
  notes?: string | null
  footer?: string | null
}

export interface PrintOutput {
  html: string
  rawText: string
}

export type PrintRenderer = (document: PrintDocumentData) => PrintOutput
