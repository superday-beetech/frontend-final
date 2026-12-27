import { printerConfigurationService, type PrintPurpose } from './printerConfigurationService'
import type { PrintOutput } from '@/modules/templates/types/print'

/**
 * Transport only: resolves the terminal printer profile and sends already-rendered
 * document content. Business document layout belongs to the owning module.
 */
export const printTransportService = {
  async print(purpose: PrintPurpose, output: PrintOutput): Promise<void> {
    const profile = await printerConfigurationService.getProfileForPurposeAsync(purpose)
    if (profile?.protocol === 'raw') {
      await printerConfigurationService.printRaw(profile, output.rawText, 1)
      return
    }
    await printerConfigurationService.printHtmlForPurpose(purpose, output.html, 1)
  },
}
