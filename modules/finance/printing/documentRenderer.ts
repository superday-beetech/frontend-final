import type { PrintDocumentData, PrintOutput } from '@/modules/templates/types/print'

const escapeHtml = (input: unknown): string =>
  String(input ?? '—').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character)

const displayValue = (input: unknown): string =>
  input === null || input === undefined || input === '' ? '—' : String(input)

const safeAlignment = (alignment?: string): 'left' | 'center' | 'right' =>
  alignment === 'center' || alignment === 'right' ? alignment : 'left'

function renderModuleDocument(
  document: PrintDocumentData,
  moduleName: string,
  detailHeading: string,
  signatories: [string, string],
): PrintOutput {
  const columns = document.columns
  const columnHeaders = columns
    .map((column) => `<th style="text-align:${safeAlignment(column.align)}">${escapeHtml(column.label)}</th>`)
    .join('')

  const tableRows = document.rows
    .map((row) => `<tr>${columns
      .map((column) => `<td style="text-align:${safeAlignment(column.align)}">${escapeHtml(displayValue(row[column.key]))}</td>`)
      .join('')}</tr>`)
    .join('')

  const metadata = (document.metadata ?? [])
    .filter((item) => item.value !== null && item.value !== undefined && item.value !== '')
    .map((item) => `<div class="meta"><small>${escapeHtml(item.label)}</small><strong>${escapeHtml(item.value)}</strong></div>`)
    .join('')

  const party = document.partyName
    ? `<section class="party"><small>${escapeHtml(document.partyLabel ?? 'Pihak terkait')}</small><strong>${escapeHtml(document.partyName)}</strong>${(document.partyDetails ?? []).map((detail) => `<div>${escapeHtml(detail)}</div>`).join('')}</section>`
    : ''

  const totals = (document.totals ?? [])
    .map((item) => `<div class="total"><span>${escapeHtml(item.label)}</span><strong>${escapeHtml(item.value)}</strong></div>`)
    .join('')

  const emptyRow = `<tr><td class="empty" colspan="${Math.max(columns.length, 1)}">Tidak ada rincian.</td></tr>`
  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(document.title)} · ${escapeHtml(document.number)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #172033; font: 10pt/1.5 Inter, "Segoe UI", Arial, sans-serif; }
    .brand { margin-bottom: 22px; padding-bottom: 12px; border-bottom: 2px solid #1e293b; color: #64748b; font-size: 9pt; }
    .brand strong { display: block; margin-bottom: 2px; color: #0f172a; font-size: 13pt; letter-spacing: .02em; }
    header { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; }
    h1 { margin: 0; color: #0f172a; font-size: 21pt; line-height: 1.2; letter-spacing: -.025em; }
    .number { margin-top: 5px; color: #64748b; font-weight: 600; }
    .status { text-align: right; color: #334155; }
    .meta-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 22px 0 16px; }
    .meta { min-width: 0; padding: 9px 11px; border: 1px solid #e2e8f0; border-radius: 7px; background: #f8fafc; }
    .meta small, .party small { display: block; margin-bottom: 3px; color: #64748b; font-size: 8pt; }
    .meta strong { overflow-wrap: anywhere; }
    .party { margin: 16px 0; padding: 12px 14px; border-left: 3px solid #64748b; background: #f8fafc; }
    .party strong { display: block; margin-bottom: 3px; color: #0f172a; }
    h2 { margin: 22px 0 8px; color: #334155; font-size: 10pt; letter-spacing: .08em; text-transform: uppercase; }
    table { width: 100%; margin: 10px 0 0; border-collapse: collapse; font-size: 9pt; }
    th, td { padding: 8px 9px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    th { border-top: 1px solid #cbd5e1; background: #f1f5f9; color: #334155; font-size: 8pt; letter-spacing: .04em; text-transform: uppercase; }
    tbody tr:nth-child(even) { background: #fafbfc; }
    td.empty { padding: 18px; color: #64748b; text-align: center; }
    .totals { width: min(100%, 340px); margin: 16px 0 0 auto; }
    .total { display: flex; justify-content: space-between; gap: 18px; padding: 7px 0; border-bottom: 1px solid #e2e8f0; }
    .total strong { text-align: right; }
    .notes { margin-top: 18px; padding: 12px 14px; border: 1px solid #e2e8f0; border-radius: 7px; white-space: pre-wrap; }
    .sign { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; margin-top: 56px; text-align: center; }
    .sign div { min-height: 46px; padding-top: 7px; border-top: 1px solid #94a3b8; }
    .footer { margin-top: 26px; padding-top: 9px; border-top: 1px solid #cbd5e1; color: #64748b; font-size: 8pt; }
    @media print { thead { display: table-header-group; } tr { break-inside: avoid; } }
  </style>
</head>
<body>
  <div class="brand"><strong>${escapeHtml(document.organizationName ?? 'ACN')}</strong>${escapeHtml(document.organizationAddress ?? moduleName)}</div>
  <header>
    <div><h1>${escapeHtml(document.title)}</h1><div class="number">${escapeHtml(document.number)}</div></div>
    <div class="status"><strong>${escapeHtml(document.status ?? 'Dokumen')}</strong><div>${escapeHtml(document.date ?? '—')}</div></div>
  </header>
  <div class="meta-grid">${metadata}</div>
  ${party}
  <h2>${escapeHtml(detailHeading)}</h2>
  <table><thead><tr>${columnHeaders}</tr></thead><tbody>${tableRows || emptyRow}</tbody></table>
  ${totals ? `<section class="totals">${totals}</section>` : ''}
  ${document.notes ? `<section class="notes"><strong>Catatan</strong><div>${escapeHtml(document.notes)}</div></section>` : ''}
  <section class="sign"><div>${escapeHtml(signatories[0])}</div><div>${escapeHtml(signatories[1])}</div></section>
  <div class="footer">${escapeHtml(document.footer ?? 'Dicetak dari ACN ERP.')}</div>
</body>
</html>`

  const paperWidth = 80
  const toAscii = (input: unknown): string =>
    String(input ?? '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\x20-\x7E]/g, '?')

  const lines = [
    '\x1B@',
    '\x1B2',
    document.title.toUpperCase(),
    '-'.repeat(paperWidth),
    'Nomor: ' + document.number,
    'Tanggal: ' + (document.date ?? '-'),
    'Status: ' + (document.status ?? '-'),
  ]

  if (document.partyName) lines.push((document.partyLabel ?? 'Pihak') + ': ' + document.partyName)
  for (const item of document.metadata ?? []) {
    if (item.value !== null && item.value !== undefined && item.value !== '') {
      lines.push(item.label + ': ' + item.value)
    }
  }

  lines.push('-'.repeat(paperWidth), detailHeading.toUpperCase())
  lines.push(columns.map((column) => column.label).join(' | '), '-'.repeat(paperWidth))
  for (const row of document.rows) {
    lines.push(columns.map((column) => toAscii(row[column.key] ?? '-')).join(' | '))
  }
  lines.push('-'.repeat(paperWidth))
  for (const item of document.totals ?? []) lines.push(item.label + ': ' + item.value)
  if (document.notes) lines.push('CATATAN', document.notes)
  lines.push(
    '-'.repeat(paperWidth),
    signatories[0] + ': __________________',
    signatories[1] + ': __________________',
    document.footer ?? 'Dicetak dari ACN ERP.',
    '\f',
  )

  return {
    html,
    rawText: lines.map((line) => toAscii(line).slice(0, paperWidth)).join('\r\n'),
  }
}

export function renderFinanceDocument(document: PrintDocumentData): PrintOutput {
  return renderModuleDocument(
    document,
    'Dokumen keuangan ACN',
    'Rincian penerimaan, pengeluaran, atau pemindahbukuan',
    ['Dibuat oleh', 'Diperiksa / Disahkan'],
  )
}
