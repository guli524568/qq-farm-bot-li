<script setup lang="ts">
import type { Theme } from '@/utils/theme'
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import api, { getApiErrorMessage } from '@/api'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import ThemePalette from '@/components/ThemePalette.vue'
import { useAppStore } from '@/stores/app'
import { getPlatformLabel, useAccountStore } from '@/stores/account'
import { useStatusStore } from '@/stores/status'
import { useToastStore } from '@/stores/toast'
import { useUserStore } from '@/stores/user'

interface AnnouncementItem {
  id: string
  title: string
  content: string
  type?: 'info' | 'warning' | 'success'
  enabled: boolean
  showOnLogin?: boolean
  createdAt: number
  updatedAt?: number
}

interface PresetServerItem {
  id: string
  name: string
  desc?: string
  host?: string
  domain?: string
  port?: number
  [key: string]: any
}

interface BagSeedItem {
  id: number
  name?: string
  count: number
  plantSize: number
  season?: number
  [key: string]: any
}

const router = useRouter()
const appStore = useAppStore()
const accountStore = useAccountStore()
const statusStore = useStatusStore()
const toastStore = useToastStore()
const userStore = useUserStore()

const currentAccountId = computed(() => accountStore.currentAccountId)
const currentAccount = computed(() => accountStore.currentAccount)
const currentPlatformLabel = computed(() => getPlatformLabel(currentAccount.value?.platform))
const currentAccountName = computed(() => {
  const acc = currentAccount.value
  if (!acc)
    return '未选择账号'
  return acc.name || acc.nick || acc.uin || acc.id || '未命名账号'
})

const activeSection = ref<string>('general')
const settingsNav = computed(() => {
  const items = [
    { id: 'general', label: '常规', icon: 'i-carbon-settings' },
    { id: 'account', label: '账户', icon: 'i-carbon-user' },
    { id: 'network', label: '网络与代理', icon: 'i-carbon-network-4' },
  ]
  if (userStore.isAdmin)
    items.push({ id: 'announcement', label: '公告管理', icon: 'i-carbon-notification' })
  items.push({ id: 'about', label: '关于', icon: 'i-carbon-information' })
  return items
})

function selectSection(id: string) {
  activeSection.value = id
}

// ---------------- 常规设置 ----------------
const generalSaving = ref(false)
const generalConfig = reactive({
  autoStart: false,
  checkInterval: 60,
  logLevel: 'info',
  logRetainDays: 7,
  theme: appStore.currentTheme as Theme,
})

const themeOptions = [
  { label: '经典蓝', value: 'blue' },
  { label: '翡翠绿', value: 'emerald' },
  { label: '蜜桃粉', value: 'pink' },
  { label: '落日橙', value: 'orange' },
  { label: '薰衣紫', value: 'purple' },
  { label: '深海青', value: 'cyan' },
  { label: '琥珀金', value: 'amber' },
  { label: '暗夜黑', value: 'dark' },
]

const logLevelOptions = [
  { label: '调试 (debug)', value: 'debug' },
  { label: '信息 (info)', value: 'info' },
  { label: '警告 (warn)', value: 'warn' },
  { label: '错误 (error)', value: 'error' },
]

watch(() => appStore.currentTheme, (val) => {
  generalConfig.theme = val
})

async function loadGeneralConfig() {
  try {
    const res = await api.get('/api/config')
    const cfg = res.data?.data || res.data || {}
    if (typeof cfg.autoStart === 'boolean')
      generalConfig.autoStart = cfg.autoStart
    if (cfg.checkInterval)
      generalConfig.checkInterval = Number(cfg.checkInterval) || 60
    if (cfg.logLevel)
      generalConfig.logLevel = cfg.logLevel
    if (cfg.logRetainDays)
      generalConfig.logRetainDays = Number(cfg.logRetainDays) || 7
  } catch {
    // 静默失败，使用默认配置
  }
}

async function saveGeneralConfig() {
  generalSaving.value = true
  try {
    await api.post('/api/config', {
      autoStart: generalConfig.autoStart,
      checkInterval: Number(generalConfig.checkInterval) || 60,
      logLevel: generalConfig.logLevel,
      logRetainDays: Number(generalConfig.logRetainDays) || 7,
    })
    appStore.applyTheme(generalConfig.theme)
    toastStore.success('常规设置已保存')
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '保存失败'))
  } finally {
    generalSaving.value = false
  }
}

// ---------------- 账户与续费 ----------------
const showPasswordModal = ref(false)
const passwordForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
})
const passwordSaving = ref(false)

const renewCode = ref('')
const renewing = ref(false)
const accountQuotaInfo = computed(() => {
  const info = userStore.userInfo as any
  const quota = Number(info?.accountQuota ?? userStore.accountQuota ?? 1)
  const used = Number(info?.accountCount ?? accountStore.accounts.length ?? 0)
  return {
    quota: userStore.isAdmin ? '不限' : quota,
    used,
    expiresAt: info?.expiresAt ?? null,
    isPermanent: info?.isPermanent ?? info?.expiresAt == null,
  }
})

