import { computed, ref } from 'vue'
import type { Ref } from 'vue'
import { organizationSettingsApi } from '../api/organization-settings.api'
import type { OrganizationSetting, OrganizationSettingSavePayload, OrganizationSettingScope } from '../types/organization-settings.types'
import { getErrorMessage } from '../utils/setting-error'
import { getInputType, normalizeValueForInputType } from '../utils/setting-value'

interface Context {
  organizationId: Ref<number>
  unitId: Ref<number>
  scope: Ref<OrganizationSettingScope>
  onError: (msg: string) => void
  onSuccess: (msg: string) => void
  onReload: () => Promise<void>
  onCancelEdit: () => void
  confirm?: (message: string) => boolean
}

export function useSettingsCrud(ctx: Context) {
  const savingName = ref<string | null>(null)
  const uploadingName = ref<string | null>(null)
  const deletingName = ref<string | null>(null)
  const creating = ref(false)

  const confirm = ctx.confirm ?? ((msg: string) => window.confirm(msg))

  function validateContext(): boolean {
    if (!ctx.organizationId.value) {
      ctx.onError('Pilih organisasi aktif terlebih dahulu.')
      return false
    }
    if (ctx.scope.value === 'unit' && !ctx.unitId.value) {
      ctx.onError('Pilih unit aktif terlebih dahulu.')
      return false
    }
    return true
  }

  const busy = computed(() => savingName.value !== null || deletingName.value !== null || uploadingName.value !== null || creating.value)

  /**
   * Simpan nilai satu setting.
   * @param quick `true` untuk radio/checkbox yang langsung simpan tanpa mode edit
   *              (tidak memanggil onCancelEdit).
   */
  async function saveInline(item: OrganizationSetting, rawValue: string, quick = false): Promise<boolean> {
    if (busy.value || !validateContext()) return false
    savingName.value = item.name
    try {
      await organizationSettingsApi.save({
        name: item.name,
        value: normalizeValueForInputType(getInputType(item), rawValue),
        scope: ctx.scope.value,
        label: item.label,
        type: item.type,
        input_type: item.input_type ?? undefined,
        options: item.options ?? undefined,
      })
      if (!quick) ctx.onCancelEdit()
      await ctx.onReload()
      ctx.onSuccess(`Pengaturan "${item.label || item.name}" berhasil disimpan.`)
      return true
    } catch (e) {
      ctx.onError(getErrorMessage(e))
      return false
    } finally {
      savingName.value = null
    }
  }

  async function updateSetting(
    item: OrganizationSetting,
    payload: Partial<OrganizationSetting>,
  ): Promise<boolean> {
    if (busy.value || !validateContext()) return false
    if (!payload.name || payload.name !== item.name) {
      ctx.onError('Key pengaturan tidak boleh diubah.')
      return false
    }

    savingName.value = item.name
    try {
      const inputType = payload.input_type ?? getInputType(item)
      const value = inputType === 'file' && getInputType(item) === 'file'
        ? (item.value ?? '')
        : normalizeValueForInputType(inputType, payload.value ?? '')

      await organizationSettingsApi.save({
        name: item.name,
        value,
        scope: ctx.scope.value,
        label: payload.label?.trim() || item.name,
        type: payload.type ?? item.type,
        input_type: inputType,
        options: payload.options ?? item.options,
        help_text: payload.help_text ?? item.help_text,
      })
      ctx.onCancelEdit()
      await ctx.onReload()
      ctx.onSuccess(`Pengaturan "${payload.label || item.label || item.name}" berhasil diperbarui.`)
      return true
    } catch (e) {
      ctx.onError(getErrorMessage(e))
      return false
    } finally {
      savingName.value = null
    }
  }

  async function uploadFile(item: OrganizationSetting, file: File): Promise<boolean> {
    if (busy.value || !validateContext()) return false
    if (getInputType(item) !== 'file') {
      ctx.onError('Pengaturan ini bukan bertipe file.')
      return false
    }
    if (file.size > 10 * 1024 * 1024) {
      ctx.onError('Ukuran file maksimal 10 MB.')
      return false
    }
    uploadingName.value = item.name
    try {
      await organizationSettingsApi.upload(item.name, file, ctx.scope.value)
      await ctx.onReload()
      ctx.onSuccess(`File untuk "${item.name}" berhasil diunggah.`)
      return true
    } catch (e) {
      ctx.onError(getErrorMessage(e))
      return false
    } finally {
      uploadingName.value = null
    }
  }

  async function removeOverride(item: OrganizationSetting): Promise<boolean> {
    if (busy.value || !validateContext()) return false
    if (!confirm(`Hapus override "${item.name}"?\n\nNilai akan kembali mengikuti fallback scope.`)) {
      return false
    }
    deletingName.value = item.name
    try {
      await organizationSettingsApi.deleteSetting({
        name: item.name,
        scope: ctx.scope.value,
      })
      ctx.onCancelEdit()
      await ctx.onReload()
      ctx.onSuccess(`Override "${item.name}" berhasil dihapus.`)
      return true
    } catch (e) {
      ctx.onError(getErrorMessage(e))
      return false
    } finally {
      deletingName.value = null
    }
  }

  async function createSetting(payload: OrganizationSettingSavePayload): Promise<boolean> {
    if (busy.value || !validateContext()) return false
    creating.value = true
    try {
      await organizationSettingsApi.save(payload)
      await ctx.onReload()
      ctx.onSuccess(`Pengaturan "${payload.name}" berhasil dibuat.`)
      return true
    } catch (e) {
      ctx.onError(getErrorMessage(e))
      return false
    } finally {
      creating.value = false
    }
  }

  return {
    savingName,
    uploadingName,
    deletingName,
    creating,
    busy,
    validateContext,
    saveInline,
    updateSetting,
    uploadFile,
    removeOverride,
    createSetting,
  }
}
