
c:\laragon\www\cakra-web>npm run build

> cakra-web@0.0.0 build
> npm run typecheck && vite build


> cakra-web@0.0.0 typecheck
> vue-tsc --noEmit -p tsconfig.app.json

src/modules/finance/views/ExpenseFormModal.vue:62:5 - error TS2353: Object literal may only specify known properties, and 'expense_number' does not exist in type 'ExpensePayload'.

62     expense_number: props.expenseNumber,
       ~~~~~~~~~~~~~~

src/modules/master/components/SupplierFormModal.vue:211:12 - error TS2322: Type 'number' is not assignable to type 'boolean'.

211           :model-value="form.is_active ?? 0"
               ~~~~~~~~~~~

  src/shared/components/ui/form/BaseSwitch.vue:10:5
    10     modelValue: boolean
           ~~~~~~~~~~
    The expected type comes from property 'modelValue' which is declared here on type '{ readonly modelValue: boolean; readonly label?: string | undefined; readonly labelPosition?: "left" | "right" | undefined; readonly disabled?: boolean | undefined; readonly loading?: boolean | undefined; readonly size?: Size | undefined; readonly variant?: Variant | undefined; readonly accent?: Accent | undefined; ...'

src/modules/returns/views/PurchaseReturnView.vue:7:27 - error TS1149: File name 'c:/laragon/www/cakra-web/src/shared/components/ui/overlay/BaseOffcanvas.vue' differs from already included file name 'c:/laragon/www/cakra-web/src/shared/components/ui/overlay/BaseOffCanvas.vue' only in casing.
  The file is in the program because:
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/app/layouts/components/QuickDrawer.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/core/settings/components/SettingEditForm.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/dashboard/views/DashboardsView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/inventory/views/ProductRecallView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/shared/components/ui/mobile/MobileDateCanvasInput.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/PurchaseReturnView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/ReturnReportView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/SalesReturnView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/shared/components/ui/mobile/MobileSingleDateInput.vue'
    Matched by include pattern 'src/**/*.vue' in 'tsconfig.app.json'

7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                            ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

  src/app/layouts/components/QuickDrawer.vue:3:27
    3 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/core/settings/components/SettingEditForm.vue:5:27
    5 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/dashboard/views/DashboardsView.vue:9:27
    9 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/inventory/views/ProductRecallView.vue:7:27
    7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/shared/components/ui/mobile/MobileDateCanvasInput.vue:4:27
    4 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/returns/views/ReturnReportView.vue:8:27
    8 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/returns/views/SalesReturnView.vue:7:27
    7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/shared/components/ui/mobile/MobileSingleDateInput.vue:4:27
    4 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  tsconfig.app.json:20:5
    20     "src/**/*.vue",
           ~~~~~~~~~~~~~~
    File is matched by include pattern specified here.

src/modules/returns/views/ReturnReportView.vue:8:27 - error TS1149: File name 'c:/laragon/www/cakra-web/src/shared/components/ui/overlay/BaseOffcanvas.vue' differs from already included file name 'c:/laragon/www/cakra-web/src/shared/components/ui/overlay/BaseOffCanvas.vue' only in casing.
  The file is in the program because:
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/app/layouts/components/QuickDrawer.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/core/settings/components/SettingEditForm.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/dashboard/views/DashboardsView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/inventory/views/ProductRecallView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/shared/components/ui/mobile/MobileDateCanvasInput.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/PurchaseReturnView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/ReturnReportView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/SalesReturnView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/shared/components/ui/mobile/MobileSingleDateInput.vue'
    Matched by include pattern 'src/**/*.vue' in 'tsconfig.app.json'

8 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                            ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

  src/app/layouts/components/QuickDrawer.vue:3:27
    3 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/core/settings/components/SettingEditForm.vue:5:27
    5 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/dashboard/views/DashboardsView.vue:9:27
    9 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/inventory/views/ProductRecallView.vue:7:27
    7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/shared/components/ui/mobile/MobileDateCanvasInput.vue:4:27
    4 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/returns/views/PurchaseReturnView.vue:7:27
    7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/returns/views/SalesReturnView.vue:7:27
    7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/shared/components/ui/mobile/MobileSingleDateInput.vue:4:27
    4 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  tsconfig.app.json:20:5
    20     "src/**/*.vue",
           ~~~~~~~~~~~~~~
    File is matched by include pattern specified here.

