/**
 * Route statis (tidak bergantung izin). Route halaman bisnis bersifat dinamis:
 * dibangun dari menu backend oleh `dynamic-routes.ts` dan dipasang sebagai anak `MainLayout`.
 */
/* import type { RouteRecordRaw } from 'vue-router'
import { loadNotFound, resolveView } from './views'
export const ROOT_LAYOUT_ROUTE = 'MainLayout'

export const staticRoutes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: resolveView('auth/LoginView'),
    meta: { guestOnly: true, title: 'Masuk' },
  },
  {
    path: '/organization/select',
    name: 'OrganizationSelection',
    component: resolveView('auth/OrganizationSelectionView'),
    meta: {
      requiresAuth: true,
      title: 'Pilih Organisasi',
    },
  },
  {
    path: '/system/ui-showcase',
    name: 'OrganizationSelection',
    component: resolveView('system/UiShowcaseView'),
    meta: {
      //   requiresAuth: true,
      title: 'Pilih Organisasi',
    },
  },
  {
    path: '/',
    name: ROOT_LAYOUT_ROUTE,
    component: () => import('@/app/layouts/MainLayout.vue'),
    children: [
      {
        path: '',
        name: 'Dashboard',
        component: resolveView('dashboard/DashboardView'),
        meta: { title: 'Dashboard' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: loadNotFound,
    meta: { title: 'Halaman Tidak Ditemukan' },
  },
] */

import type { RouteRecordRaw } from 'vue-router'
import { loadNotFound, resolveView, loadPos } from './views'

export const ROOT_LAYOUT_ROUTE = 'MainLayout'