function formatExpiry() {
  if (userStore.isAdmin)
    return '管理员不限期'
  if (accountQuotaInfo.value.isPermanent || !accountQuotaInfo.value.expiresAt)
    return '永久有效'
  return new Date(accountQuotaInfo.value.expiresAt).toLocaleString('zh-CN', { hour12: false })
}

async function submitPasswordChange() {
  if (!passwordForm.oldPassword || !passwordForm.newPassword) {
    toastStore.warning('请填写完整密码信息')
    return
  }
  if (passwordForm.newPassword.length < 6) {
    toastStore.warning('新密码长度至少 6 位')
    return
  }
  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    toastStore.warning('两次输入的新密码不一致')
    return
  }
  passwordSaving.value = true
  try {
    await api.post('/api/auth/change-password', {
      oldPassword: passwordForm.oldPassword,
      newPassword: passwordForm.newPassword,
    })
    toastStore.success('密码修改成功')
    showPasswordModal.value = false
    passwordForm.oldPassword = ''
    passwordForm.newPassword = ''
    passwordForm.confirmPassword = ''
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '密码修改失败'))
  } finally {
    passwordSaving.value = false
  }
}

async function submitSelfRenew() {
  const code = renewCode.value.trim()
  if (!code) {
    toastStore.warning('请输入续费卡密')
    return
  }
  renewing.value = true
  try {
    const res = await api.post('/api/auth/renew', { cardCode: code })
    const data = res.data?.data || {}
    if (data.cardType === 'quota')
      toastStore.success('续费成功，账号配额已增加')
    else
      toastStore.success('续费成功，有效期已更新')
    renewCode.value = ''
    await userStore.fetchUserInfo()
    await accountStore.fetchAccounts()
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '续费失败'))
  } finally {
    renewing.value = false
  }
}

function handleLogout() {
  userStore.logout()
  router.push('/login')
}

// ---------------- 我的 Token（普通用户 / 通用） ----------------
const tokenLoading = ref(false)
const myApiToken = ref('')
const tokenVisible = ref(false)

async function loadMyToken() {
  if (userStore.isAdmin)
    return
  tokenLoading.value = true
  try {
    const res = await api.get('/api/auth/my-token')
    myApiToken.value = res.data?.data?.token || res.data?.token || ''
  } catch {
    myApiToken.value = ''
  } finally {
    tokenLoading.value = false
  }
}

async function resetMyToken() {
  if (!window.confirm('确定重置你的 API Token 吗？重置后旧 Token 立即失效。'))
    return
  tokenLoading.value = true
  try {
    const res = await api.post('/api/auth/my-token/reset')
    myApiToken.value = res.data?.data?.token || res.data?.token || ''
    toastStore.success('Token 已重置')
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '重置 Token 失败'))
  } finally {
    tokenLoading.value = false
  }
}

async function copyMyToken() {
  if (!myApiToken.value) {
    toastStore.warning('暂无 Token')
    return
  }
  try {
    await navigator.clipboard.writeText(myApiToken.value)
  } catch {
    const input = document.createElement('textarea')
    input.value = myApiToken.value
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
  }
  toastStore.success('Token 已复制')
}

// ---------------- 网络与代理 / 服务器预设 ----------------
const networkSaving = ref(false)
const proxyForm = reactive({
  httpProxy: '',
  httpsProxy: '',
  noProxy: '',
})
const selectedPresetId = ref('')
const presets = ref<PresetServerItem[]>([])
const presetLoading = ref(false)
const customServer = reactive({
  domain: '',
  port: 443 })

async function loadNetworkSettings() {
  try {
    const res = await api.get('/api/settings/proxy')
    const cfg = res.data?.data || res.data || {}
    proxyForm.httpProxy = cfg.httpProxy || cfg.HTTP_PROXY || ''
    proxyForm.httpsProxy = cfg.httpsProxy || cfg.HTTPS_PROXY || ''
    proxyForm.noProxy = cfg.noProxy || cfg.NO_PROXY || ''
  } catch {
    // ignore
  }
}

async function saveNetworkSettings() {
  networkSaving.value = true
  try {
    await api.post('/api/settings/proxy', {
      httpProxy: proxyForm.httpProxy.trim(),
      httpsProxy: proxyForm.httpsProxy.trim(),
      noProxy: proxyForm.noProxy.trim(),
    })
    toastStore.success('代理设置已保存')
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '保存代理设置失败'))
  } finally {
    networkSaving.value = false
  }
}

async function loadPresets() {
  presetLoading.value = true
  try {
    const res = await api.get('/api/server-presets')
    const list = res.data?.data || res.data || []
    presets.value = Array.isArray(list) ? list : []
  } catch {
    presets.value = []
  } finally {
    presetLoading.value = false
  }
}

async function applyPreset(preset: PresetServerItem) {
  selectedPresetId.value = preset.id
  try {
    await api.post('/api/server-presets/select', { presetId: preset.id })
    toastStore.success(`已切换到「${preset.name}」`)
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '切换服务器失败'))
  }
}

