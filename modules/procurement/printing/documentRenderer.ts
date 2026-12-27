import type { PrintDocumentData, PrintOutput } from '@/modules/templates/types/print'

const esc = (value: unknown): string => String(value ?? '—').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c))
const val = (value: unknown): string => value === null || value === undefined || value === '' ? '—' : String(value)
const rowsHtml = (d: PrintDocumentData): string => d.rows.map(row => '<tr>' + d.columns.map(col => '<td style="text-align:' + (col.align ?? 'left') + '">' + esc(val(row[col.key])) + '</td>').join('') + '</tr>').join('')
const tableHtml = (d: PrintDocumentData): string => '<table><thead><tr>' + d.columns.map(col => '<th style="text-align:' + (col.align ?? 'left') + '">' + esc(col.label) + '</th>').join('') + '</tr></thead><tbody>' + (rowsHtml(d) || '<tr><td colspan="' + d.columns.length + '">Tidak ada rincian.</td></tr>') + '</tbody></table>'
const metaHtml = (d: PrintDocumentData): string => (d.metadata ?? []).filter(x => x.value !== null && x.value !== undefined && x.value !== '').map(x => '<div><small>' + esc(x.label) + '</small><strong>' + esc(x.value) + '</strong></div>').join('')
const totalsHtml = (d: PrintDocumentData): string => (d.totals ?? []).map(x => '<div class="total"><span>' + esc(x.label) + '</span><strong>' + esc(x.value) + '</strong></div>').join('')
const shell = (d: PrintDocumentData, body: string): string => '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>' + esc(d.title) + ' · ' + esc(d.number) + '</title><style>@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font:10pt/1.45 Arial,sans-serif;color:#172033;margin:0}.company{border-bottom:2px solid #24364b;padding-bottom:10px;margin-bottom:18px}.company strong{display:block;font-size:13pt}.company small{color:#64748b}.heading{display:flex;justify-content:space-between;gap:18px;margin-bottom:16px}.heading h1{font-size:20pt;margin:0}.number{font-size:10pt;color:#475569}.status{border:1px solid #94a3b8;padding:3px 8px;border-radius:4px;font-size:8pt}.party{padding:10px 12px;background:#f1f5f9;border-left:3px solid #64748b;margin:14px 0}.party small,.meta small{display:block;color:#64748b;font-size:8pt}.party strong{display:block}.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0}.meta strong{display:block}h2{font-size:10pt;margin:18px 0 7px;text-transform:uppercase;letter-spacing:.04em}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:9pt}th,td{border:1px solid #cbd5e1;padding:6px 7px;vertical-align:top}th{background:#eaf0f5}.totals{width:min(100%,330px);margin:12px 0 0 auto}.total{display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #e2e8f0}.notes{margin-top:16px;white-space:pre-wrap}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:48px;margin-top:48px;text-align:center}.signatures div{border-top:1px solid #64748b;padding-top:6px}.footer{margin-top:22px;padding-top:8px;border-top:1px solid #cbd5e1;color:#64748b;font-size:8pt}@media print{thead{display:table-header-group}tr{break-inside:avoid}}</style></head><body><div class="company"><strong>' + esc(d.organizationName ?? 'ACN') + '</strong><small>' + esc(d.organizationAddress ?? 'Integrated Commodity Ecosystem') + '</small></div>' + body + '<div class="footer">' + esc(d.footer ?? 'Dicetak dari ACN ERP. Pastikan data sesuai dokumen sumber.') + '</div></body></html>'
const raw = (d: PrintDocumentData, heading: string, signatures: [string, string]): string => {
 const ascii = (v: unknown) => String(v ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '?')
 const width = 80
 const lines = ['\x1B@','\x1B2','ACN - ' + d.title.toUpperCase(),'-'.repeat(width),'NOMOR: ' + d.number,'TANGGAL: ' + (d.date ?? '-'),'STATUS: ' + (d.status ?? '-')]
 if (d.partyName) lines.push((d.partyLabel ?? 'Pihak') + ': ' + d.partyName, ...(d.partyDetails ?? []))
 lines.push(...(d.metadata ?? []).filter(x => x.value !== null && x.value !== undefined && x.value !== '').map(x => x.label + ': ' + x.value))
 lines.push('-'.repeat(width),heading.toUpperCase(),d.columns.map(x => x.label).join(' | '),'-'.repeat(width))
 for (const item of d.rows) lines.push(d.columns.map(col => ascii(item[col.key] ?? '-')).join(' | '))
 lines.push('-'.repeat(width),...(d.totals ?? []).map(x => x.label + ': ' + x.value))
 if (d.notes) lines.push('CATATAN:',d.notes)
 lines.push('-'.repeat(width),signatures[0] + ': __________________',signatures[1] + ': __________________',d.footer ?? 'Dicetak dari ACN ERP.','\f')
 return lines.map(line => ascii(line).slice(0,width)).join('\r\n')
}

