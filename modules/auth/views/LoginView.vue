<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useAuthStore } from '../stores/auth.store'
import { env } from '@/core/config/env'
import { isSafeRedirect } from '@/core/utils/redirect'
import { getApiErrorMessage } from '@/core/api/errors'
import { commonRules, useFormValidation } from '@/shared/composables/useFormValidation'
import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseButton from '@/shared/components/ui/form/BaseButton.vue'
import { UserRoundCheckIcon, UserRoundKeyIcon } from '@lucide/vue'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const useDemoCredentials = env.useMock
const currentYear = new Date().getFullYear()

const { form, errors, validateForm, setErrorsFromResponse } = useFormValidation(
  {
    identity: useDemoCredentials ? 'admin@cakra.test' : '',
    password: useDemoCredentials ? 'password' : '',
  },
  {
    identity: [commonRules.required('Email atau username wajib diisi.')],
    password: [commonRules.required('Password wajib diisi.')],
  }
)

const loading = ref(false)
const generalError = ref('')
const remember = ref(false) // TODO: kirim ke backend jika endpoint /auth/login mendukung "remember".
const capsLockOn = ref(false)

const identityRef = ref<InstanceType<typeof BaseInput> | null>(null)
const alertRef = ref<HTMLElement | null>(null)

/** Banner "sesi habis" jika datang dari interceptor logout paksa. */
const sessionExpired = computed(() => route.query.reason === 'expired')

onMounted(() => {
  // Autofocus hanya di perangkat dengan pointer presisi (desktop).
  // Di mobile, autofocus memunculkan keyboard dan menutup form.
  const hasFinePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches
  if (hasFinePointer) identityRef.value?.$el?.querySelector?.('input')?.focus?.()
})

/** Peringatan Caps Lock. getModifierState didukung semua browser modern. */
function syncCapsLock(event: KeyboardEvent): void {
  if (typeof event.getModifierState === 'function') {
    capsLockOn.value = event.getModifierState('CapsLock')
  }
}

async function handleSubmit(): Promise<void> {
  if (loading.value || !validateForm()) return

  loading.value = true
  generalError.value = ''

  try {
    await auth.login({ identity: form.identity.trim(), password: form.password })
    const redirect = route.query.redirect
    await router.push(isSafeRedirect(redirect) ? redirect : '/')
  } catch (err: unknown) {
    if (!setErrorsFromResponse(err)) {
      generalError.value = getApiErrorMessage(err, 'Gagal masuk ke sistem.')
      // Pindahkan fokus ke pesan error agar terbaca screen reader.
      await nextTick()
      alertRef.value?.focus()
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="grid min-h-screen lg:grid-cols-2">
    <!-- ============================= -->
    <!-- Branding panel (desktop)      -->
    <!-- ============================= -->
    <aside
      class="relative hidden overflow-hidden bg-primary-700 bg-linear-to-br from-primary-700 via-primary-600 to-indigo-700 p-10 text-white lg:flex lg:flex-col lg:justify-between"
      aria-hidden="true"
    >
      <div class="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
      <div class="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />

      <div class="relative flex items-center gap-3 font-bold">
        <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">CE</div>
        Cakra Enterprise
      </div>

      <div class="relative space-y-3">
        <p class="text-3xl font-bold leading-tight">
          Kelola operasional bisnis
          <br />
          dalam satu platform.
        </p>
        <p class="text-sm text-white/70">Aman, terukur, dan siap skala.</p>
      </div>

      <p class="relative text-xs text-white/50">© {{ currentYear }} Cakra Enterprise · v{{ env.appVersion }}</p>
    </aside>

    <!-- ============================= -->
    <!-- Form panel                    -->
    <!-- ============================= -->
    <main class="flex items-center justify-center bg-slate-50 px-6 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div class="login-card-enter w-full max-w-sm">
        <!-- Logo ringkas (mobile, karena panel branding disembunyikan) -->
        <div class="mb-6 flex items-center justify-center gap-3 font-bold text-slate-800 lg:hidden">
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white">CE</div>
          Cakra Enterprise
        </div>

        <header class="mb-6 text-center lg:text-left">
          <h1 class="text-xl font-bold text-slate-800">Masuk ke akun Anda</h1>
          <p class="mt-1 text-sm text-slate-500">Gunakan akun terdaftar untuk melanjutkan ke Cakra Enterprise.</p>
        </header>

        <!-- Banner sesi habis -->
        <div
          v-if="sessionExpired && !generalError"
          role="status"
          class="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700"
        >
          Sesi Anda telah berakhir. Silakan masuk kembali.
        </div>

        <!-- Error umum -->
        <div
          v-if="generalError"
          ref="alertRef"
          role="alert"
          tabindex="-1"
          class="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-600 outline-none"
        >
          {{ generalError }}
        </div>

        <form class="space-y-4" novalidate :aria-busy="loading" @submit.prevent="handleSubmit">
          <fieldset :disabled="loading" class="m-0 min-w-0 space-y-4 border-0 p-0">
            <legend class="sr-only">Form masuk</legend>

            <BaseInput
              ref="identityRef"
              v-model="form.identity"
              label="Email atau Username"
              type="text"
              placeholder="nama@perusahaan.com"
              autocomplete="username"
              autocapitalize="none"
              autocorrect="off"
              inputmode="email"
              spellcheck="false"
              :icon="UserRoundCheckIcon"
              :error="errors.identity"
              required
            />

            <div @keydown="syncCapsLock" @keyup="syncCapsLock" @focusout="capsLockOn = false">
              <BaseInput
                v-model="form.password"
                label="Password"
                type="password"
                :icon="UserRoundKeyIcon"
                placeholder="••••••••"
                autocomplete="current-password"
                revealable
                :error="errors.password"
                required
              />
              <p v-if="capsLockOn" role="status" class="mt-1.5 text-[11px] font-medium text-amber-600">Caps Lock sedang aktif.</p>
            </div>

            <div class="flex items-center justify-between text-xs">
              <label class="inline-flex cursor-pointer items-center gap-2 text-slate-600">
                <input
                  v-model="remember"
                  type="checkbox"
                  class="h-3.5 w-3.5 rounded border-slate-300 text-primary-600 focus:ring-primary-500/30"
                />
                Ingat saya
              </label>
              <RouterLink to="/forgot-password" class="font-medium text-primary-600 hover:text-primary-700">Lupa password?</RouterLink>
            </div>

            <BaseButton type="submit" class="w-full" :loading="loading">
              {{ loading ? 'Memproses…' : 'Masuk' }}
            </BaseButton>
          </fieldset>
        </form>

        <!-- Info kredensial demo (hanya mode mock) -->
        <p v-if="useDemoCredentials" class="mt-4 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
          <span class="font-semibold text-slate-700">Mode demo:</span>
          admin@cakra.test / password
        </p>

        <p class="mt-6 text-center text-[11px] text-slate-400">
          Dengan masuk, Anda menyetujui
          <!-- TODO: ganti dengan route kebijakan privasi / syarat layanan yang sebenarnya -->
          <a href="#" class="underline hover:text-slate-600" @click.prevent>Kebijakan Privasi</a>
          dan
          <a href="#" class="underline hover:text-slate-600" @click.prevent>Syarat Layanan</a>
          .
        </p>
      </div>
    </main>
  </div>
</template>

<!-- Sengaja TIDAK scoped: Vue menulis ulang nama @keyframes pada style scoped,
     sedangkan class animasi ini dipakai langsung di template. -->
<style>
@keyframes login-fade-up {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: no-preference) {
  .login-card-enter {
    animation: login-fade-up 0.4s ease-out both;
  }
}
</style>