async function saveCustomServer() {
  if (!customServer.domain.trim()) {
    toastStore.warning('请填写服务器域名')
    return
  }
  try {
    await api.post('/api/settings/server', {
      domain: customServer.domain.trim(),
      port: Number(customServer.port) || 443,
    })
    toastStore.success('自定义服务器已保存')
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '保存服务器失败'))
  }
}

// ---------------- 公告管理（仅管理员） ----------------
const announcements = ref<AnnouncementItem[]>([])
const announcementLoading = ref(false)
const announcementSaving = ref(false)
const showAnnouncementModal = ref(false)
const editingAnnouncementId = ref<string | null>(null)
const announcementForm = reactive({
  title: '',
  content: '',
  type: 'info' as 'info' | 'warning' | 'success',
  enabled: true,
  showOnLogin: false,
})

const announcementTypeOptions = [
  { label: '普通通知', value: 'info' },
  { label: '重要提醒', value: 'warning' },
  { label: '好消息', value: 'success' },
]

async function loadAnnouncements() {
  if (!userStore.isAdmin)
    return
  announcementLoading.value = true
  try {
    const res = await api.get('/api/admin/announcements')
    const list = res.data?.data?.announcements || res.data?.announcements || []
    announcements.value = Array.isArray(list) ? list : []
  } catch {
    announcements.value = []
  } finally {
    announcementLoading.value = false
  }
}

function openCreateAnnouncement() {
  editingAnnouncementId.value = null
  announcementForm.title = ''
  announcementForm.content = ''
  announcementForm.type = 'info'
  announcementForm.enabled = true
  announcementForm.showOnLogin = false
  showAnnouncementModal.value = true
}

function openEditAnnouncement(item: AnnouncementItem) {
  editingAnnouncementId.value = item.id
  announcementForm.title = item.title
  announcementForm.content = item.content
  announcementForm.type = item.type || 'info'
  announcementForm.enabled = item.enabled
  announcementForm.showOnLogin = Boolean(item.showOnLogin)
  showAnnouncementModal.value = true
}

async function saveAnnouncement() {
  if (!announcementForm.title.trim() || !announcementForm.content.trim()) {
    toastStore.warning('请填写公告标题和内容')
    return
  }
  announcementSaving.value = true
  try {
    const payload = {
      title: announcementForm.title.trim(),
      content: announcementForm.content.trim(),
      type: announcementForm.type,
      enabled: announcementForm.enabled,
      showOnLogin: announcementForm.showOnLogin,
    }
    if (editingAnnouncementId.value)
      await api.put(`/api/admin/announcements/${editingAnnouncementId.value}`, payload)
    else
      await api.post('/api/admin/announcements', payload)
    toastStore.success('公告已保存')
    showAnnouncementModal.value = false
    await loadAnnouncements()
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '保存公告失败'))
  } finally {
    announcementSaving.value = false
  }
}

async function toggleAnnouncement(item: AnnouncementItem) {
  try {
    await api.put(`/api/admin/announcements/${item.id}`, { enabled: !item.enabled })
    item.enabled = !item.enabled
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '更新状态失败'))
  }
}

async function deleteAnnouncement(item: AnnouncementItem) {
  if (!window.confirm(`确定删除公告「${item.title}」吗？`))
    return
  try {
    await api.delete(`/api/admin/announcements/${item.id}`)
    announcements.value = announcements.value.filter(a => a.id !== item.id)
    toastStore.success('公告已删除')
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '删除公告失败'))
  }
}

// ---------------- 背包种子（当前账号） ----------------
const bagSeeds = ref<BagSeedItem[]>([])
const bagSeedsLoading = ref(false)
const bagSeedsError = ref<string | null>(null)
const bagSeedsLoadedAccountId = ref('')
let bagSeedsRequestAccountId = ''
let bagSeedsRequestRevision = 0
const seedOptions = ref<any[]>([])
const seedOptionsLoading = ref(false)
const seedOptionsLoadedAccountId = ref('')
let seedOptionsRequestAccountId = ''
let seedOptionsRequestRevision = 0
let plantConfigPromise: Promise<void> | null = null

function ensurePlantConfigLoaded() {
  if (!plantConfigPromise) {
    plantConfigPromise = loadPlantConfig().catch(() => {
      plantConfigPromise = null
    })
  }
  return plantConfigPromise
}

async function loadPlantConfig() {
  if (seedOptionsLoadedAccountId.value && seedOptionsLoadedAccountId.value === currentAccountId.value)
    return
  const accountId = currentAccountId.value
  if (!accountId || !isAccountConnected(accountId) || seedOptionsRequestAccountId === accountId)
    return
  const requestRevision = ++seedOptionsRequestRevision
  seedOptionsRequestAccountId = accountId
  seedOptionsLoading.value = true
  try {
    const res = await api.get('/api/plant/config', {
      headers: { 'x-account-id': accountId },
      skipErrorToast: true,
    } as any)
    if (requestRevision !== seedOptionsRequestRevision || accountId !== currentAccountId.value)
      return
    if (res.data?.ok) {
      const data = res.data.data || {}
      seedOptions.value = Array.isArray(data) ? data : (data.seeds || data.list || [])
      seedOptionsLoadedAccountId.value = accountId
    }
  } catch {
    if (requestRevision === seedOptionsRequestRevision && accountId === currentAccountId.value)
      seedOptions.value = []
  } finally {
    if (seedOptionsRequestAccountId === accountId)
      seedOptionsRequestAccountId = ''
    if (requestRevision === seedOptionsRequestRevision)
      seedOptionsLoading.value = false
  }
}