src/modules/returns/views/SalesReturnView.vue:7:27 - error TS1149: File name 'c:/laragon/www/cakra-web/src/shared/components/ui/overlay/BaseOffcanvas.vue' differs from already included file name 'c:/laragon/www/cakra-web/src/shared/components/ui/overlay/BaseOffCanvas.vue' only in casing.
  The file is in the program because:
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/app/layouts/components/QuickDrawer.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/core/settings/components/SettingEditForm.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/dashboard/views/DashboardsView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/inventory/views/ProductRecallView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/shared/components/ui/mobile/MobileDateCanvasInput.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/PurchaseReturnView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/ReturnReportView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/SalesReturnView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/shared/components/ui/mobile/MobileSingleDateInput.vue'
    Matched by include pattern 'src/**/*.vue' in 'tsconfig.app.json'

7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                            ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

  src/app/layouts/components/QuickDrawer.vue:3:27
    3 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/core/settings/components/SettingEditForm.vue:5:27
    5 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/dashboard/views/DashboardsView.vue:9:27
    9 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/inventory/views/ProductRecallView.vue:7:27
    7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/shared/components/ui/mobile/MobileDateCanvasInput.vue:4:27
    4 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/returns/views/PurchaseReturnView.vue:7:27
    7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/returns/views/ReturnReportView.vue:8:27
    8 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/shared/components/ui/mobile/MobileSingleDateInput.vue:4:27
    4 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  tsconfig.app.json:20:5
    20     "src/**/*.vue",
           ~~~~~~~~~~~~~~
    File is matched by include pattern specified here.

src/modules/sales/views/SalesInvoicesView.vue:241:28 - error TS2339: Property 'customer_name' does not exist on type '{ id: number; sales_order_id: number; sales_fulfillment_id: number; invoice_number: string; customer_id: number; invoice_date: string; due_date: string | null; status: "unpaid" | "partial" | "paid"; ... 7 more ...; payments?: { ...; }[] | undefined; }'.

241                 {{ invoice.customer_name || 'Pelanggan #' + invoice.customer_id }}
                               ~~~~~~~~~~~~~

src/modules/sales/views/SalesInvoicesView.vue:285:56 - error TS2339: Property 'customer_name' does not exist on type '{ id: number; sales_order_id: number; sales_fulfillment_id: number; invoice_number: string; customer_id: number; invoice_date: string; due_date: string | null; status: "unpaid" | "partial" | "paid"; ... 7 more ...; payments?: { ...; }[] | undefined; }'.

285           <p class="text-xs text-slate-500">{{ invoice.customer_name || 'Pelanggan #' + invoice.customer_id }}</p>
                                                           ~~~~~~~~~~~~~

src/modules/sales/views/SalesInvoicesView.vue:325:69 - error TS2339: Property 'customer_name' does not exist on type '{ id: number; sales_order_id: number; sales_fulfillment_id: number; invoice_number: string; customer_id: number; invoice_date: string; due_date: string | null; status: "unpaid" | "partial" | "paid"; ... 7 more ...; payments?: { ...; }[] | undefined; }'.

325             <p class="mt-1 text-xs text-slate-500">{{ detailInvoice.customer_name || 'Pelanggan #' + detailInvoice.customer_id }}</p>
                                                                        ~~~~~~~~~~~~~

src/modules/sales/views/SalesInvoicesView.vue:361:49 - error TS2339: Property 'product_name' does not exist on type '{ id: number; product_id: number; quantity: number; unit_price: number; discount_amount: number; subtotal: number; }'.

361                   <td class="px-3 py-3">{{ line.product_name || 'Produk #' + line.product_id }}</td>
                                                    ~~~~~~~~~~~~

src/modules/sales/views/SalesOrderDetailView.vue:75:81 - error TS2339: Property 'customer_name' does not exist on type '{ id: number; order_number: string; customer_id: number; location_id: number; order_date: string; requested_delivery_date: string | null; status: SalesOrderStatus; subtotal: number; ... 6 more ...; approvals?: { ...; }[] | undefined; }'.

