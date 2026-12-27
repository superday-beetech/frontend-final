
import { http as api } from "@/core/api/client";

import type { DistributionItem } from "@/modules/sales/distribution/types/distribution";
import type {
  CreateDeliveryPayload,
  Delivery,
  DeliveryAllocationPayload,
  DeliveryItem,
  PostDeliveryResult,
  DeliveryFilters,
  DeliveryListResponse,
  DeliveryDetailResponse,
} from "../types/delivery";

const BASE_URL = "/logistic/delivery-api";

interface ApiResponse<T> {
  status: boolean;
  message?: string;
  data: T;
}

interface CreateDeliveryResponse {
  id: number;
}

export const deliveryService = {
  /**
   * Daftar dokumen pengiriman.
   *
   * GET /logistic/delivery-api
   */
  async getDeliveries(
    filters: DeliveryFilters = {},
  ): Promise<DeliveryListResponse> {
    const response = await api.get<
      ApiResponse<DeliveryListResponse>
    >(BASE_URL, {
      params: {
        search: filters.search || undefined,
        status: filters.status || undefined,
        distribution_order_id:
          filters.distribution_order_id || undefined,
        page: filters.page || 1,
        per_page: filters.per_page || 20,
      },
    });

    return response.data.data;
  },

  /**
   * Detail dokumen pengiriman beserta item pesanan dan alokasi batch.
   *
   * GET /logistic/delivery-api/show/{id}
   */
  async getDeliveryDetail(
    id: number,
  ): Promise<DeliveryDetailResponse> {
    const response = await api.get<
      ApiResponse<DeliveryDetailResponse>
    >(`${BASE_URL}/show/${id}`);

    return response.data.data;
  },

  /**
   * Membuat dokumen pengiriman berstatus draft.
   *
   * POST /logistic/delivery-api/create
   */
  async createDelivery(
    payload: CreateDeliveryPayload,
  ): Promise<number> {
    const response = await api.post<
      ApiResponse<CreateDeliveryResponse>
    >(`${BASE_URL}/create`, payload);

    return Number(response.data.data.id);
  },

  /**
   * Posting pengiriman dan mengurangi stok batch.
   *
   * POST /logistic/delivery-api/post/{id}
   */
  async postDelivery(
    id: number,
    allocations: DeliveryAllocationPayload = {},
  ): Promise<PostDeliveryResult> {
    const response = await api.post<
      ApiResponse<PostDeliveryResult>
    >(`${BASE_URL}/post/${id}`, {
      allocations,
    });

    return response.data.data;
  },
};

export default deliveryService;