function isAccountConnected(accountId: string) {
  const accounts = accountStore.accounts || []
  const found = accounts.find((a: any) => String(a.id) === String(accountId))
  if (found && typeof found.connected === 'boolean')
    return found.connected
  return currentAccountId.value === accountId && Boolean(statusStore.status?.connection?.connected)
}

function getApiErrorMessageSafe(e: any, fallback: string) {
  return getApiErrorMessage(e, fallback)
}

async function fetchBagSeeds(accountId = currentAccountId.value) {
  if (
    !accountId
    || !isAccountConnected(accountId)
    || bagSeedsRequestAccountId === accountId
    || bagSeedsLoadedAccountId.value === accountId
  ) {
    return
  }
  const requestRevision = ++bagSeedsRequestRevision
  bagSeedsRequestAccountId = accountId
  bagSeedsLoading.value = true
  bagSeedsError.value = null
  ensurePlantConfigLoaded()
  try {
    const res = await api.get('/api/bag/seeds', {
      headers: { 'x-account-id': accountId },
      skipErrorToast: true,
    } as any)
    if (requestRevision !== bagSeedsRequestRevision || accountId !== currentAccountId.value)
      return
    if (res.data.ok) {
      bagSeeds.value = (res.data.data || []).filter((seed: BagSeedItem) => seed.plantSize >= 1)
    }
    else {
      bagSeeds.value = []
      bagSeedsError.value = getApiErrorMessage(res.data, '加载失败')
      bagSeedsLoadedAccountId.value = accountId
    }
    if (accountId === currentAccountId.value)
      bagSeedsLoadedAccountId.value = accountId
  }
  catch (e: any) {
    e.message = getApiErrorMessageSafe(e, '加载失败')
    if (requestRevision === bagSeedsRequestRevision && accountId === currentAccountId.value) {
      bagSeedsError.value = e.message || '加载失败'
      bagSeeds.value = []
    }
  }
  finally {
    if (bagSeedsRequestAccountId === accountId)
      bagSeedsRequestAccountId = ''
    if (requestRevision === bagSeedsRequestRevision)
      bagSeedsLoading.value = false
  }
}

watch(currentAccountId, (accountId) => {
  bagSeeds.value = []
  bagSeedsError.value = null
  bagSeedsLoadedAccountId.value = ''
  seedOptions.value = []
  seedOptionsLoadedAccountId.value = ''
  if (accountId) {
    void ensurePlantConfigLoaded()
    void fetchBagSeeds(accountId)
  }
}, { immediate: true })

// ---------------- 自动离线托管 ----------------
const offlineSaving = ref(false)
const offlineTesting = ref(false)
const offlineConfig = reactive({
  enabled: false,
  delayMinutes: 5,
  keepOnline: false })

async function loadOfflineConfig() {
  try {
    const res = await api.get('/api/settings/offline')
    const data = res.data?.data || res.data || {}
    offlineConfig.enabled = Boolean(data.enabled)
    offlineConfig.delayMinutes = Number(data.delayMinutes ?? data.delay ?? 5) || 5
    offlineConfig.keepOnline = Boolean(data.keepOnline)
  } catch {
    // ignore
  }
}

async function saveOfflineConfig() {
  offlineSaving.value = true
  try {
    await api.post('/api/settings/offline', {
      enabled: offlineConfig.enabled,
      delayMinutes: Number(offlineConfig.delayMinutes) || 5,
      keepOnline: offlineConfig.keepOnline,
    })
    toastStore.success('离线托管设置已保存')
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '保存失败'))
  } finally {
    offlineSaving.value = false
  }
}

async function testOfflineNotify() {
  offlineTesting.value = true
  try {
    await api.post('/api/settings/offline/test')
    toastStore.success('测试通知已发送')
  } catch (e: any) {
    toastStore.error(getApiErrorMessage(e, '发送测试通知失败'))
  } finally {
    offlineTesting.value = false
  }
}

// ---------------- 定时刷新 ----------------
let refreshTimer: ReturnType<typeof setInterval> | null = null

onMounted(async () => {
  if (!userStore.userInfo)
    await userStore.fetchUserInfo()
  await accountStore.fetchAccounts()
  await Promise.all([
    loadGeneralConfig(),
    loadNetworkSettings(),
    loadPresets(),
    loadOfflineConfig(),
    loadMyToken(),
    loadAnnouncements(),
  ])
  refreshTimer = setInterval(() => {
    if (document.hidden)
      return
    if (currentAccountId.value)
      void fetchBagSeeds(currentAccountId.value)
  }, 30000)
})

