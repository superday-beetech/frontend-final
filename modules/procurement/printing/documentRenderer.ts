import type { PrintDocumentData, PrintOutput } from '@/modules/templates/types/print'
import type { PrintDocumentData, PrintOutput } from '@/modules/templates/types/print'
const esc = (value: unknown): string => String(value ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] ?? c))
const value = (v: unknown): string => v === null || v === undefined || v === '' ? '—' : String(v)
function renderModuleDocument(d: PrintDocumentData, moduleName: string, detailHeading: string, signatories: [string, string]): PrintOutput {
 const cols = d.columns.map(c => '<th style="text-align:'+ (c.align ?? 'left') +'">'+esc(c.label)+'</th>').join('')
 const rows = d.rows.map(row => '<tr>'+d.columns.map(c=>'<td style="text-align:'+ (c.align ?? 'left') +'">'+esc(value(row[c.key]))+'</td>').join('')+'</tr>').join('')
 const meta = (d.metadata ?? []).filter(x=>x.value!==null&&x.value!==undefined&&x.value!=='').map(x=>'<div class="meta"><small>'+esc(x.label)+'</small><strong>'+esc(x.value)+'</strong></div>').join('')
 const party = d.partyName ? '<section class="party"><small>'+esc(d.partyLabel ?? 'Pihak terkait')+'</small><strong>'+esc(d.partyName)+'</strong>'+(d.partyDetails ?? []).map(x=>'<div>'+esc(x)+'</div>').join('')+'</section>' : ''
 const totals = (d.totals ?? []).map(x=>'<div class="total"><span>'+esc(x.label)+'</span><strong>'+esc(x.value)+'</strong></div>').join('')
 const html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>'+esc(d.title)+' · '+esc(d.number)+'</title><style>@page{margin:12mm}*{box-sizing:border-box}body{font:10pt/1.45 Arial,sans-serif;color:#172033;margin:0}.brand{font-size:9pt;color:#64748b;border-bottom:2px solid #334155;padding-bottom:8px;margin-bottom:18px}.brand strong{display:block;font-size:12pt;color:#172033}header{display:flex;justify-content:space-between;gap:20px}h1{font-size:19pt;margin:0}.number{color:#475569}.meta-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:18px 0}.meta small,.party small{display:block;color:#64748b;font-size:8pt}.meta strong{display:block}.party{padding:10px 12px;background:#f1f5f9;margin:14px 0}.party strong{display:block}h2{font-size:10pt;margin:18px 0 6px}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:9pt}th,td{border:1px solid #cbd5e1;padding:6px 7px;vertical-align:top}th{background:#eaf0f5}.totals{width:min(100%,320px);margin:12px 0 0 auto}.total{display:flex;justify-content:space-between;border-bottom:1px solid #e2e8f0;padding:5px 0}.notes{white-space:pre-wrap;margin-top:16px}.sign{display:grid;grid-template-columns:1fr 1fr;gap:40px;text-align:center;margin-top:44px}.sign div{border-top:1px solid #64748b;padding-top:6px}.footer{border-top:1px solid #cbd5e1;margin-top:22px;padding-top:8px;color:#64748b;font-size:8pt}@media print{thead{display:table-header-group}tr{break-inside:avoid}}</style></head><body><div class="brand"><strong>'+esc(d.organizationName ?? 'ACN')+'</strong>'+esc(d.organizationAddress ?? moduleName)+'</div><header><div><h1>'+esc(d.title)+'</h1><div class="number">'+esc(d.number)+'</div></div><div style="text-align:right"><strong>'+esc(d.status ?? 'Dokumen')+'</strong><div>'+esc(d.date ?? '—')+'</div></div></header><div class="meta-grid">'+meta+'</div>'+party+'<h2>'+esc(detailHeading)+'</h2><table><thead><tr>'+cols+'</tr></thead><tbody>'+(rows || '<tr><td colspan="'+d.columns.length+'">Tidak ada rincian.</td></tr>')+'</tbody></table>'+(totals?'<section class="totals">'+totals+'</section>':'')+(d.notes?'<section class="notes"><strong>Catatan</strong><div>'+esc(d.notes)+'</div></section>':'')+'<section class="sign"><div>'+esc(signatories[0])+'</div><div>'+esc(signatories[1])+'</div></section><div class="footer">'+esc(d.footer ?? 'Dicetak dari ACN ERP.')+'</div></body></html>'
 const width = 80
 const ascii = (v: unknown) => String(v ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7E]/g,'?')
 const lines = ['\x1B@','\x1B2',d.title.toUpperCase(),'-'.repeat(width),'Nomor: '+d.number,'Tanggal: '+(d.date ?? '-'),'Status: '+(d.status ?? '-')]
 if(d.partyName) lines.push((d.partyLabel ?? 'Pihak')+': '+d.partyName)
 for(const x of d.metadata ?? []) if(x.value!==null&&x.value!==undefined&&x.value!=='') lines.push(x.label+': '+x.value)
 lines.push('-'.repeat(width),detailHeading.toUpperCase(),d.columns.map(c=>c.label).join(' | '),'-'.repeat(width))
 for(const row of d.rows) lines.push(d.columns.map(c=>ascii(row[c.key] ?? '-')).join(' | '))
 lines.push('-'.repeat(width))
 for(const x of d.totals ?? []) lines.push(x.label+': '+x.value)
 if(d.notes) lines.push('CATATAN',d.notes)
 lines.push('-'.repeat(width),signatories[0]+': __________________',signatories[1]+': __________________',d.footer ?? 'Dicetak dari ACN ERP.','\f')
 return {html,rawText:lines.map(x=>ascii(x).slice(0,width)).join('\r\n')}
}

export function renderProcurementDocument(d: PrintDocumentData): PrintOutput {
 const title = d.title.toLowerCase()
 if (title.includes('goods receipt') || title.includes('penerimaan')) return renderModuleDocument(d,'Dokumen penerimaan pengadaan','Pemeriksaan barang diterima',['Petugas penerima','Pemeriksa / Gudang'])
 if (title.includes('invoice') || title.includes('tagihan')) return renderModuleDocument(d,'Dokumen tagihan pemasok','Rincian tagihan dan kewajiban',['Dibuat oleh','Disetujui oleh'])
 return renderModuleDocument(d,'Dokumen pemesanan pengadaan','Rincian pesanan dan persetujuan',['Pemesan','Penyetuju'])
}
