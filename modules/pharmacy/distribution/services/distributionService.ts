
import { http as api } from "@/core/api/client";

import type {
  DistributionFilters,
  DistributionOrder,
  DistributionOrderDetail,
  DistributionOrderPayload,
} from "../types/distribution";

const BASE_URL = "/distribution/distribution-api";

interface ApiResponse<T> {
  status: boolean;
  message?: string;
  data: T;
}

export const distributionService = {
  /**
   * Preview nomor pesanan berikutnya dari backend.
   *
   * GET /distribution/distribution-api/preview-number
   */
  async previewOrderNumber(): Promise<string> {
    const response = await api.get<ApiResponse<{ order_number: string }>>(
      `${BASE_URL}/preview-number`,
    );

    const orderNumber = String(response.data.data?.order_number || '').trim();

    if (!orderNumber) {
      throw new Error('Preview nomor pesanan tidak valid dari server.');
    }

    return orderNumber;
  },
  /**
   * Mengambil daftar pesanan distribusi.
   *
   * GET /distribution/distribution-api
   */
  async getOrders(
    filters: DistributionFilters = {},
  ): Promise<DistributionOrder[]> {
    const response = await api.get<ApiResponse<DistributionOrder[]>>(
      BASE_URL,
      {
        params: {
          search: filters.search || undefined,
          status: filters.status || undefined,
          customer_id: filters.customer_id || undefined,
        },
      },
    );

    return response.data.data;
  },

  /**
   * Mengambil detail pesanan, pelanggan, item produk,
   * dan riwayat pengiriman.
   *
   * GET /distribution/distribution-api/show/{id}
   */
  async getOrderDetail(
    id: number,
  ): Promise<DistributionOrderDetail> {
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("ID pesanan distribusi tidak valid.");
    }

    const response = await api.get<
      ApiResponse<DistributionOrderDetail>
    >(`${BASE_URL}/show/${id}`);

    return response.data.data;
  },

  /**
   * Membuat pesanan distribusi baru.
   *
   * POST /distribution/distribution-api/create
   */
  async createOrder(
    payload: DistributionOrderPayload,
  ): Promise<{ id: number; order_number: string }> {
    const response = await api.post<ApiResponse<{ id: number; order_number: string }>>(
      `${BASE_URL}/create`,
      payload,
    );

    const id = Number(response.data.data.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("ID pesanan tidak valid dari respons server.");
    }

    const orderNumber = String(response.data.data.order_number || '').trim();

    if (!orderNumber) {
      throw new Error('Nomor pesanan tidak valid dari respons server.');
    }

    return { id, order_number: orderNumber };
  },
};

export default distributionService;
