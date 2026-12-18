import { http as api } from "@/core/api/client";

export interface ReportDateFilter {
    date_from?: string;
    date_to?: string;
}

export interface ReportPagination {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
}

export interface AbcVenFilters extends ReportDateFilter {
    keyword?: string;
    abc_class?: "A" | "B" | "C" | "";
    ven_class?: "V" | "E" | "N" | "UNCLASSIFIED" | "";
}

export interface AbcVenItem {
    product_id: number;
    sku: string;
    barcode: string | null;
    product_name: string;
    category_name: string | null;
    unit_abbreviation: string | null;
    purchase_price: number;
    consumed_quantity: number;
    consumption_value: number;
    abc_class: "A" | "B" | "C";
    consumption_share_pct: number;
    cumulative_share_pct: number;
    ven_class: "V" | "E" | "N" | null;
    matrix_code: string | null;
    ven_notes: string | null;
    ven_reviewed_at: string | null;
}

export interface AbcVenReport {
    period: { date_from: string; date_to: string };
    thresholds: { A: number; B: number; C: number };
    summary: {
        product_count: number;
        total_consumption_value: number;
        abc: Record<"A" | "B" | "C", { count: number; value: number }>;
        ven: { V: number; E: number; N: number; unclassified: number };
        matrix: Record<string, number>;
    };
    items: AbcVenItem[];
}

export interface SlowMovingStockFilter {
    keyword?: string;
    stale_days?: number;
    status?: "all" | "dead" | "slow" | "new" | "moving";
}

export interface SlowMovingStockItem {
    product_id: number;
    sku: string;
    barcode: string | null;
    product_name: string;
    category_name: string | null;
    unit_abbreviation: string | null;
    available_stock: number;
    estimated_stock_value: number;
    last_issue_date: string | null;
    days_since_last_issue: number | null;
    last_receipt_date: string | null;
    days_since_last_receipt: number | null;
    nearest_expiry: string | null;
    days_until_expiry: number | null;
    movement_status: "dead" | "slow" | "new" | "moving";
}

export interface SlowMovingStockReport {
    filters: { stale_days: number; status: string };
    summary: {
        product_count: number;
        dead_count: number;
        slow_count: number;
        new_count: number;
        moving_count: number;
        total_available_stock: number;
        estimated_stock_value: number;
    };
    items: SlowMovingStockItem[];
}

export interface StockSummaryFilter {
    keyword?: string;
    product_id?: number;
    category_id?: number;
    active_only?: number | boolean;
    date_from?: string;
    date_to?: string;
    page?: number;
    per_page?: number;
}

export interface StockSummaryItem {
    product_id: number;
    sku: string;
    barcode: string | null;
    product_name: string;
    category_id: number;
    category_name: string | null;
    unit_id: number;
    unit_name: string | null;
    unit_abbreviation: string | null;
    purchase_price: number;
    selling_price: number;
    is_active: number;
    batch_count: number;
    opening_stock: number;
    total_in: number;
    total_out: number;
    closing_stock: number;
    stock_value: number;
    expired_batch_count: number;
    expiring_batch_count: number;
}

export interface StockCardFilter extends ReportDateFilter {
    product_id: number;
    batch_id?: number;
    page?: number;
    per_page?: number;
}

export interface StockCardProduct {
    id: number;
    sku: string;
    name: string;
    unit_name: string | null;
    unit_abbreviation: string | null;
}

export interface StockCardItem {
    id: number;
    product_id: number;
    batch_id: number;
    movement_date: string;
    movement_type: string;
    reference_type: string;
    reference_id: number;
    quantity_in: number;
    quantity_out: number;
    unit_cost: number;
    notes: string | null;
    batch_number: string | null;
    expired_at: string | null;
    balance: number;
}

export interface StockCardSummary {
    opening_stock: number;
    total_in: number;
    total_out: number;
    closing_stock: number;
}

export interface BatchExpiryFilter {
    keyword?: string;
    product_id?: number;
    category_id?: number;
    expiry_status?: "all" | "expired" | "expiring" | "safe";
    days?: number;
    stock_only?: number | boolean;
    page?: number;
    per_page?: number;
}

export interface BatchExpiryItem {
    batch_id: number;
    product_id: number;
    sku: string;
    product_name: string;
    category_name: string | null;
    unit: string | null;
    goods_receipt_item_id: number;
    batch_number: string;
    expired_at: string;
    received_quantity: number;
    quantity_remaining: number;
    unit_cost: number;
    status: string;
    days_until_expiry: number;
    expiry_status: "expired" | "expiring" | "safe";
}