onUnmounted(() => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
})
</script>

<template>
  <div class="settings-page">
    <header class="settings-header">
      <div>
        <h1>设置</h1>
        <p>个性化你的界面主题、账号安全与托管参数</p>
      </div>
    </header>

    <div class="settings-layout">
      <aside class="settings-sidebar">
        <nav class="settings-nav" aria-label="设置分区">
          <button
            v-for="item in settingsNav"
            :key="item.id"
            type="button"
            class="settings-nav__item"
            :class="{ 'settings-nav__item--active': activeSection === item.id }"
            @click="selectSection(item.id)"
          >
            <span :class="item.icon" class="settings-nav__icon" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </button>
        </nav>
      </aside>

      <div class="settings-content">
        <!-- 常规设置 -->
        <BaseCard v-if="activeSection === 'general'" class="settings-section">
          <div class="section-title">
            <h2>常规设置</h2>
            <p>界面主题、自动启动与日志偏好</p>
          </div>

          <div class="form-stack">
            <div class="form-row">
              <div class="form-label">
                <strong>界面主题</strong>
                <span>切换全局配色风格，立即生效</span>
              </div>
              <BaseSelect v-model="generalConfig.theme" :options="themeOptions" class="w-48" />
            </div>

            <div class="theme-preview">
              <ThemePalette :current="generalConfig.theme" @select="t => (generalConfig.theme = t)" />
            </div>

            <div class="form-row">
              <div class="form-label">
                <strong>启动后自动运行</strong>
                <span>服务启动后自动开始当前账号的托管任务</span>
              </div>
              <BaseSwitch v-model="generalConfig.autoStart" />
            </div>

            <div class="form-row">
              <div class="form-label">
                <strong>巡查间隔（秒）</strong>
                <span>自动检查农场状态的基础间隔</span>
              </div>
              <input
                v-model.number="generalConfig.checkInterval"
                type="number"
                min="10"
                max="3600"
                class="number-input"
              >
            </div>

            <div class="form-row">
              <div class="form-label">
                <strong>日志级别</strong>
                <span>调整运行日志的详细程度</span>
              </div>
              <BaseSelect v-model="generalConfig.logLevel" :options="logLevelOptions" class="w-48" />
            </div>

            <div class="form-row">
              <div class="form-label">
                <strong>日志保留天数</strong>
                <span>超过天数的旧日志会自动清理</span>
              </div>
              <input
                v-model.number="generalConfig.logRetainDays"
                type="number"
                min="1"
                max="90"
                class="number-input"
              >
            </div>
          </div>

          <div class="section-footer">
            <BaseButton variant="primary" :loading="generalSaving" @click="saveGeneralConfig">
              保存常规设置
            </BaseButton>
          </div>
        </BaseCard>

        <!-- 账户设置 -->
        <div v-else-if="activeSection === 'account'" class="space-y-6">
          <BaseCard class="settings-section">
            <div class="section-title">
              <h2>登录身份与有效期</h2>
              <p>查看当前登录账户的权限与使用权益</p>
            </div>
            <div class="account-info-card">
              <div class="account-avatar-lg">
                {{ (userStore.username || '用').slice(0, 1).toUpperCase() }}
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <strong class="text-base">{{ userStore.username || '未登录' }}</strong>
                  <span class="role-pill" :class="{ admin: userStore.isAdmin }">
                    {{ userStore.isAdmin ? '管理员' : '普通用户' }}
                  </span>
                </div>
                <div class="mt-2 grid gap-2 text-xs text-gray-500 sm:grid-cols-2 dark:text-gray-400">
                  <div>有效期：{{ formatExpiry() }}</div>
                  <div>账号配额：{{ accountQuotaInfo.used }} / {{ accountQuotaInfo.quota }}</div>
                </div>
              </div>
            </div>
            <div class="mt-4 flex flex-wrap gap-2">
              <BaseButton variant="secondary" size="sm" @click="showPasswordModal = true">
                修改密码
              </BaseButton>
              <BaseButton variant="ghost" size="sm" @click="handleLogout">
                退出登录
              </BaseButton>
              <BaseButton
                v-if="userStore.isAdmin"
                variant="ghost"
                size="sm"
                @click="router.push('/users')"
              >
                前往用户与卡密后台
              </BaseButton>
            </div>
          </BaseCard>

          <BaseCard v-if="!userStore.isAdmin" class="settings-section">
            <div class="section-title">
              <h2>卡密自助续费</h2>
              <p>时间卡延长使用有效期，额度卡增加可绑定农场账号数量</p>
            </div>
            <div class="flex gap-2 flex-col sm:flex-row">
              <BaseInput
                v-model="renewCode"
                placeholder="输入时间卡密或额度卡密"
                class="flex-1"
                :disabled="renewing"
              />
              <BaseButton variant="primary" :loading="renewing" @click="submitSelfRenew">
                {{ renewing ? '核销中…' : '立即续费' }}
              </BaseButton>
            </div>
          </BaseCard>

          <BaseCard v-if="!userStore.isAdmin" class="settings-section">
            <div class="section-title">
              <h2>我的 API Token</h2>
              <p>用于外部工具按你的账号权限调用接口，请勿泄露给他人</p>
            </div>
            <div class="flex gap-2 flex-col sm:flex-row">
              <input
                :type="tokenVisible ? 'text' : 'password'"
                :value="tokenLoading ? '加载中…' : (myApiToken || '暂无 Token')"
                readonly
                class="token-input flex-1"
              >
              <div class="flex gap-2">
                <BaseButton variant="ghost" size="sm" @click="tokenVisible = !tokenVisible">
                  {{ tokenVisible ? '隐藏' : '显示' }}
                </BaseButton>
                <BaseButton variant="secondary" size="sm" @click="copyMyToken">
                  复制
                </BaseButton>
                <BaseButton variant="ghost" size="sm" :disabled="tokenLoading" @click="resetMyToken">
                  重置
                </BaseButton>
              </div>
            </div>
          </BaseCard>

          <BaseCard class="settings-section">
            <div class="section-title">
              <h2>当前托管账号</h2>
              <p>你当前有权访问的农场账号（共 {{ accountStore.accounts.length }} 个）</p>
            </div>
            <div v-if="accountStore.accounts.length === 0" class="text-sm text-gray-500 py-3">
              暂未绑定农场账号，可在右上角头像菜单中添加。
            </div>
            <div v-else class="account-list">
              <div
                v-for="acc in accountStore.accounts"
                :key="acc.id"
                class="account-list-item"
              >
                <div class="min-w-0 flex flex-1 items-center gap-3">
                  <div class="h-10 w-10 flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-100 sm:h-12 sm:w-12 dark:bg-gray-700">
                    <img
                      v-if="acc.avatar"
                      :src="acc.avatar"
                      :alt="acc.name || acc.nick || '账号头像'"
                      class="h-full w-full object-cover"
                    >
                    <span v-else class="text-sm font-semibold text-gray-500">
                      {{ (acc.name || acc.nick || acc.uin || '账').slice(0, 1) }}
                    </span>
                  </div>
                  <div class="min-w-0">
                    <div class="truncate font-medium text-sm">
                      {{ acc.name || acc.nick || acc.uin || acc.id }}
                    </div>
                    <div class="text-xs text-gray-500">
                      {{ getPlatformLabel(acc.platform) }} · {{ acc.uin || acc.id }}
                    </div>
                  </div>
                </div>
                <span class="text-xs text-emerald-600" v-if="acc.id === currentAccountId">当前使用</span>
              </div>
            </div>

            <div v-if="currentAccountId && bagSeeds.length" class="mt-5 border-t border-gray-100 pt-4 dark:border-gray-700">
              <div class="mb-2 text-xs font-semibold text-gray-500">当前账号背包种子（{{ bagSeeds.length }} 种）</div>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="seed in bagSeeds.slice(0, 30)"
                  :key="seed.id"
                  class="rounded-md bg-gray-100 px-2 py-1 text-xs dark:bg-gray-700"
                >
                  {{ seed.name || `种子#${seed.id}` }} ×{{ seed.count }}
                </span>
              </div>
              <div v-if="bagSeedsError" class="mt-2 text-xs text-red-500">{{ bagSeedsError }}</div>
            </div>
          </BaseCard>
        </div>

        <!-- 网络与代理 -->
        <div v-else-if="activeSection === 'network'" class="space-y-6">
          <BaseCard class="settings-section">
            <div class="section-title">
              <h2>网络代理</h2>
              <p>配置 HTTP / HTTPS 代理，适用于网络受限环境</p>
            </div>
            <div class="form-stack">
              <div class="field-block">
                <label>HTTP 代理</label>
                <BaseInput v-model="proxyForm.httpProxy" placeholder="例如 http://127.0.0.1:7890" />
              </div>
              <div class="field-block">
                <label>HTTPS 代理</label>
                <BaseInput v-model="proxyForm.httpsProxy" placeholder="留空则与 HTTP 代理一致" />
              </div>
              <div class="field-block">
                <label>不走代理地址（NO_PROXY）</label>
                <BaseInput v-model="proxyForm.noProxy" placeholder="例如 localhost,127.0.0.1" />
              </div>
            </div>
            <div class="section-footer">
              <BaseButton variant="primary" :loading="networkSaving" @click="saveNetworkSettings">
                保存代理设置
              </BaseButton>
            </div>
          </BaseCard>

          <BaseCard class="settings-section">
            <div class="section-title">
              <h2>服务器线路</h2>
              <p>选择预设线路或填写自定义服务器域名</p>
            </div>
            <div v-if="presetLoading" class="text-sm text-gray-500">正在加载线路…</div>
            <div v-else-if="presets.length" class="preset-grid">
              <div v-for="preset in presets" :key="preset.id" class="preset-item">
                <div class="min-w-0 flex-1">
                  <div class="font-medium text-sm">{{ preset.name }}</div>
                  <div v-if="preset.desc" class="text-xs text-gray-500">{{ preset.desc }}</div>
                </div>
                <BaseButton
                  size="sm"
                  :variant="selectedPresetId === preset.id ? 'primary' : 'default'"
                  :secondary="selectedPresetId !== preset.id"
                  @click="applyPreset(preset)"
                >
                  {{ selectedPresetId === preset.id ? '当前使用' : '使用' }}
                </BaseButton>
              </div>
            </div>
            <div class="mt-4 border-t border-gray-100 pt-4 dark:border-gray-700">
              <div class="mb-2 text-sm font-medium">自定义服务器</div>
              <div class="flex flex-col gap-2 sm:flex-row">
                <BaseInput v-model="customServer.domain" placeholder="服务器域名" class="flex-1" />
                <BaseInput v-model.number="customServer.port" type="number" placeholder="端口" class="sm:w-28" />
                <BaseButton variant="secondary" @click="saveCustomServer">保存</BaseButton>
              </div>
            </div>
          </BaseCard>

          <BaseCard class="settings-section">
            <div class="section-title">
              <h2>离线托管与通知</h2>
              <p>账号掉线或退出后的托管策略</p>
            </div>
            <div class="form-stack">
              <div class="form-row">
                <div class="form-label">
                  <strong>开启离线托管</strong>
                  <span>页面关闭后继续由服务端托管</span>
                </div>
                <BaseSwitch v-model="offlineConfig.enabled" />
              </div>
              <div class="form-row">
                <div class="form-label">
                  <strong>离线判定延迟（分钟）</strong>
                  <span>超过该时间未活跃视为离线</span>
                </div>
                <input v-model.number="offlineConfig.delayMinutes" type="number" min="1" max="1440" class="number-input" >
              </div>
            </div>
            <div class="section-footer flex-wrap">
              <BaseButton variant="ghost" :loading="offlineTesting" @click="testOfflineNotify">发送测试通知</BaseButton>
              <BaseButton variant="primary" :loading="offlineSaving" @click="saveOfflineConfig">保存离线设置</BaseButton>
            </div>
          </BaseCard>
        </div>

        <!-- 公告管理（仅管理员） -->
        <BaseCard v-else-if="activeSection === 'announcement' && userStore.isAdmin" class="settings-section">
          <div class="section-title flex items-center justify-between">
            <div>
              <h2>公告管理</h2>
              <p>发布公告到侧边栏公告中心，可设置登录时弹窗提醒</p>
            </div>
            <BaseButton variant="primary" size="sm" @click="openCreateAnnouncement">
              发布公告
            </BaseButton>
          </div>
          <div v-if="announcementLoading" class="py-8 text-center text-sm text-gray-500">加载中…</div>
          <div v-else-if="announcements.length === 0" class="py-8 text-center text-sm text-gray-500">暂无公告</div>
          <div v-else class="announcement-list">
            <div v-for="item in announcements" :key="item.id" class="announcement-item">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <strong class="text-sm">{{ item.title }}</strong>
                  <span class="text-xs" :class="item.enabled ? 'text-emerald-600' : 'text-gray-400'">
                    {{ item.enabled ? '已启用' : '已停用' }}
                  </span>
                  <span v-if="item.showOnLogin" class="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] text-blue-600 dark:bg-blue-900/30">登录弹窗</span>
                </div>
                <p class="mt-1 whitespace-pre-wrap text-xs text-gray-500">{{ item.content }}</p>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                <BaseButton size="xs" variant="ghost" @click="toggleAnnouncement(item)">
                  {{ item.enabled ? '停用' : '启用' }}
                </BaseButton>
                <BaseButton size="xs" variant="secondary" @click="openEditAnnouncement(item)">编辑</BaseButton>
                <BaseButton size="xs" variant="ghost" @click="deleteAnnouncement(item)">删除</BaseButton>
              </div>
            </div>
          </div>
        </BaseCard>

        <!-- 关于 -->
        <BaseCard v-else-if="activeSection === 'about'" class="settings-section">
          <div class="section-title">
            <h2>关于本项目</h2>
            <p>版本与开源致谢</p>
          </div>
          <div class="space-y-2 text-sm text-gray-600 dark:text-gray-300">
            <p>本项目基于 QQ 农场自动化开源项目二次定制，支持多用户注册、卡密时长/配额续费、账号归属隔离、主题中心与公告中心。</p>
            <p>基础框架与游戏业务逻辑保留上游 li 分支设计，界面与多用户体系移植自个人定制版。</p>
          </div>
        </BaseCard>
      </div>
    </div>

    <!-- 修改密码弹窗 -->
    <BaseModal :show="showPasswordModal" title="修改登录密码" @close="showPasswordModal = false">
      <div class="space-y-4">
        <div>
          <label class="mb-1.5 block text-xs font-medium">当前密码</label>
          <BaseInput v-model="passwordForm.oldPassword" type="password" placeholder="输入当前密码" />
        </div>
        <div>
          <label class="mb-1.5 block text-xs font-medium">新密码</label>
          <BaseInput v-model="passwordForm.newPassword" type="password" placeholder="至少 6 位" />
        </div>
        <div>
          <label class="mb-1.5 block text-xs font-medium">确认新密码</label>
          <BaseInput v-model="passwordForm.confirmPassword" type="password" placeholder="再次输入新密码" />
        </div>
      </div>
      <template #footer>
        <BaseButton variant="ghost" @click="showPasswordModal = false">取消</BaseButton>
        <BaseButton variant="primary" :loading="passwordSaving" @click="submitPasswordChange">确认修改</BaseButton>
      </template>
    </BaseModal>

    <!-- 公告编辑弹窗 -->
    <BaseModal
      :show="showAnnouncementModal"
      :title="editingAnnouncementId ? '编辑公告' : '发布公告'"
      @close="showAnnouncementModal = false"
    >
      <div class="space-y-4">
        <div>
          <label class="mb-1.5 block text-xs font-medium">公告标题</label>
          <BaseInput v-model="announcementForm.title" placeholder="输入公告标题" />
        </div>
        <div>
          <label class="mb-1.5 block text-xs font-medium">公告类型</label>
          <BaseSelect v-model="announcementForm.type" :options="announcementTypeOptions" />
        </div>
        <div>
          <label class="mb-1.5 block text-xs font-medium">公告内容</label>
          <textarea
            v-model="announcementForm.content"
            rows="5"
            class="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-800"
            placeholder="输入公告正文，支持换行"
          />
        </div>
        <div class="flex items-center justify-between">
          <span class="text-sm">立即启用</span>
          <BaseSwitch v-model="announcementForm.enabled" />
        </div>
        <div class="flex items-center justify-between">
          <span class="text-sm">登录时弹窗提醒（用户可关闭）</span>
          <BaseSwitch v-model="announcementForm.showOnLogin" />
        </div>
      </div>
      <template #footer>
        <BaseButton variant="ghost" @click="showAnnouncementModal = false">取消</BaseButton>
        <BaseButton variant="primary" :loading="announcementSaving" @click="saveAnnouncement">保存公告</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.settings-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px 20px 48px;
}