75             <p class="mt-1 font-medium text-slate-900 dark:text-white">{{ order.customer_name || 'Pelanggan #' + order.customer_id }}</p>
                                                                                   ~~~~~~~~~~~~~

src/modules/sales/views/SalesOrderDetailView.vue:79:81 - error TS2339: Property 'location_name' does not exist on type '{ id: number; order_number: string; customer_id: number; location_id: number; order_date: string; requested_delivery_date: string | null; status: SalesOrderStatus; subtotal: number; ... 6 more ...; approvals?: { ...; }[] | undefined; }'.

79             <p class="mt-1 font-medium text-slate-900 dark:text-white">{{ order.location_name || 'Lokasi #' + order.location_id }}</p>
                                                                                   ~~~~~~~~~~~~~

src/modules/sales/views/SalesOrderDetailView.vue:154:27 - error TS2339: Property 'product_name' does not exist on type '{ product_id: number; unit_id: number; quantity: number; unit_price: number; discount_amount?: number | undefined; notes?: string | null | undefined; id: number; fulfilled_quantity: number; subtotal: number; }'.

154                   {{ item.product_name || 'Produk #' + item.product_id }}
                              ~~~~~~~~~~~~

src/modules/sales/views/SalesOrderDetailView.vue:155:68 - error TS2339: Property 'sku' does not exist on type '{ product_id: number; unit_id: number; quantity: number; unit_price: number; discount_amount?: number | undefined; notes?: string | null | undefined; id: number; fulfilled_quantity: number; subtotal: number; }'.

155                   <p class="mt-0.5 text-xs text-slate-400">{{ item.sku || 'Item #' + item.id }}</p>
                                                                       ~~~

src/modules/sales/views/SalesOrdersView.vue:209:81 - error TS2339: Property 'customer_name' does not exist on type '{ id: number; order_number: string; customer_id: number; location_id: number; order_date: string; requested_delivery_date: string | null; status: SalesOrderStatus; subtotal: number; ... 6 more ...; approvals?: { ...; }[] | undefined; }'.

209               <td class="px-5 py-4 text-slate-700 dark:text-slate-300">{{ order.customer_name || 'Pelanggan #' + order.customer_id }}</td>
                                                                                    ~~~~~~~~~~~~~

src/modules/templates/services/printerConfigurationService.ts:4:67 - error TS2307: Cannot find module '@/shared/platform/printer-adapter-registry' or its corresponding type declarations.

4 import { printerAdapterRegistry, type PrinterAdapterDriver } from '@/shared/platform/printer-adapter-registry'
                                                                    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

src/modules/templates/services/printerConfigurationService.ts:443:21 - error TS7006: Parameter '_profile' implicitly has an 'any' type.

443   printHtml: async (_profile, html) => printerConfigurationService.printInBrowser(html),
                        ~~~~~~~~

src/modules/templates/services/printerConfigurationService.ts:443:31 - error TS7006: Parameter 'html' implicitly has an 'any' type.

443   printHtml: async (_profile, html) => printerConfigurationService.printInBrowser(html),
                                  ~~~~

src/modules/templates/services/printerConfigurationService.ts:444:20 - error TS7006: Parameter '_profile' implicitly has an 'any' type.

444   printPdf: async (_profile, blob, fallbackWindow) => openPdfInBrowser(blob, fallbackWindow),
                       ~~~~~~~~

src/modules/templates/services/printerConfigurationService.ts:444:30 - error TS7006: Parameter 'blob' implicitly has an 'any' type.

444   printPdf: async (_profile, blob, fallbackWindow) => openPdfInBrowser(blob, fallbackWindow),
                                 ~~~~

src/modules/templates/services/printerConfigurationService.ts:444:36 - error TS7006: Parameter 'fallbackWindow' implicitly has an 'any' type.

444   printPdf: async (_profile, blob, fallbackWindow) => openPdfInBrowser(blob, fallbackWindow),
                                       ~~~~~~~~~~~~~~

