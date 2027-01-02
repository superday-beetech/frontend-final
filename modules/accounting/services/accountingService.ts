import { http as api } from '@/core/api/client'

export interface AccountingDateFilter {
  date_from?: string
  date_to?: string
  page?: number
  per_page?: number
  search?: string
}

// Tenant and unit scope are resolved by the authenticated backend context; the client never supplies them.
const BASE_URL = '/accounting'

const accountingService = {
  getSetup() {
    return api.get(`${BASE_URL}/setup`)
  },
  getChartOfAccounts() {
    return api.get(`${BASE_URL}/chart-of-accounts`)
  },
  createAccount(payload: Record<string, unknown>) {
    return api.post(`${BASE_URL}/create-account`, payload)
  },
  getAccountMappings() {
    return api.get(`${BASE_URL}/account-mappings`)
  },
  backfillPurchaseCycle() {
    return api.post(`${BASE_URL}/backfill-purchase-cycle`)
  },
  backfillSalesCycle() {
    return api.post(`${BASE_URL}/backfill-sales-cycle`)
  },
  updateAccountMapping(payload: { mapping_key: string; account_id: number; scope?: 'organization' | 'unit' }) {
    return api.put(`${BASE_URL}/update-account-mapping`, payload)
  },
  getJournalEntries(params: AccountingDateFilter = {}) {
    return api.get(`${BASE_URL}/journal-entries`, { params })
  },
  getJournalDetail(id: number) {
    return api.get(`${BASE_URL}/journal-detail/${id}`)
  },
  getFinancialStatements(params: AccountingDateFilter = {}) {
    return api.get(`${BASE_URL}/financial-statements`, { params })
  },
  getTrialBalance(params: AccountingDateFilter = {}) {
    return api.get(`${BASE_URL}/trial-balance`, { params })
  },
  getGeneralLedger(accountId: number, params: AccountingDateFilter = {}) {
    return api.get(`${BASE_URL}/general-ledger/${accountId}`, { params })
  },
  getReconciliation(params: AccountingDateFilter = {}) {
    return api.get(`${BASE_URL}/reconciliation`, { params })
  },
  getTaxReport(params: AccountingDateFilter = {}) {
    return api.get(`${BASE_URL}/tax-report`, { params })
  },
}

export default accountingService