.settings-header {
  margin-bottom: 20px;
}

.settings-header h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
}

.settings-header p {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--muted-text, #6b7280);
}

.settings-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
  align-items: start;
}

.settings-sidebar {
  position: sticky;
  top: 84px;
}

.settings-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px;
  border-radius: 14px;
  background: var(--surface-1, #fff);
  border: 1px solid var(--surface-border, rgba(0, 0, 0, 0.06));
}

@media (min-width: 1024px) {
  .settings-nav {
    flex-direction: column;
    flex-wrap: nowrap;
  }
}

.settings-nav__item {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--text-secondary, #4b5563);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
}

.settings-nav__item:hover {
  background: var(--surface-2, #f3f4f6);
}

.settings-nav__item--active {
  background: color-mix(in srgb, var(--theme-primary, #3b82f6) 12%, transparent);
  color: var(--theme-primary, #3b82f6);
  font-weight: 600;
}

.settings-nav__icon {
  font-size: 17px;
}

.settings-section {
  padding: 22px;
}

.section-title {
  margin-bottom: 20px;
}

.section-title h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
}

.section-title p {
  margin: 5px 0 0;
  font-size: 12px;
  color: var(--muted-text, #6b7280);
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.form-label {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.form-label strong {
  font-size: 13px;
  font-weight: 600;
}

.form-label span {
  font-size: 12px;
  color: var(--muted-text, #6b7280);
}

.field-block label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
}

.number-input {
  width: 110px;
  height: 36px;
  padding: 0 10px;
  border: 1px solid var(--surface-border, #e5e7eb);
  border-radius: 9px;
  background: var(--input-bg, #fff);
  color: inherit;
  font-size: 13px;
  outline: none;
}

.theme-preview {
  padding: 12px;
  border-radius: 12px;
  background: var(--surface-2, #f9fafb);
}

.section-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px solid var(--surface-border, rgba(0, 0, 0, 0.06));
}

.account-info-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  border-radius: 14px;
  background: var(--surface-2, #f9fafb);
}

.account-avatar-lg {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  flex: none;
  border-radius: 50%;
  background: var(--theme-primary, #3b82f6);
  color: #fff;
  font-size: 20px;
  font-weight: 700;
}

.role-pill {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(59, 130, 246, 0.1);
  color: #2563eb;
  font-size: 11px;
  font-weight: 600;
}

.role-pill.admin {
  background: rgba(139, 92, 246, 0.12);
  color: #7c3aed;
}

.token-input {
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--surface-border, #e5e7eb);
  border-radius: 9px;
  background: var(--input-bg, #fff);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  color: inherit;
}

.account-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.account-list-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--surface-border, #f3f4f6);
}

.preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 10px;
}

.preset-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--surface-border, #e5e7eb);
}

.announcement-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.announcement-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid var(--surface-border, #e5e7eb);
  flex-wrap: wrap;
}

@media (min-width: 1280px) {
  .settings-layout {
    grid-template-columns: 248px minmax(0, 1fr);
  }
}
</style>