function renderPurchaseOrder(d: PrintDocumentData): PrintOutput {
 const party = '<section class="party"><small>SUPPLIER / VENDOR</small><strong>' + esc(d.partyName) + '</strong>' + (d.partyDetails ?? []).map(x => '<div>' + esc(x) + '</div>').join('') + '</section>'
 const body = '<header class="heading"><div><h1>PURCHASE ORDER</h1><div class="number">' + esc(d.number) + '</div></div><div style="text-align:right"><span class="status">' + esc(d.status) + '</span><div style="margin-top:6px">' + esc(d.date) + '</div></div></header>' + party + '<div class="meta">' + metaHtml(d) + '</div><h2>Daftar barang yang dipesan</h2>' + tableHtml(d) + '<section class="totals">' + totalsHtml(d) + '</section>' + (d.notes ? '<section class="notes"><h2>Catatan dan instruksi pemesanan</h2>' + esc(d.notes) + '</section>' : '') + '<section class="signatures"><div>Disiapkan oleh / Pemesan</div><div>Disetujui oleh / Approver</div></section>'
 return { html: shell(d, body), rawText: raw(d, 'Daftar barang yang dipesan', ['Pemesan', 'Penyetuju']) }
}

function renderGoodsReceipt(d: PrintDocumentData): PrintOutput {
 const party = '<section class="party"><small>SUPPLIER / PENGIRIM</small><strong>' + esc(d.partyName) + '</strong></section>'
 const body = '<header class="heading"><div><h1>GOODS RECEIPT</h1><div class="number">' + esc(d.number) + '</div></div><div style="text-align:right"><span class="status">' + esc(d.status) + '</span><div style="margin-top:6px">Tanggal diterima: ' + esc(d.date) + '</div></div></header>' + party + '<div class="meta">' + metaHtml(d) + '</div><h2>Hasil pemeriksaan barang diterima</h2>' + tableHtml(d) + '<section class="notes"><h2>Catatan penerimaan / ketidaksesuaian</h2>' + esc(d.notes ?? 'Tidak ada catatan.') + '</section><section class="signatures"><div>Petugas penerima / Gudang</div><div>Pemeriksa / Perwakilan supplier</div></section>'
 return { html: shell(d, body), rawText: raw(d, 'Hasil pemeriksaan barang diterima', ['Petugas penerima', 'Pemeriksa']) }
}

function renderPurchaseInvoice(d: PrintDocumentData): PrintOutput {
 const party = '<section class="party"><small>TAGIHAN DARI SUPPLIER</small><strong>' + esc(d.partyName) + '</strong></section>'
 const body = '<header class="heading"><div><h1>PURCHASE INVOICE</h1><div class="number">' + esc(d.number) + '</div></div><div style="text-align:right"><span class="status">' + esc(d.status) + '</span><div style="margin-top:6px">Tanggal invoice: ' + esc(d.date) + '</div></div></header>' + party + '<div class="meta">' + metaHtml(d) + '</div><h2>Rincian tagihan barang dan beban</h2>' + tableHtml(d) + '<section class="totals">' + totalsHtml(d) + '</section>' + (d.notes ? '<section class="notes"><h2>Catatan tagihan</h2>' + esc(d.notes) + '</section>' : '') + '<section class="signatures"><div>Diperiksa / Accounts Payable</div><div>Disetujui / Finance</div></section>'
 return { html: shell(d, body), rawText: raw(d, 'Rincian tagihan barang dan beban', ['Accounts Payable', 'Finance']) }
}

export function renderProcurementDocument(d: PrintDocumentData): PrintOutput {
 const title = d.title.toLowerCase()
 if (title.includes('goods receipt') || title.includes('penerimaan')) return renderGoodsReceipt(d)
 if (title.includes('invoice') || title.includes('tagihan')) return renderPurchaseInvoice(d)
 return renderPurchaseOrder(d)
}