export const staticRoutes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: resolveView('auth/LoginView'),
    meta: { guestOnly: true, title: 'Masuk' },
  },

  {
    path: '/',
    name: ROOT_LAYOUT_ROUTE,
    component: () => import('@/app/layouts/MainLayout.vue'),
    children: [
      {
        path: '',
        name: 'Dashboard',
        component: resolveView('dashboard/DashboardView'),
        meta: { title: 'Dashboard' },
      },
      {
        path: '/templates/',
        name: 'Templates',
        component: resolveView('templates/TemplatesView'),
        meta: { title: 'Templates' },
      },
      {
        path: '/settings/devices',
        name: 'DeviceManagement',
        component: resolveView('core/devices/views/DeviceManagementView'),
        meta: { requiresAuth: true, title: 'Perangkat & Jaringan' },
      },
      {
        path: '/settings/printers',
        name: 'PrinterSettings',
        component: resolveView('templates/PrinterSettingsView'),
        meta: { requiresAuth: true, title: 'Pengaturan Printer' },
      },
      {
        path: '/templates/label',
        name: 'ProductLabelDesigner',
        component: resolveView('templates/LabelDesignerView'),
        meta: { title: 'Label Produk' },
      },
      // ▼ TAMBAHKAN DI SINI AGAR MASUK KE DALAM LAYOUT (SIDEBAR) ▼
      {
        path: '/system/ui-showcase', // path tanpa '/' karena sudah di dalam MainLayout
        name: 'UiShowcase', // NAMA HARUS UNIK
        component: resolveView('system/UiShowcaseView'), // Sesuaikan dengan key di views.ts
        meta: {
          title: 'UI Showcase',
          // requiresAuth: true,
        },
      },
      {
        path: '/organization/select',
        name: 'OrganizationSelection',
        component: resolveView('auth/OrganizationSelectionView'),
        meta: {
          requiresAuth: true,
          title: 'Pilih Organisasi',
        },
      },
      {
        path: '/core/organization/organization-unit-type',
        alias: ['/core/organization/OrganizationUnitType'],
        name: 'OrganizationUnitType',
        component: resolveView('core/organization/views/OrganizationUnitTypeView'),
        meta: {
          requiresAuth: true,
          title: 'Jenis Unit Organisasi',
        },
      },
      {
        path: '/sales/dashboard',
        name: 'SalesDashboard',
        component: resolveView('sales/SalesDashboardView'),
        meta: { requiresAuth: true, title: 'Sales Dashboard' },
      },
      {
        path: '/sales/history',
        name: 'SalesHistory',
        component: resolveView('sales/HistoryView'),
        meta: {
          requiresAuth: true,
          title: 'Riwayat Penjualan',
        },
      },
      {
        path: '/sales/orders/new',
        name: 'SalesOrderCreate',
        component: resolveView('sales/SalesOrderCreateView'),
        meta: {
          requiresAuth: true,
          title: 'Buat Sales Order',
        },
      },
      {
        path: '/sales/orders/approvals',
        name: 'SalesOrderApprovals',
        component: resolveView('sales/SalesOrdersView'),
        meta: { requiresAuth: true, title: 'Persetujuan Pesanan' },
      },
      {
        path: '/sales/orders/history',
        name: 'SalesOrderHistory',
        component: resolveView('sales/SalesOrdersView'),
        meta: { requiresAuth: true, title: 'Riwayat Pesanan' },
      },
      {
        path: '/sales/orders',
        name: 'SalesOrders',
        component: resolveView('sales/SalesOrdersView'),
        meta: {
          requiresAuth: true,
          title: 'Sales Orders',
        },
      },
      {
        path: '/sales/orders/:id(\\d+)',
        name: 'SalesOrderDetail',
        component: resolveView('sales/SalesOrderDetailView'),
        meta: { requiresAuth: true, title: 'Detail Sales Order' },
      },
      {
        path: '/sales/fulfillment',
        name: 'SalesFulfillment',
        component: resolveView('sales/SalesFulfillmentView'),
        meta: { requiresAuth: true, title: 'Fulfillment' },
      },
      {
        path: '/sales/fulfillment/deliveries',
        name: 'SalesShipmentHistory',
        component: resolveView('sales/SalesShipmentView'),
        meta: { requiresAuth: true, title: 'Riwayat Pengiriman' },
      },
      {
        path: '/sales/invoices',
        name: 'SalesInvoices',
        component: resolveView('sales/SalesInvoicesView'),
        meta: { requiresAuth: true, title: 'Sales Invoices' },
      },
      {
        path: '/sales/customer-payments',
        name: 'SalesCustomerPayments',
        component: resolveView('finance/views/CustomerPaymentView'),
        meta: { requiresAuth: true, title: 'Customer Payments' },
      },
      {
        path: '/inventory/stock-adjustment',
        name: 'InventoryStockAdjustment',
        component: resolveView('inventory/views/StockAdjustmentView'),
        meta: {
          requiresAuth: true,
          title: 'Stock Adjustment',
        },
      },
      {
        path: '/accounting/journals',
        name: 'AccountingJournal',
        component: resolveView('accounting/views/AccountingJournalView'),
        meta: {
          requiresAuth: true,
          permissions: ['accounting.view'],
          title: 'Akuntansi',
        },
      },
      {
        path: '/accounting/reports',
        name: 'AccountingReports',
        component: resolveView('accounting/views/AccountingReportsView'),
        meta: {
          requiresAuth: true,
          permissions: ['accounting.view'],
          title: 'Rekonsiliasi & Laporan Pajak',
        },
      },
      {
        path: '/pharmacy/prescriptions',
        name: 'PharmacyPrescriptions',
        component: resolveView('pharmacy/patient/views/PrescriptionView'),
        meta: {
          requiresAuth: true,
          title: 'Resep & Penyerahan Obat',
        },
      },
      {
        path: '/pharmacy/settings/operating-mode',
        name: 'PharmacyOperatingSettings',
        component: resolveView('pharmacy/settings/views/OperatingSettingsView'),
        meta: {
          requiresAuth: true,
          title: 'Mode Operasional Farmasi',
        },
      },
      {
        path: '/pharmacy/recall',
        name: 'PharmacyProductRecall',
        component: resolveView('pharmacy/recall/views/ProductRecallView'),
        meta: {
          requiresAuth: true,
          title: 'Product Recall',
        },
      },
      {
        path: '/pharmacy/replenishment',
        name: 'PharmacyReplenishment',
        component: resolveView('pharmacy/replenishment/views/ReplenishmentView'),
        meta: {
          requiresAuth: true,
          title: 'Defekta & Pengadaan',
        },
      },
      {
        path: '/pharmacy/abc-ven',
        name: 'PharmacyAbcVen',
        component: resolveView('pharmacy/report/views/AbcVenView'),
        meta: {
          requiresAuth: true,
          title: 'Analisis ABC-VEN',
        },
      },
      {
        path: '/pharmacy/slow-moving-stock',
        name: 'PharmacySlowMovingStock',
        component: resolveView('pharmacy/report/views/SlowMovingStockView'),
        meta: {
          requiresAuth: true,
          title: 'Slow & Dead Stock',
        },
      },
    ],
  },
  {
    path: '/sales/pos',
    component: () => import('@/app/layouts/PosLayout.vue'),
    meta: {
      requiresAuth: true,
      layout: 'pos',
    },
    children: [
      {
        path: '',
        name: 'SalesPos',
        component: loadPos,
        meta: {
          title: 'Point of Sale',
        },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: loadNotFound,
    meta: { title: 'Halaman Tidak Ditemukan' },
  },
]
