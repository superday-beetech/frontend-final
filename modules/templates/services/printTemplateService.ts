import { http } from '@/core/api/client'

export interface ReceiptTemplateBlock {
  id: string
  type: string
  label: string
  props: Record<string, unknown>
}
export interface ReceiptTemplateRow {
  id: string
  columns: Array<{ id: string; blocks: ReceiptTemplateBlock[] }>
}
export interface PrintTemplate {
  id: number
  name: string
  type: string
  paper_type: '58mm' | '80mm' | 'a4' | 'a5' | 'custom'
  paper_config: Record<string, unknown>
  design_json: { version?: number; rows?: ReceiptTemplateRow[]; paperSettings?: Record<string, unknown>; [key: string]: unknown }
  is_default: boolean | number
  is_active: boolean | number
}

export const printTemplateService = {
  async list(): Promise<PrintTemplate[]> {
    const { data } = await http.get('/print-templates', { params: { type: 'pos' } })
    return Array.isArray(data?.data) ? data.data : []
  },
  async get(id: number): Promise<PrintTemplate> {
    const { data } = await http.get('/print-templates/' + id)
    return data?.data
  },
  async save(payload: {
    id?: number
    name: string
    type: 'pos'
    paper_type: '80mm'
    paper_config: Record<string, unknown>
    design_json: PrintTemplate['design_json']
  }): Promise<PrintTemplate> {
    const { id, ...body } = payload
    const { data } = id
      ? await http.put('/print-templates/' + id, body)
      : await http.post('/print-templates', body)
    return data?.data
  },
  async setDefault(id: number): Promise<PrintTemplate> {
    const { data } = await http.put('/print-templates/' + id + '/default')
    return data?.data
  },
  async remove(id: number): Promise<void> {
    await http.delete('/print-templates/' + id)
  },
}
