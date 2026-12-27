import { printerConfigurationService, type PrintPurpose } from './printerConfigurationService'

export interface PrintDocument {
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

const escapeHtml = (value: unknown): string => String(value ?? '—').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character] ?? character)

const display = (value: unknown): string => value === null || value === undefined || value === '' ? '—' : String(value)

export function buildPrintDocumentHtml(document: PrintDocument): string {
  const columns = document.columns.map((column) =>
    '<th style="text-align:' + (column.align ?? 'left') + '">' + escapeHtml(column.label) + '</th>',
  ).join('')
  const rows = document.rows.map((row) => '<tr>' + document.columns.map((column) =>
    '<td style="text-align:' + (column.align ?? 'left') + '">' + escapeHtml(display(row[column.key])) + '</td>',
  ).join('') + '</tr>').join('')
  const metadata = (document.metadata ?? []).filter((item) => item.value !== null && item.value !== undefined && item.value !== '')
    .map((item) => '<div class="meta-item"><span>' + escapeHtml(item.label) + '</span><strong>' + escapeHtml(item.value) + '</strong></div>').join('')
  const party = document.partyName
    ? '<section class="party"><div class="eyebrow">' + escapeHtml(document.partyLabel ?? 'Pihak terkait') + '</div><strong>' + escapeHtml(document.partyName) + '</strong>' +
      (document.partyDetails ?? []).map((item) => '<div>' + escapeHtml(item) + '</div>').join('') + '</section>'
    : ''
  const totals = (document.totals ?? []).map((item) =>
    '<div class="total-row"><span>' + escapeHtml(item.label) + '</span><strong>' + escapeHtml(item.value) + '</strong></div>',
  ).join('')
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(document.title)} · ${escapeHtml(document.number)}</title>
<style>
@page{margin:14mm}
*{box-sizing:border-box}body{font:10pt/1.45 Arial,Helvetica,sans-serif;color:#172033;margin:0}
header{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #24364b;padding-bottom:14px;margin-bottom:18px}
.brand{font-size:9pt;color:#526174}.brand strong{display:block;font-size:13pt;color:#172033}
h1{font-size:19pt;margin:0 0 4px}.docno{font-size:10pt;color:#526174}
.eyebrow{font-size:8pt;text-transform:uppercase;letter-spacing:.08em;color:#64748b;margin-bottom:4px}
.status{display:inline-block;border:1px solid #94a3b8;border-radius:4px;padding:3px 8px;font-size:8pt}
.meta{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:16px 0}
.meta-item span{display:block;color:#64748b;font-size:8pt}.meta-item strong{display:block;font-weight:600}
.party{margin:16px 0;padding:10px 12px;background:#f5f7fa;border-left:3px solid #64748b}
table{width:100%;border-collapse:collapse;margin:16px 0;font-size:9pt;table-layout:auto}
th{background:#edf1f5;font-weight:700}th,td{padding:7px 8px;border:1px solid #cbd5e1;vertical-align:top}
.summary{margin:12px 0 0 auto;width:min(100%,320px)}.total-row{display:flex;justify-content:space-between;gap:16px;padding:5px 0;border-bottom:1px solid #e2e8f0}
.notes{margin-top:18px;white-space:pre-wrap}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:48px;margin-top:44px;text-align:center}
.signatures div{border-top:1px solid #64748b;padding-top:6px}.footer{margin-top:24px;padding-top:8px;border-top:1px solid #cbd5e1;color:#64748b;font-size:8pt}
@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}tr{break-inside:avoid}thead{display:table-header-group}}
</style></head><body>
<header><div class="brand"><strong>${escapeHtml(document.organizationName ?? 'ACN')}</strong>${escapeHtml(document.organizationAddress ?? 'Dokumen operasional')}</div>
<div style="text-align:right"><h1>${escapeHtml(document.title)}</h1><div class="docno">${escapeHtml(document.number)}</div><div style="margin-top:6px"><span class="status">${escapeHtml(document.status ?? 'Dokumen')}</span></div></div></header>
<div class="meta"><div class="meta-item"><span>Tanggal</span><strong>${escapeHtml(document.date ?? '—')}</strong></div>${metadata}</div>
${party}
<table><thead><tr>${columns}</tr></thead><tbody>${rows || '<tr><td colspan="' + document.columns.length + '">Tidak ada rincian item.</td></tr>'}</tbody></table>
${totals ? '<section class="summary">' + totals + '</section>' : ''}
${document.notes ? '<section class="notes"><strong>Catatan</strong><div>' + escapeHtml(document.notes) + '</div></section>' : ''}
<section class="signatures"><div>Dibuat / Disiapkan</div><div>Diperiksa / Diterima</div></section>
<div class="footer">${escapeHtml(document.footer ?? 'Dicetak dari ACN ERP. Cetakan ini merupakan representasi data pada saat dokumen dicetak.')}</div>
</body></html>`
}

export function buildDotMatrixText(document: PrintDocument, columns = 80, pageHeightMm = 0): string {
  const width = columns >= 120 ? 132 : 80
  const ascii = (value: unknown): string => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '?')
  const line = (value = '') => ascii(value).slice(0, width)
  const rule = '-'.repeat(width)
  const wrap = (value: unknown, max = width): string[] => {
    const words = ascii(value).split(/\s+/)
    const result: string[] = []
    let current = ''
    for (const word of words) {
      if (!word) continue
      if (word.length > max) {
        if (current) result.push(current)
        for (let i = 0; i < word.length; i += max) result.push(word.slice(i, i + max))
        current = ''
      } else if (!current) current = word
      else if ((current + ' ' + word).length <= max) current += ' ' + word
      else { result.push(current); current = word }
    }
    if (current) result.push(current)
    return result.length ? result : ['']
  }
  const output: string[] = ['\x1B@', '\x1B2']
  if (width >= 120) output.push('\x0F')
  if (pageHeightMm > 0) {
    const linesPerPage = Math.max(1, Math.min(255, Math.round((pageHeightMm / 25.4) * 6)))
    output.push('\x1BC' + String.fromCharCode(linesPerPage))
  }
  output.push('ACN - ' + line(document.title).toUpperCase())
  output.push(rule)
  output.push('Nomor : ' + line(document.number))
  output.push('Tanggal: ' + line(document.date ?? '-'))
  output.push('Status : ' + line(document.status ?? '-'))
  if (document.partyName) {
    output.push(line((document.partyLabel ?? 'Pihak') + ': ' + document.partyName))
    for (const detail of document.partyDetails ?? []) output.push(...wrap(detail))
  }
  for (const item of document.metadata ?? []) {
    if (item.value !== null && item.value !== undefined && item.value !== '') output.push(...wrap(item.label + ': ' + item.value))
  }
  output.push(rule)
  output.push(...wrap(document.columns.map(column => column.label).join(' | ')))
  output.push(rule)
  for (const row of document.rows) output.push(...wrap(document.columns.map(column => ascii(row[column.key] ?? '-')).join(' | ')))
  output.push(rule)
  for (const total of document.totals ?? []) output.push(...wrap(total.label + ': ' + total.value))
  if (document.notes) { output.push(rule, 'CATATAN'); output.push(...wrap(document.notes)) }
  output.push(rule)
  output.push('Dibuat / Disiapkan: ____________________')
  output.push('Diperiksa / Diterima: __________________')
  output.push(...wrap(document.footer ?? 'Dicetak dari ACN ERP. Cetakan ini merupakan representasi data saat dicetak.'))
  if (width >= 120) output.push('\x12')
  output.push('\f')
  return output.join('\r\n')
}

export const printDocumentService = {
  async print(purpose: PrintPurpose, document: PrintDocument): Promise<void> {
    const profile = await printerConfigurationService.getProfileForPurposeAsync(purpose)
    if (profile?.protocol === 'raw') {
      const columns = profile.paperWidthMm >= 250 ? 132 : 80
      await printerConfigurationService.printRaw(profile, buildDotMatrixText(document, columns, profile.paperHeightMm), 1)
      return
    }
    await printerConfigurationService.printHtmlForPurpose(purpose, buildPrintDocumentHtml(document), 1)
  },
}