export interface PaginatedReport<T> {
    items: T[];
    pagination: ReportPagination;
}

export interface StockCardReport {
    product: StockCardProduct;
    summary: StockCardSummary;
    items: StockCardItem[];
    pagination: ReportPagination;
}

export interface BatchExpiryReport extends PaginatedReport<BatchExpiryItem> {
    filters: {
        expiry_status: string;
        days: number;
    };
}

export interface StockSummaryReport {
    period: {
        date_from: string;
        date_to: string;
    };
    summary: {
        product_count: number;
        opening_stock: number;
        total_in: number;
        total_out: number;
        closing_stock: number;
        stock_value: number;
        expired_batch_count: number;
        expiring_batch_count: number;
    };
    items: StockSummaryItem[];
    pagination: ReportPagination;
}

interface ApiResponse<T> {
    status: "success" | "error";
    message: string;
    data: T;
}

const BASE_URL = "/pharmacy/report-api";

async function getReport<T>(
    endpoint: string,
    params: object = {},
): Promise<T> {
    const response = await api.get<ApiResponse<T>>(
        `${BASE_URL}/${endpoint}`,
        { params },
    );

    return response.data.data;
}

async function downloadReport(
    endpoint: string,
    params: StockSummaryFilter = {},
): Promise<Blob> {
    const response = await api.get<Blob>(
        `${BASE_URL}/${endpoint}`,
        {
            params,
            responseType: "blob",
        },
    );

    const blob = response.data;

    if (blob.type.includes("application/json")) {
        const text = await blob.text();

        let payload: { message?: string };

        try {
            payload = JSON.parse(text);
        } catch {
            throw new Error("Respons ekspor tidak valid.");
        }

        throw new Error(payload.message || "Gagal mengunduh laporan.");
    }

    return blob;
}

const reportService = {
    getSlowMovingStock(filters: SlowMovingStockFilter = {}): Promise<SlowMovingStockReport> {
        return getReport("slow-moving-stock", filters);
    },

    getAbcVen(filters: AbcVenFilters = {}): Promise<AbcVenReport> {
        return getReport("abc-ven", filters);
    },

    async saveVenClassification(payload: { product_id: number; ven_class: "V" | "E" | "N"; notes?: string }): Promise<void> {
        const response = await api.post<ApiResponse<unknown>>(
            `${BASE_URL}/save-ven-classification`,
            payload,
        );
        if (response.data.status !== "success") {
            throw new Error(response.data.message || "Gagal menyimpan klasifikasi VEN.");
        }
    },


    getStockSummary(
        filters: StockSummaryFilter = {},
    ): Promise<StockSummaryReport> {
        return getReport("stock-summary", filters);
    },

    downloadStockSummaryCsv(
        filters: StockSummaryFilter = {},
    ): Promise<Blob> {
        return downloadReport("stock-summary-csv", filters);
    },

    downloadStockSummaryExcel(
        filters: StockSummaryFilter = {},
    ): Promise<Blob> {
        return downloadReport("stock-summary-excel", filters);
    },

    downloadStockSummaryPdf(
        filters: StockSummaryFilter = {},
    ): Promise<Blob> {
        return downloadReport("stock-summary-pdf", filters);
    },

    downloadStockCardCsv(
        filters: StockSummaryFilter = {},
    ): Promise<Blob> {
        return downloadReport("stock-card-csv", filters);
    },

    downloadStockCardExcel(
        filters: StockSummaryFilter = {},
    ): Promise<Blob> {
        return downloadReport("stock-card-excel", filters);
    },

    downloadStockCardPdf(
        filters: StockSummaryFilter = {},
    ): Promise<Blob> {
        return downloadReport("stock-card-pdf", filters);
    },

    getStockCard(
        filters: StockCardFilter,
    ): Promise<StockCardReport> {
        return getReport("stock-card", filters);
    },

    getBatchExpiry(
        filters: BatchExpiryFilter = {},
    ): Promise<BatchExpiryReport> {
        return getReport("batch-expiry", filters);
    },

    downloadBatchExpiryCsv(filters: BatchExpiryFilter = {}): Promise<Blob> {
        return downloadReport("batch-expiry-csv", filters);
    },

    downloadBatchExpiryExcel(filters: BatchExpiryFilter = {}): Promise<Blob> {
        return downloadReport("batch-expiry-excel", filters);
    },

    downloadBatchExpiryPdf(filters: BatchExpiryFilter = {}): Promise<Blob> {
        return downloadReport("batch-expiry-pdf", filters);
    },
};

export default reportService;
