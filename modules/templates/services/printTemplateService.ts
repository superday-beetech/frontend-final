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
  organization_id?: number | null
  name: string
  type: string
  paper_type: '58mm' | '80mm' | 'a4' | 'a5' | 'custom'
  paper_config: Record<string, unknown>
  design_json: { version?: number; rows?: ReceiptTemplateRow[]; paperSettings?: Record<string, unknown>; [key: string]: unknown }
  is_default: boolean | number
  is_active: boolean | number
}

export const printTemplateService = {
  async list(type = 'pos'): Promise<PrintTemplate[]> {
    const { data } = await http.get('/print-templates', { params: { type } })
    return Array.isArray(data?.data) ? data.data.map((row: PrintTemplate) => ({
      ...row,
      paper_config: typeof row.paper_config === 'string' ? JSON.parse(row.paper_config) : row.paper_config,
      design_json: typeof row.design_json === 'string' ? JSON.parse(row.design_json) : row.design_json,
    })) : []
  },
  async getDefault(): Promise<PrintTemplate | null> {
    const templates = await this.list()
    return templates.find((template) => template.type === 'pos' && template.paper_type === '80mm' && Boolean(template.is_default) && Boolean(template.is_active)) ?? null
  },
  async get(id: number): Promise<PrintTemplate> {
    const { data } = await http.get('/print-templates/' + id)
    return data?.data
  },
  async save(payload: {
    id?: number
    name: string
    type: 'pos' | 'label'
    paper_type: '58mm' | '80mm' | 'a4' | 'a5' | 'custom'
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