src/modules/templates/services/printerConfigurationService.ts:453:21 - error TS7006: Parameter 'profile' implicitly has an 'any' type.

453   printHtml: async (profile, html, copies) =>
                        ~~~~~~~

src/modules/templates/services/printerConfigurationService.ts:453:30 - error TS7006: Parameter 'html' implicitly has an 'any' type.

453   printHtml: async (profile, html, copies) =>
                                 ~~~~

src/modules/templates/services/printerConfigurationService.ts:453:36 - error TS7006: Parameter 'copies' implicitly has an 'any' type.

453   printHtml: async (profile, html, copies) =>
                                       ~~~~~~

src/modules/templates/services/printerConfigurationService.ts:455:20 - error TS7006: Parameter 'profile' implicitly has an 'any' type.

455   printPdf: async (profile, blob, fallbackWindow, copies) => {
                       ~~~~~~~

src/modules/templates/services/printerConfigurationService.ts:455:29 - error TS7006: Parameter 'blob' implicitly has an 'any' type.

455   printPdf: async (profile, blob, fallbackWindow, copies) => {
                                ~~~~

src/modules/templates/services/printerConfigurationService.ts:455:35 - error TS7006: Parameter 'fallbackWindow' implicitly has an 'any' type.

455   printPdf: async (profile, blob, fallbackWindow, copies) => {
                                      ~~~~~~~~~~~~~~

src/modules/templates/services/printerConfigurationService.ts:455:51 - error TS7006: Parameter 'copies' implicitly has an 'any' type.

455   printPdf: async (profile, blob, fallbackWindow, copies) => {
                                                      ~~~~~~

src/modules/templates/services/printerConfigurationService.ts:472:21 - error TS7006: Parameter 'profile' implicitly has an 'any' type.

472   printHtml: async (profile, html, copies) => {
                        ~~~~~~~

src/modules/templates/services/printerConfigurationService.ts:472:30 - error TS7006: Parameter 'html' implicitly has an 'any' type.

472   printHtml: async (profile, html, copies) => {
                                 ~~~~

src/modules/templates/services/printerConfigurationService.ts:472:36 - error TS7006: Parameter 'copies' implicitly has an 'any' type.

472   printHtml: async (profile, html, copies) => {
                                       ~~~~~~

src/modules/templates/services/printerConfigurationService.ts:501:20 - error TS7006: Parameter 'profile' implicitly has an 'any' type.

501   printPdf: async (profile, blob, fallbackWindow, copies) => {
                       ~~~~~~~

src/modules/templates/services/printerConfigurationService.ts:501:29 - error TS7006: Parameter 'blob' implicitly has an 'any' type.

501   printPdf: async (profile, blob, fallbackWindow, copies) => {
                                ~~~~

src/modules/templates/services/printerConfigurationService.ts:501:35 - error TS7006: Parameter 'fallbackWindow' implicitly has an 'any' type.

501   printPdf: async (profile, blob, fallbackWindow, copies) => {
                                      ~~~~~~~~~~~~~~

src/modules/templates/services/printerConfigurationService.ts:501:51 - error TS7006: Parameter 'copies' implicitly has an 'any' type.

501   printPdf: async (profile, blob, fallbackWindow, copies) => {
                                                      ~~~~~~

src/modules/templates/views/PrinterSettingsView.vue:227:3 - error TS2322: Type 'string | undefined' is not assignable to type 'string'.
  Type 'undefined' is not assignable to type 'string'.

227   return { browser: 'Browser', electron: 'Electron', qz: 'QZ Tray' }[value]
      ~~~~~~

src/shared/components/ui/mobile/MobileDateCanvasInput.vue:4:27 - error TS1149: File name 'c:/laragon/www/cakra-web/src/shared/components/ui/overlay/BaseOffcanvas.vue' differs from already included file name 'c:/laragon/www/cakra-web/src/shared/components/ui/overlay/BaseOffCanvas.vue' only in casing.
  The file is in the program because:
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/app/layouts/components/QuickDrawer.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/core/settings/components/SettingEditForm.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/dashboard/views/DashboardsView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/inventory/views/ProductRecallView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/shared/components/ui/mobile/MobileDateCanvasInput.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/PurchaseReturnView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/ReturnReportView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffcanvas.vue' from file 'c:/laragon/www/cakra-web/src/modules/returns/views/SalesReturnView.vue'
    Imported via '@/shared/components/ui/overlay/BaseOffCanvas.vue' from file 'c:/laragon/www/cakra-web/src/shared/components/ui/mobile/MobileSingleDateInput.vue'
    Matched by include pattern 'src/**/*.vue' in 'tsconfig.app.json'

4 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                            ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

  src/app/layouts/components/QuickDrawer.vue:3:27
    3 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/core/settings/components/SettingEditForm.vue:5:27
    5 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/dashboard/views/DashboardsView.vue:9:27
    9 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/inventory/views/ProductRecallView.vue:7:27
    7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/returns/views/PurchaseReturnView.vue:7:27
    7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/returns/views/ReturnReportView.vue:8:27
    8 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/modules/returns/views/SalesReturnView.vue:7:27
    7 import BaseOffcanvas from '@/shared/components/ui/overlay/BaseOffcanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  src/shared/components/ui/mobile/MobileSingleDateInput.vue:4:27
    4 import BaseOffCanvas from '@/shared/components/ui/overlay/BaseOffCanvas.vue'
                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    File is included via import here.
  tsconfig.app.json:20:5
    20     "src/**/*.vue",
           ~~~~~~~~~~~~~~
    File is matched by include pattern specified here.

src/shared/platform/platform-access.service.ts:28:26 - error TS2339: Property 'defaultPrinterAdapterId' does not exist on type 'PlatformRuntimePolicy'.

28     ...(typeof candidate.defaultPrinterAdapterId === 'string' ? { defaultPrinterAdapterId: candidate.defaultPrinterAdapterId } : {}),
                            ~~~~~~~~~~~~~~~~~~~~~~~

src/shared/platform/platform-access.service.ts:28:102 - error TS2339: Property 'defaultPrinterAdapterId' does not exist on type 'PlatformRuntimePolicy'.

28     ...(typeof candidate.defaultPrinterAdapterId === 'string' ? { defaultPrinterAdapterId: candidate.defaultPrinterAdapterId } : {}),
                                                                                                        ~~~~~~~~~~~~~~~~~~~~~~~

src/shared/platform/platform-configuration.ts:55:28 - error TS2339: Property 'defaultPrinterAdapterId' does not exist on type 'PlatformRuntimePolicy'.

55       ...(typeof candidate.defaultPrinterAdapterId === 'string' ? { defaultPrinterAdapterId: candidate.defaultPrinterAdapterId } : {}),
                              ~~~~~~~~~~~~~~~~~~~~~~~

src/shared/platform/platform-configuration.ts:55:104 - error TS2339: Property 'defaultPrinterAdapterId' does not exist on type 'PlatformRuntimePolicy'.

55       ...(typeof candidate.defaultPrinterAdapterId === 'string' ? { defaultPrinterAdapterId: candidate.defaultPrinterAdapterId } : {}),
                                                                                                          ~~~~~~~~~~~~~~~~~~~~~~~


Found 40 errors in 13 files.

Errors  Files
     1  src/modules/finance/views/ExpenseFormModal.vue:62
     1  src/modules/master/components/SupplierFormModal.vue:211
     1  src/modules/returns/views/PurchaseReturnView.vue:7
     1  src/modules/returns/views/ReturnReportView.vue:8
     1  src/modules/returns/views/SalesReturnView.vue:7
     4  src/modules/sales/views/SalesInvoicesView.vue:241
     4  src/modules/sales/views/SalesOrderDetailView.vue:75
     1  src/modules/sales/views/SalesOrdersView.vue:209
    20  src/modules/templates/services/printerConfigurationService.ts:4
     1  src/modules/templates/views/PrinterSettingsView.vue:227
     1  src/shared/components/ui/mobile/MobileDateCanvasInput.vue:4
     2  src/shared/platform/platform-access.service.ts:28
     2  src/shared/platform/platform-configuration.ts:55

c:\laragon\www\cakra-web>

c:\laragon\www\cakra-web>
