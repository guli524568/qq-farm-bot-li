import type { Theme } from '@/utils/theme'
import { useStorage } from '@vueuse/core'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import api from '@/api'
import { createRequestGuard } from '@/utils/request-guard'
import { applyThemeToDocument, DEFAULT_THEME, isTheme, normalizeTheme, pairedTheme, readSavedTheme, saveTheme, THEMES } from '@/utils/theme'

export type { Theme } from '@/utils/theme'
export type ThemeMode = 'system' | 'light' | 'dark'

function legacyTheme(): Theme {
  try {
    const mode = String(localStorage.getItem('theme_mode') || '').replace(/"/g, '')
    if (mode === 'dark')
      return 'dark-blue'
    if (mode === 'light')
      return 'light-blue'
    if (mode === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
      return 'dark-blue'
  }
  catch { /* Storage or matchMedia can be unavailable in embedded webviews. */ }
  return DEFAULT_THEME
}

export const useAppStore = defineStore('app', () => {
  const sidebarOpen = ref(false)
  // 活动详情有自己的标题栏，打开时布局隐藏通用页头并让活动外壳撑满内容区。
  const activityDetailOpen = ref(false)
  const sidebarCollapsed = useStorage('sidebar_collapsed', false)
  const restoredTheme = readSavedTheme()
  const currentTheme = ref<Theme>(restoredTheme || legacyTheme())
  const showThemePanel = ref(false)
  // 主题是全局单例：本地选择一旦发生，服务端回包就不能再覆盖它。
  const themeGuard = createRequestGuard()
  let hasLocalChoice = restoredTheme !== null
  let lastLight: Theme = THEMES[currentTheme.value].isDark ? pairedTheme(currentTheme.value) : currentTheme.value
  let lastDark: Theme = THEMES[currentTheme.value].isDark ? currentTheme.value : pairedTheme(currentTheme.value)

  const isDark = computed(() => THEMES[currentTheme.value]?.isDark ?? false)

  function syncTheme(theme: Theme) {
    applyThemeToDocument(theme)
    saveTheme(theme)
    if (THEMES[theme].isDark)
      lastDark = theme
    else
      lastLight = theme
  }

  function applyTheme(value: Theme) {
    themeGuard.invalidate()
    hasLocalChoice = true
    const theme = normalizeTheme(value)
    currentTheme.value = theme
    syncTheme(theme)
  }

  async function fetchTheme() {
    if (hasLocalChoice)
      return
    const ticket = themeGuard.next()
    try {
      const res = await api.get('/api/settings')
      const stored = res.data?.data?.ui?.theme
      const theme = isTheme(stored)
        ? stored
        : stored === 'dark' ? 'dark-blue' : stored === 'light' ? 'light-blue' : null
      if (res.data?.ok && theme && !themeGuard.isStale(ticket))
        applyTheme(theme)
    }
    catch {
      // A missing account setting never overrides the local/default palette.
    }
  }

  function toggleThemePanel() {
    showThemePanel.value = !showThemePanel.value
  }

  function toggleDark() {
    applyTheme(THEMES[currentTheme.value].isDark ? lastLight : lastDark)
  }

  function toggleSidebar() {
    sidebarOpen.value = !sidebarOpen.value
  }

  function closeSidebar() {
    sidebarOpen.value = false
  }

  function openSidebar() {
    sidebarOpen.value = true
  }

  function toggleSidebarCollapsed() {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  watch(currentTheme, (value) => {
    themeGuard.invalidate()
    hasLocalChoice = true
    const theme = normalizeTheme(value)
    if (theme !== value)
      currentTheme.value = theme
    syncTheme(theme)
  })

  applyThemeToDocument(currentTheme.value)


  // 兼容旧组件（ThemeSwitcher / GameSpaceSwitch）
  const themeMode = computed<ThemeMode>({
    get: () => (isDark.value ? 'dark' : 'light'),
    set: (m) => applyTheme(m === 'dark' ? 'dark-blue' : 'light-blue'),
  })
  function setThemeMode(mode: ThemeMode | string) {
    applyTheme(mode === 'dark' ? 'dark-blue' : 'light-blue')
  }
  const spaceSwitching = ref(false)

  return {
    themeMode,
    setThemeMode,
    spaceSwitching,
    isDark,
    currentTheme,
    showThemePanel,
    themes: THEMES,
    applyTheme,
    toggleThemePanel,
    toggleDark,
    sidebarOpen,
    sidebarCollapsed,
    activityDetailOpen,
    toggleSidebar,
    closeSidebar,
    openSidebar,
    toggleSidebarCollapsed,
    fetchTheme,
  }
})
