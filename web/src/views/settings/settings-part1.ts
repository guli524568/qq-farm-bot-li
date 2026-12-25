import api from '@/api'
import AccountModal from '@/components/AccountModal.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'
import PageTabs from '@/components/PageTabs.vue'
import AccountKeepAliveCard from '@/components/settings/AccountKeepAliveCard.vue'
import AutomationSettingsForm from '@/components/settings/AutomationSettingsForm.vue'
import BagSeedPriorityItem from '@/components/settings/BagSeedPriorityItem.vue'
import QQBotPushSettings from '@/components/settings/QQBotPushSettings.vue'
import PushChannelsManager from '@/components/settings/PushChannelsManager.vue'
import ReleaseRollbackPanel from '@/components/settings/ReleaseRollbackPanel.vue'
import SmtpSettings from '@/components/settings/SmtpSettings.vue'
import GiftCodeRedeemCard from '@/components/settings/GiftCodeRedeemCard.vue'
import GameResourceSyncPanel from '@/components/settings/GameResourceSyncPanel.vue'
import HarvestLinkSettings from '@/components/settings/HarvestLinkSettings.vue'
import SettingsSection from '@/components/settings/SettingsSection.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import type { ReleasesSummary, RollbackReleaseItem } from '@/components/settings/ReleaseRollbackPanel.vue'
import { NButton } from 'naive-ui/es/button'
import { NTab } from 'naive-ui/es/tabs'
import { NTimePicker } from 'naive-ui/es/time-picker'
import type { CodeHealthItem } from '@/stores/account'
import { useNow } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getApiErrorMessage } from '@/api'
import { getPlatformClass, getPlatformLabel, useAccountStore } from '@/stores/account'
import { useAppUpdateStore } from '@/stores/app-update'
import { normalizeOfflineConfig, useSettingStore } from '@/stores/setting'
import { useQqBotPushStore } from '@/stores/qqBotPush'
import { useStatusStore } from '@/stores/status'
import { useToastStore } from '@/stores/toast'
import { useUserStore } from '@/stores/user'
import { getAccountRuntimeStatus, isAccountActive } from '@/utils/account-runtime'
import { getCredentialStatus, getWxPreflightBadge, getWxPreflightSummary } from '@/utils/credential-status'

export type SettingsTab = 'account' | 'strategy' | 'automation' | 'system'

export interface SeedOptionItem {
  seedId: number
  name: string
  requiredLevel: number
  price: number
  locked?: boolean
  soldOut?: boolean
}

export interface BagSeedItem {
  seedId: number
  name: string
  count: number
  requiredLevel: number
  plantSize: number
  image?: string
}

export interface SectionNavItem {
  id: string
  label: string
}

export interface IncomingCommitItem {
  hash: string
  shortHash: string
  subject: string
  author: string
  timestampMs: number
}

export interface PanelUpdateJob {
  id: string
  pid?: number
  status: 'running' | 'succeeded' | 'failed'
  phase: string
  detail?: string
  startedAt: number
  updatedAt: number
  finishedAt?: number
  exitCode?: number | null
  error?: string
  fromCommit?: string
  targetCommit?: string
  recentLines: string[]
}

export interface SystemUpdateState {
  mode: 'source' | 'docker' | 'binary' | 'unknown'
  gitSupported: boolean
  unsupportedReason: string
  applySupported: boolean
  applyUnsupportedReason: string
  branch: string
  detached: boolean
  commit: string
  shortCommit: string
  commitSubject: string
  startupCommit: string
  needsApply: boolean
  updateHint: string
  hostMaintenance: string
  upstream: string
  remote: string
  remoteBranch: string
  behindCount: number
  aheadCount: number
  dirtyFiles: string[]
  incomingCommits: IncomingCommitItem[]
  canCheck: boolean
  canPull: boolean
  canApply: boolean
  deployBusy: boolean
  lastCheckedAt: number | null
  lastCheckError: string
  lastPulledAt: number | null
  job: PanelUpdateJob | null
  releases: RollbackReleaseItem[]
  releasesSummary: ReleasesSummary
  keepBackups?: boolean
}

export function createSettingsPart1() {
  const fertilizerLandTypeOptions = [
    { label: '蓝晶土地', value: 'blue-crystal' },
    { label: '紫金土地', value: 'purple-gold' },
    { label: '金土地', value: 'gold' },
    { label: '黑土地', value: 'black' },
    { label: '红土地', value: 'red' },
    { label: '普通土地', value: 'normal' },
  ]

  const router = useRouter()

  const route = useRoute()

  const inRanch = computed(() => route.meta.gameSpace === 'ranch')

  const accountStore = useAccountStore()

  const userStore = useUserStore()

  const { isAdmin } = storeToRefs(userStore)

  const settingStore = useSettingStore()

  const statusStore = useStatusStore()

  const qqBotStore = useQqBotPushStore()

  const appUpdateStore = useAppUpdateStore()

  const toast = useToastStore()

  const storedTab = localStorage.getItem('settings-active-tab')

  const settingsTabKeys: SettingsTab[] = ['account', 'strategy', 'automation', 'system']

  const ranchTabKeys: SettingsTab[] = ['account', 'system']

  const queryTab = String(route.query.tab || '')

  const storedInitialTab = settingsTabKeys.includes(queryTab as SettingsTab)
    ? queryTab as SettingsTab
    : storedTab === 'user' ? 'system' : (storedTab as SettingsTab) || 'account'

  const initialTab = inRanch.value && !ranchTabKeys.includes(storedInitialTab) ? 'account' : storedInitialTab

  const activeTab = ref<SettingsTab>(initialTab)

  watch(activeTab, (newTab) => {
    localStorage.setItem('settings-active-tab', newTab)
    if (String(route.query.tab || '') !== newTab) {
      router.replace({
        query: { ...route.query, tab: newTab },
      })
    }
  })

  watch(() => route.query.tab, (value) => {
    const nextTab = String(value || '')
    if (inRanch.value && !ranchTabKeys.includes(nextTab as SettingsTab))
      return
    if (settingsTabKeys.includes(nextTab as SettingsTab) && nextTab !== activeTab.value)
      activeTab.value = nextTab as SettingsTab
  })

  const tabs = [
    { key: 'account', label: '账号管理', icon: 'i-carbon-user-profile' },
    { key: 'strategy', label: '策略设置', icon: 'i-carbon-settings-adjust' },
    { key: 'automation', label: '自动控制', icon: 'i-carbon-settings-adjust' },
    { key: 'system', label: '系统设置', icon: 'i-carbon-settings' },
  ] as const

  const visibleTabs = computed(() => inRanch.value ? tabs.filter(tab => ranchTabKeys.includes(tab.key)) : tabs)

  function setActiveTab(value: string) {
    if (tabs.some(tab => tab.key === value))
      activeTab.value = value as typeof activeTab.value
  }

  const modalVisible = ref(false)

  const modalConfig = ref({
    title: '',
    message: '',
    type: 'primary' as 'primary' | 'danger',
    isAlert: true,
  })

  function showAlert(message: string, type: 'primary' | 'danger' = 'primary') {
    modalConfig.value = {
      title: type === 'danger' ? '错误' : '提示',
      message,
      type,
      isAlert: true,
    }
    modalVisible.value = true
  }

  const { accounts, loading: accountsLoading, currentAccountId, codeHealth } = storeToRefs(accountStore)

  const now = useNow({ interval: 1000 })

  const { status: runtimeStatus } = storeToRefs(statusStore)

  const analyticsSortByMap: Record<string, string> = {
    max_exp: 'exp',
    max_fert_exp: 'fert',
    max_profit: 'profit',
    max_fert_profit: 'fert_profit',
  }

  const automationSaving = ref(false)

  const showModal = ref(false)

  const showDeleteConfirm = ref(false)

  const deleteLoading = ref(false)

  const editingAccount = ref<any>(null)

  const accountToDelete = ref<any>(null)

  const showClearStoppedConfirm = ref(false)

  const clearStoppedLoading = ref(false)

  const accountAvatarErrors = ref<Set<string>>(new Set())

  function getAccountAvatar(account: any) {
    const accountId = String(account?.id || '')
    const liveAccountId = String(runtimeStatus.value?.accountId || '')
    const liveAvatar = accountId && accountId === liveAccountId
      ? String(runtimeStatus.value?.status?.avatarUrl || '').trim()
      : ''
    return liveAvatar || String(account?.avatar || '').trim()
  }

  function canShowAccountAvatar(account: any) {
    const accountId = String(account?.id || '')
    return !!getAccountAvatar(account) && !accountAvatarErrors.value.has(accountId)
  }

  function handleAccountAvatarError(account: any) {
    const accountId = String(account?.id || '')
    if (accountId)
      accountAvatarErrors.value.add(accountId)
  }

  const stoppedAccounts = computed(() => accounts.value.filter((acc: any) => !isAccountActive(acc)))

  const stoppedAccountsCount = computed(() => stoppedAccounts.value.length)

  const wxAccountCount = computed(() => accounts.value.filter((acc: any) => acc.platform === 'wx').length)

  function runtimeState(acc: any) {
    return getAccountRuntimeStatus(acc, now.value.getTime())
  }

  function credentialStatus(acc: any) {
    return getCredentialStatus(acc, now.value.getTime())
  }

  function wxPreflightBadge(acc: any) {
    return getWxPreflightBadge(acc)
  }

  function wxPreflightSummary(acc: any) {
    return getWxPreflightSummary(acc, now.value.getTime())
  }

  const renewCardCode = ref('')

  const renewLoading = ref(false)

  const accountQuotaText = computed(() => {
    const info: any = userStore.userInfo || {}
    return info.accountQuota ?? info.accountLimit ?? '—'
  })

  const accountExpiryText = computed(() => {
    const info: any = userStore.userInfo || {}
    if (info.isPermanent || !info.expiresAt)
      return '永久有效'
    const d = new Date(Number(info.expiresAt))
    if (Number.isNaN(d.getTime()))
      return '永久有效'
    return d.toLocaleString('zh-CN', { hour12: false })
  })

  async function handleRenewByCard() {
    const code = renewCardCode.value.trim()
    if (!code) {
      showAlert('请输入卡密', 'danger')
      return
    }
    if (renewLoading.value)
      return
    renewLoading.value = true
    try {
      await api.post('/api/user/renew', { cardCode: code })
      await userStore.fetchUserInfo()
      renewCardCode.value = ''
      showAlert('续费成功，账号有效期与配额已更新', 'primary')
    }
    catch (e) {
      showAlert(getApiErrorMessage(e, '续费失败，请检查卡密是否有效'), 'danger')
    }
    finally {
      renewLoading.value = false
    }
  }

  function openSettings(account: any) {
    accountStore.selectAccount(account.id)
    router.push('/settings')
  }

  function openAddModal() {
    editingAccount.value = null
    showModal.value = true
  }

  function openEditModal(account: any) {
    editingAccount.value = { ...account }
    showModal.value = true
  }

  async function handleDelete(account: any) {
    accountToDelete.value = account
    showDeleteConfirm.value = true
  }

  async function confirmDelete() {
    if (accountToDelete.value) {
      try {
        deleteLoading.value = true
        await accountStore.deleteAccount(accountToDelete.value.id)
        accountToDelete.value = null
        showDeleteConfirm.value = false
      }
      finally {
        deleteLoading.value = false
      }
    }
  }

  async function toggleAccount(account: any) {
    try {
      if (isAccountActive(account))
        await accountStore.stopAccount(account.id)
      else
        await accountStore.startAccount(account.id)
    }
    catch (e: any) {
      showAlert(`操作失败: ${e?.message || '未知错误'}`, 'danger')
    }
  }

  function handleSaved() {
    accountStore.fetchAccounts()
  }

  function selectAccount(account: any) {
    if (!account || !account.id)
      return
    accountStore.selectAccount(String(account.id))
  }

  function openClearStoppedConfirm() {
    if (stoppedAccountsCount.value === 0) {
      showAlert('没有已停止的账号需要清理', 'primary')
      return
    }
    showClearStoppedConfirm.value = true
  }

  async function confirmClearStopped() {
    clearStoppedLoading.value = true
    try {
      const stoppedIds = stoppedAccounts.value.map((acc: any) => acc.id)
      let deletedCount = 0
      for (const id of stoppedIds) {
        try {
          await accountStore.deleteAccount(id)
          deletedCount++
        }
        catch (e) {
          console.error(`删除账号 ${id} 失败:`, e)
        }
      }
      showClearStoppedConfirm.value = false
      showAlert(`成功清理 ${deletedCount} 个已停止的账号`, 'primary')
      await accountStore.fetchAccounts()
    }
    finally {
      clearStoppedLoading.value = false
    }
  }

  const refreshWxCredentialsLoading = ref(false)

  async function refreshWxCredentials() {
    if (refreshWxCredentialsLoading.value)
      return
    refreshWxCredentialsLoading.value = true
    try {
      const res = await accountStore.refreshWxCodes()
      const data = res?.data || {}
      const success = Number(data.success) || 0
      const failed = Number(data.failed) || 0
      const skipped = Number(data.skipped) || 0
      const failureDetail = (Array.isArray(data.results) ? data.results : [])
        .filter((item: any) => !item.ok)
        .map((item: any) => `${item.name}：${item.error || '续期失败'}`)
        .join('；')
      if (!res?.ok && success === 0) {
        showAlert([res?.error, failureDetail].filter(Boolean).join('\n') || '微信授权续期失败', 'danger')
        return
      }
      const summary = `续期完成：成功 ${success} 个${failed > 0 ? `，失败 ${failed} 个` : ''}${skipped > 0 ? `，跳过 ${skipped} 个（缺少长效凭证）` : ''}`
      showAlert(failureDetail ? `${summary}\n${failureDetail}` : summary, failed > 0 ? 'danger' : 'primary')
    }
    catch (e: any) {
      showAlert(`续期失败: ${e?.message || '未知错误'}`, 'danger')
    }
    finally {
      refreshWxCredentialsLoading.value = false
    }
  }

  const AUTO_FIX_COOLDOWN_MS = 10 * 60_000

  const autoFixAttempts = new Map<string, number>()

  const codeFixing = ref<Set<string>>(new Set())

  const codeFixResults = ref<Record<string, { ok: boolean, message: string }>>({})

  const manualAlerted = ref<Set<string>>(new Set())

  const autoFixDisabled = ref<Set<string>>(new Set())

  const codeAlerts = computed(() => (codeHealth.value || []).filter(
    (item: CodeHealthItem) => item.level !== 'ok' && item.level !== 'unknown',
  ))

  function codeLevelLabel(level: CodeHealthItem['level']) {
    const labels: Record<string, string> = {
      expiring: '即将过期',
      expired: '已过期',
      refresh_failed: '续期失败',
      offline: '掉线待补码',
    }
    return labels[level] || String(level)
  }

  async function tryAutoFix(item: CodeHealthItem, force = false) {
    if (codeFixing.value.has(item.accountId))
      return
    if (!force && autoFixDisabled.value.has(item.accountId))
      return
    const key = `${item.accountId}:${item.level}`
    const last = autoFixAttempts.get(key) || 0
    if (!force && Date.now() - last < AUTO_FIX_COOLDOWN_MS)
      return
    autoFixAttempts.set(key, Date.now())
    codeFixing.value = new Set([...codeFixing.value, item.accountId])
    try {
      const res = await accountStore.autoFixCode(item.accountId)
      const ok = !!res?.ok
      const message = ok
        ? '已自动补 Code，账号已重新上线'
        : (res?.error || '自动补 Code 失败，请手动补 Code')
      codeFixResults.value = { ...codeFixResults.value, [item.accountId]: { ok, message } }
      const disabled = new Set(autoFixDisabled.value)
      if (ok) {
        disabled.delete(item.accountId)
        manualAlerted.value = new Set([...manualAlerted.value].filter(id => id !== item.accountId))
      }
      else {
        // 失败不再自动重试，等用户点「重试」或手动补 Code，避免每轮轮询都失败一次。
        disabled.add(item.accountId)
      }
      autoFixDisabled.value = disabled
    }
    catch (e: any) {
      codeFixResults.value = {
        ...codeFixResults.value,
        [item.accountId]: { ok: false, message: `自动补 Code 异常：${e?.message || '未知错误'}` },
      }
      autoFixDisabled.value = new Set([...autoFixDisabled.value, item.accountId])
    }
    finally {
      const next = new Set(codeFixing.value)
      next.delete(item.accountId)
      codeFixing.value = next
    }
  }

  function openRefillCodeModal(item: CodeHealthItem) {
    const acc: any = accounts.value.find((account: any) => String(account.id) === item.accountId)
    editingAccount.value = {
      ...(acc || { id: item.accountId, name: item.name, platform: item.platform }),
      code: '',
    }
    showModal.value = true
  }

  watch(codeAlerts, (list) => {
    for (const item of list) {
      if (item.autoFixable && !autoFixDisabled.value.has(item.accountId)) {
        void tryAutoFix(item)
        continue
      }
      if (item.needsManual && !manualAlerted.value.has(item.accountId)) {
        manualAlerted.value = new Set([...manualAlerted.value, item.accountId])
        showAlert(`账号 ${item.name} 需要补 Code：${item.reason}。请点击「立即补 Code」重新扫码或填写新 Code。`, 'danger')
      }
    }
    const alive = new Set(list.map(item => item.accountId))
    for (const id of [...manualAlerted.value]) {
      if (!alive.has(id))
        manualAlerted.value = new Set([...manualAlerted.value].filter(key => key !== id))
    }
  }, { immediate: true })

  const { settings, loading: settingsLoading, loadedAccountId } = storeToRefs(settingStore)

  const seedOptions = ref<SeedOptionItem[]>([])

  const seedOptionsRevision = ref(0)

  const strategySaving = ref(false)

  let strategyLoadRevision = 0

  let seedOptionsRequestRevision = 0

  let bagSeedsRequestRevision = 0

  let seedOptionsRequestAccountId = ''

  let seedOptionsLoadedAccountId = ''

  let bagSeedsRequestAccountId = ''

  let bagSeedsLoadedAccountId = ''

  let bagSortRequestRevision = 0

  let previewRequestRevision = 0

  const plantNameBySeedId = ref(new Map<number, string>())

  let plantConfigLoaded = false

  async function ensurePlantConfigLoaded() {
    if (plantConfigLoaded)
      return
    plantConfigLoaded = true
    try {
      const res = await api.get('/game-config/Plant.json', { skipErrorToast: true } as any)
      const plants = Array.isArray(res?.data) ? res.data : []
      plantNameBySeedId.value = new Map(
        plants
          .map((plant: any): [number, string] => [Number(plant?.seed_id) || 0, String(plant?.name || '').trim()])
          .filter(([seedId, name]) => seedId > 0 && !!name),
      )
    }
    catch {
      // 静态配置加载失败时保持按种子 ID 显示
    }
  }

  const currentAccountName = computed(() => {
    const acc = accounts.value.find((a: any) => a.id === currentAccountId.value)
    return acc ? (acc.name || acc.nick || acc.id) : null
  })

  const localStrategySettings = ref({
    plantingStrategy: 'max_exp',
    preferredSeedId: 0,
    bagSeedPriority: [] as number[],
    bagSeedMultiLandReservationEnabled: false,
    bagSeedLandTypes: {} as Record<string, string[]>,
    bagSeedFallbackStrategy: 'level',
    stealDelaySeconds: 0,
    plantOrderRandom: false,
    plantDelaySeconds: 0,
    intervals: { farmMin: 2, farmMax: 5, friendMin: 10, friendMax: 15 },
    friendQuietHours: { enabled: false, start: '23:00', end: '07:00', continueFarm: true },
  })

  const plantingStrategyOptions = [
    { label: '优先种植种子', value: 'preferred' },
    { label: '最高等级作物', value: 'level' },
    { label: '最大经验/时', value: 'max_exp' },
    { label: '最大普通肥经验/时', value: 'max_fert_exp' },
    { label: '最大净利润/时', value: 'max_profit' },
    { label: '最大普通肥净利润/时', value: 'max_fert_profit' },
    { label: '背包种子优先', value: 'bag_priority' },
  ]

  const BAG_FALLBACK_STRATEGY_OPTIONS = [
    { label: '最高等级作物', value: 'level' },
    { label: '最大经验/时', value: 'max_exp' },
    { label: '最大普通肥经验/时', value: 'max_fert_exp' },
    { label: '最大净利润/时', value: 'max_profit' },
    { label: '最大普通肥净利润/时', value: 'max_fert_profit' },
    { label: '优先种植种子', value: 'preferred' },
  ]

  const bagSeeds = ref<BagSeedItem[]>([])

  const bagSeedsLoading = ref(false)

  const bagSeedsError = ref<string | null>(null)

  const draggingBagSeedId = ref<number | null>(null)

  const visibleBagSeedIds = computed(() => bagSeeds.value.map(seed => seed.seedId))

  function normalizeVisibleBagSeedOrder(priority: number[] = localStrategySettings.value.bagSeedPriority) {
    const visibleIds = visibleBagSeedIds.value
    const visibleSet = new Set(visibleIds)
    const normalized: number[] = []
    for (const seedId of priority || []) {
      const id = Number(seedId)
      if (visibleSet.has(id) && !normalized.includes(id))
        normalized.push(id)
    }
    for (const seedId of visibleIds) {
      if (!normalized.includes(seedId))
        normalized.push(seedId)
    }
    return normalized
  }

  function mergeVisibleBagSeedOrder(visibleOrder: number[]) {
    const visibleIds = visibleBagSeedIds.value
    const visibleSet = new Set(visibleIds)
    const normalizedVisible = normalizeVisibleBagSeedOrder(visibleOrder)
    const existing = [...new Set((localStrategySettings.value.bagSeedPriority || [])
      .map(Number)
      .filter(id => Number.isFinite(id) && id > 0))]
    const merged: number[] = []
    let visibleIndex = 0
  
    for (const seedId of existing) {
      if (visibleSet.has(seedId)) {
        const replacement = normalizedVisible[visibleIndex++]
        if (replacement !== undefined && !merged.includes(replacement))
          merged.push(replacement)
      }
      else if (!merged.includes(seedId)) {
        // 暂时缺货的种子保留原有优先级位置，重新入库后仍按原顺序执行。
        merged.push(seedId)
      }
    }
    while (visibleIndex < normalizedVisible.length) {
      const seedId = normalizedVisible[visibleIndex++]!
      if (!merged.includes(seedId))
        merged.push(seedId)
    }
    return merged
  }

  const sortedBagSeeds = computed(() => {
    const itemMap = new Map(bagSeeds.value.map(seed => [seed.seedId, seed]))
    return normalizeVisibleBagSeedOrder()
      .map(seedId => itemMap.get(seedId))
      .filter((seed): seed is BagSeedItem => !!seed)
  })

  function setBagSeedLandTypes(seedId: number, types: string[]) {
    const next = { ...localStrategySettings.value.bagSeedLandTypes }
    // 按固定顺序收敛；不勾或勾满都等价于不限制，直接去掉该 seedId。
    const normalized = fertilizerLandTypeOptions
      .map(option => option.value)
      .filter(value => types.includes(value))
    if (normalized.length === 0 || normalized.length === fertilizerLandTypeOptions.length)
      delete next[String(seedId)]
    else
      next[String(seedId)] = normalized
    localStrategySettings.value.bagSeedLandTypes = next
  }

  const orphanRestrictedSeeds = computed(() => {
    // 背包列表未加载时无法判断谁真的缺货，此时不显示，避免误清除已有限制。
    if (bagSeeds.value.length === 0)
      return []
    const visible = new Set(visibleBagSeedIds.value)
    return Object.entries(localStrategySettings.value.bagSeedLandTypes)
      .map(([seedId, types]) => ({ seedId: Number(seedId), types: types || [] }))
      .filter(item => item.seedId > 0 && item.types.length > 0 && !visible.has(item.seedId))
      .sort((a, b) => a.seedId - b.seedId)
      .map((item) => {
        const labels = fertilizerLandTypeOptions
          .filter(option => item.types.includes(option.value))
          .map(option => option.label)
        return {
          seedId: item.seedId,
          name: plantNameBySeedId.value.get(item.seedId) || `种子 #${item.seedId}`,
          scope: `仅种 ${labels.join('、')}`,
        }
      })
  })

  function isAccountConnected(accountId: string) {
    return String(runtimeStatus.value?.accountId || '') === String(accountId)
      && runtimeStatus.value?.connection?.connected === true
  }

  async function fetchSeedOptions(accountId: string) {
    if (
      !accountId
      || !isAccountConnected(accountId)
      || seedOptionsRequestAccountId === accountId
      || seedOptionsLoadedAccountId === accountId
    ) {
      return
    }
    const requestRevision = ++seedOptionsRequestRevision
    seedOptionsRequestAccountId = accountId
    try {
      const { data } = await api.get('/api/seeds', {
        headers: { 'x-account-id': accountId },
        skipErrorToast: true,
      } as any)
      if (requestRevision !== seedOptionsRequestRevision || accountId !== currentAccountId.value)
        return
      seedOptions.value = data?.ok ? (data.data || []) : []
      seedOptionsRevision.value++
      if (accountId === currentAccountId.value)
        seedOptionsLoadedAccountId = accountId
    }
    catch {
      if (requestRevision === seedOptionsRequestRevision && accountId === currentAccountId.value) {
        seedOptions.value = []
        seedOptionsRevision.value++
        seedOptionsLoadedAccountId = accountId
      }
    }
    finally {
      if (seedOptionsRequestAccountId === accountId)
        seedOptionsRequestAccountId = ''
    }
  }

  async function fetchBagSeeds(accountId = currentAccountId.value) {
    if (
      !accountId
      || !isAccountConnected(accountId)
      || bagSeedsRequestAccountId === accountId
      || bagSeedsLoadedAccountId === accountId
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
        bagSeedsLoadedAccountId = accountId
      }
      if (accountId === currentAccountId.value)
        bagSeedsLoadedAccountId = accountId
    }
    catch (e: any) {
      e.message = getApiErrorMessage(e, '加载失败')
      if (requestRevision === bagSeedsRequestRevision && accountId === currentAccountId.value) {
        bagSeedsError.value = e.message || '加载失败'
        bagSeedsLoadedAccountId = accountId
      }
    }
    finally {
      if (requestRevision === bagSeedsRequestRevision && accountId === currentAccountId.value)
        bagSeedsLoading.value = false
      if (bagSeedsRequestAccountId === accountId)
        bagSeedsRequestAccountId = ''
    }
  }

  function materializeVisibleBagSeedOrder() {
    return normalizeVisibleBagSeedOrder()
  }

  function saveVisibleBagSeedOrder(visibleOrder: number[]) {
    bagSortRequestRevision++
    localStrategySettings.value.bagSeedPriority = mergeVisibleBagSeedOrder(visibleOrder)
  }

  function compareBagSeedsByLevel(a: BagSeedItem, b: BagSeedItem) {
    if (a.requiredLevel !== b.requiredLevel)
      return b.requiredLevel - a.requiredLevel
    return a.seedId - b.seedId
  }

  async function sortBagSeedsByFallbackStrategy(strategy: string, accountId = currentAccountId.value) {
    if (!accountId || accountId !== currentAccountId.value)
      return
    const requestRevision = ++bagSortRequestRevision
    const strategyAtRequest = strategy
    const items = [...bagSeeds.value]
    const ordered = [...items].sort(compareBagSeedsByLevel)
  
    if (strategyAtRequest === 'preferred') {
      const preferredSeedId = Number(localStrategySettings.value.preferredSeedId || 0)
      ordered.sort((a, b) => {
        const aPreferred = a.seedId === preferredSeedId ? 0 : 1
        const bPreferred = b.seedId === preferredSeedId ? 0 : 1
        return aPreferred - bPreferred || compareBagSeedsByLevel(a, b)
      })
    }
    else if (strategyAtRequest !== 'level') {
      const sortBy = analyticsSortByMap[strategyAtRequest]
      if (sortBy) {
        try {
          const { data } = await api.get('/api/analytics', {
            params: { sort: sortBy },
            headers: { 'x-account-id': accountId },
          })
          if (requestRevision !== bagSortRequestRevision || accountId !== currentAccountId.value || localStrategySettings.value.bagSeedFallbackStrategy !== strategyAtRequest)
            return
          const rankMap = new Map<number, number>()
          const rankings: any[] = data?.ok ? (data.data || []) : []
          rankings.forEach((item, index) => rankMap.set(Number(item.seedId), index))
          ordered.sort((a, b) => {
            const aRank = rankMap.get(a.seedId) ?? Number.MAX_SAFE_INTEGER
            const bRank = rankMap.get(b.seedId) ?? Number.MAX_SAFE_INTEGER
            return aRank - bRank || compareBagSeedsByLevel(a, b)
          })
        }
        catch {
          // 排名请求失败时保留稳定的等级/ID顺序。
        }
      }
    }
  
    if (requestRevision !== bagSortRequestRevision || accountId !== currentAccountId.value || localStrategySettings.value.bagSeedFallbackStrategy !== strategyAtRequest)
      return
    saveVisibleBagSeedOrder(ordered.map(seed => seed.seedId))
  }

  async function ensureBagSeedsForUserSort(accountId: string) {
    if (bagSeedsLoading.value || bagSeeds.value.length === 0)
      await fetchBagSeeds(accountId)
  }

  async function handleBagFallbackStrategyChange(value: string | number) {
    const accountId = currentAccountId.value
    const strategy = String(value)
    if (!accountId)
      return
    await ensureBagSeedsForUserSort(accountId)
    if (accountId === currentAccountId.value && localStrategySettings.value.bagSeedFallbackStrategy === strategy)
      await sortBagSeedsByFallbackStrategy(strategy, accountId)
  }

  async function handlePreferredSeedChange() {
    const accountId = currentAccountId.value
    if (!accountId || localStrategySettings.value.plantingStrategy !== 'bag_priority' || localStrategySettings.value.bagSeedFallbackStrategy !== 'preferred')
      return
    await ensureBagSeedsForUserSort(accountId)
    if (accountId === currentAccountId.value && localStrategySettings.value.bagSeedFallbackStrategy === 'preferred')
      await sortBagSeedsByFallbackStrategy('preferred', accountId)
  }

  async function resetBagSeedPriority() {
    const accountId = currentAccountId.value
    const strategy = localStrategySettings.value.bagSeedFallbackStrategy
    if (!accountId)
      return
    await ensureBagSeedsForUserSort(accountId)
    if (accountId === currentAccountId.value && localStrategySettings.value.bagSeedFallbackStrategy === strategy)
      await sortBagSeedsByFallbackStrategy(strategy, accountId)
  }

  function moveBagSeed(seedId: number, direction: -1 | 1) {
    const nextOrder = materializeVisibleBagSeedOrder()
    const index = nextOrder.indexOf(seedId)
    const targetIndex = index + direction
    if (index < 0 || targetIndex < 0 || targetIndex >= nextOrder.length)
      return
  
    const temp = nextOrder[index]!
    nextOrder[index] = nextOrder[targetIndex]!
    nextOrder[targetIndex] = temp
    saveVisibleBagSeedOrder(nextOrder)
  }

  function moveBagSeedUp(seedId: number) {
    moveBagSeed(seedId, -1)
  }

  function moveBagSeedDown(seedId: number) {
    moveBagSeed(seedId, 1)
  }

  function startBagSeedDrag(seedId: number, event: DragEvent) {
    materializeVisibleBagSeedOrder()
    draggingBagSeedId.value = seedId
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', String(seedId))
    }
  }

  function endBagSeedDrag() {
    draggingBagSeedId.value = null
  }

  function dragOverBagSeed(_seedId: number, event: DragEvent) {
    if (draggingBagSeedId.value === null)
      return
    event.preventDefault()
    if (event.dataTransfer)
      event.dataTransfer.dropEffect = 'move'
  }

  function dropBagSeed(seedId: number, event: DragEvent) {
    event.preventDefault()
    const sourceSeedId = draggingBagSeedId.value ?? Number(event.dataTransfer?.getData('text/plain') || '')
    if (!sourceSeedId || sourceSeedId === seedId) {
      endBagSeedDrag()
      return
    }
  
    const nextOrder = materializeVisibleBagSeedOrder()
    const sourceIndex = nextOrder.indexOf(sourceSeedId)
    const targetIndex = nextOrder.indexOf(seedId)
    if (sourceIndex < 0 || targetIndex < 0) {
      endBagSeedDrag()
      return
    }
  
    const [source] = nextOrder.splice(sourceIndex, 1)
    const newTargetIndex = sourceIndex < targetIndex ? targetIndex - 1 : targetIndex
    nextOrder.splice(newTargetIndex, 0, source!)
    saveVisibleBagSeedOrder(nextOrder)
    endBagSeedDrag()
  }

  watch(() => [localStrategySettings.value.plantingStrategy, currentAccountId.value] as const, ([strategy, accountId], previous) => {
    if (
      strategy === 'bag_priority'
      && accountId
      && isAccountConnected(accountId)
      && (previous?.[0] !== strategy || previous?.[1] !== accountId)
    ) {
      fetchBagSeeds(accountId)
    }
  }, { immediate: true })

  const preferredSeedOptions = computed(() => {
    const options: { label: string, value: number, disabled?: boolean }[] = [{ label: '自动选择', value: 0, disabled: false }]
    options.push(...seedOptions.value.map(seed => ({
      label: `${seed.requiredLevel}级 ${seed.name} (${seed.price}金)`,
      value: seed.seedId,
      disabled: seed.locked || seed.soldOut,
    })))
    return options
  })

  const strategyPreviewLabel = ref<string | null>(null)

  watch(() => [
    localStrategySettings.value.plantingStrategy,
    localStrategySettings.value.bagSeedFallbackStrategy,
    localStrategySettings.value.preferredSeedId,
    seedOptionsRevision.value,
    currentAccountId.value,
  ] as const, async ([plantingStrategy, fallbackStrategy, preferredSeedId, , accountId]) => {
    const currentSeeds = seedOptions.value
    const requestRevision = ++previewRequestRevision
    let strategy = plantingStrategy
    if (strategy === 'preferred') {
      strategyPreviewLabel.value = null
      return
    }
    if (strategy === 'bag_priority') {
      strategy = fallbackStrategy || 'level'
      if (strategy === 'preferred') {
        const seed = preferredSeedId > 0 ? currentSeeds.find(item => item.seedId === preferredSeedId) : undefined
        strategyPreviewLabel.value = seed ? `${seed.requiredLevel}级 ${seed.name}` : '未选择优先种子'
        return
      }
    }
    if (currentSeeds.length === 0) {
      strategyPreviewLabel.value = null
      return
    }
    const available = currentSeeds.filter(seed => !seed.locked && !seed.soldOut)
    if (available.length === 0) {
      strategyPreviewLabel.value = '暂无可用种子'
      return
    }
    if (strategy === 'level') {
      const best = [...available].sort((a, b) => b.requiredLevel - a.requiredLevel || a.seedId - b.seedId)[0]
      strategyPreviewLabel.value = best ? `${best.requiredLevel}级 ${best.name}` : null
      return
    }
    const sortBy = analyticsSortByMap[strategy]
    if (!sortBy)
      return
  
    try {
      const { data } = await api.get('/api/analytics', {
        params: { sort: sortBy },
        headers: accountId ? { 'x-account-id': accountId } : undefined,
      })
      if (requestRevision !== previewRequestRevision || accountId !== currentAccountId.value)
        return
      const rankings: any[] = data?.ok ? (data.data || []) : []
      const availableIds = new Set(available.map(seed => seed.seedId))
      const match = rankings.find(item => availableIds.has(Number(item.seedId)))
      const seed = match ? available.find(item => item.seedId === Number(match.seedId)) : undefined
      strategyPreviewLabel.value = seed ? `${seed.requiredLevel}级 ${seed.name}` : '暂无匹配种子'
    }
    catch {
      if (requestRevision === previewRequestRevision && accountId === currentAccountId.value)
        strategyPreviewLabel.value = null
    }
  }, { immediate: true })

  const savedStrategySnapshot = ref('')

  const savedAutomationSnapshot = ref('')

  const savedOfflineSnapshot = ref('')

  function syncLocalStrategySettings() {
    if (settings.value) {
      localStrategySettings.value = JSON.parse(JSON.stringify({
        plantingStrategy: settings.value.plantingStrategy,
        preferredSeedId: settings.value.preferredSeedId,
        bagSeedPriority: settings.value.bagSeedPriority ?? [],
        bagSeedMultiLandReservationEnabled: !!settings.value.bagSeedMultiLandReservationEnabled,
        bagSeedLandTypes: settings.value.bagSeedLandTypes ?? {},
        bagSeedFallbackStrategy: settings.value.bagSeedFallbackStrategy ?? 'level',
        stealDelaySeconds: settings.value.stealDelaySeconds ?? 0,
        plantOrderRandom: !!settings.value.plantOrderRandom,
        plantDelaySeconds: settings.value.plantDelaySeconds ?? 0,
        intervals: settings.value.intervals,
        friendQuietHours: {
          enabled: false,
          start: '23:00',
          end: '07:00',
          continueFarm: true,
          ...(settings.value.friendQuietHours || {}),
        },
      }))
      savedStrategySnapshot.value = JSON.stringify(localStrategySettings.value)
    }
  }

  async function saveStrategySettings() {
    const accountId = currentAccountId.value
    if (!accountId)
      return
    strategySaving.value = true
    try {
      const payload = JSON.parse(JSON.stringify(localStrategySettings.value))
      if (payload.plantingStrategy === 'bag_priority') {
        bagSortRequestRevision++
        payload.bagSeedPriority = mergeVisibleBagSeedOrder(normalizeVisibleBagSeedOrder(payload.bagSeedPriority))
      }
      const res = await settingStore.saveSettings(accountId, payload)
      if (accountId !== currentAccountId.value)
        return
      if (res.ok) {
        syncLocalStrategySettings()
        showAlert('策略设置已保存', 'primary')
      }
      else {
        const message = res.unconfirmed && res.saved
          ? `策略已保存，但运行进程尚未确认应用：${res.error || '请稍后重试或重启账号'}`
          : `保存失败: ${res.error}`
        showAlert(message, res.unconfirmed && res.saved ? 'primary' : 'danger')
      }
    }
    finally {
      if (accountId === currentAccountId.value)
        strategySaving.value = false
    }
  }

  watch(() => [
    runtimeStatus.value?.accountId,
    runtimeStatus.value?.connection?.connected,
    currentAccountId.value,
  ] as const, ([statusAccountId, connected, accountId]) => {
    if (!connected || !accountId || String(statusAccountId || '') !== String(accountId))
      return
    fetchSeedOptions(accountId)
    if (localStrategySettings.value.plantingStrategy === 'bag_priority')
      fetchBagSeeds(accountId)
  })

  const allFertilizerLandTypes = ['blue-crystal', 'purple-gold', 'gold', 'black', 'red', 'normal']

  const defaultFertilizerLandTypes = allFertilizerLandTypes.filter(type => type !== 'blue-crystal')

  function normalizeFertilizerLandTypes(input: unknown) {
    const source = Array.isArray(input) ? input : defaultFertilizerLandTypes
    const normalized: string[] = []
    for (const item of source) {
      const value = String(item || '').trim().toLowerCase()
      if (!allFertilizerLandTypes.includes(value))
        continue
      if (normalized.includes(value))
        continue
      normalized.push(value)
    }
    return normalized
  }

  const localAutomationSettings = ref({
    automation: {
      farm: false,
      farm_harvest_tiangong: true,
      task: false,
      sell: true,
      friend: false,
      friend_auto_accept: true,
      farm_push: false,
      farm_illustrated: true,
      land_upgrade: true,
      friend_steal: false,
      friend_help: false,
      friend_bad: true,
      friend_help_exp_limit: false,
      friend_help_protect_dog_ignore_exp_limit: true,
      friend_close_help_harvest: true,
      friend_close_help_plant: true,
      fertilizer_gift: false,
      fertilizer_buy_organic: false,
      fertilizer_buy_normal: false,
      mystery_shop_auto_buy: false,
      mystery_shop_allow_gold: true,
      mystery_shop_allow_coupon: false,
      mystery_shop_allow_gold_bean: false,
      mystery_shop_allow_diamond: false,
      mystery_shop_arrival_notify: false,
      mystery_shop_purchase_notify: false,
      fertilizer: 'none',
      skip_own_weed_bug: false,
      skip_auto_social_cleanup: false,
      fertilizer_multi_season: false,
      fertilizer_land_types: [...defaultFertilizerLandTypes],
      fertilizer_smart_seconds: 300,
      show_manual_fertilizer: true,
      solar_calendar_claim_events: true,
      solar_calendar_claim_seasons: true,
      solar_calendar_answer_quiz: true,
      qingmei_auto_claim_seed: true,
      qingmei_auto_brew_sell: true,
    },
    fertilizerBuyOrganicCount: 10,
    fertilizerBuyOrganicThresholdHours: 10,
    fertilizerBuyNormalCount: 10,
    fertilizerBuyNormalThresholdHours: 10,
    fertilizerBuyCheckIntervalMinutes: 30,
    emailClaimHour: 10 as number | string,
    autoAcceptFriendMinLevel: 0,
    autoAcceptRequireOwnLevel: false,
    autoAcceptHarvestStealEnabled: true,
    autoAcceptHarvestStealHarvest: 8,
    autoAcceptHarvestStealSteal: 1,
  })

  const fertilizerOptions = [
    { label: '不施肥', value: 'none' },
    { label: '普通 + 有机', value: 'both' },
    { label: '仅普通化肥', value: 'normal' },
    { label: '仅有机化肥', value: 'organic' },
    { label: '仅普通化肥催熟', value: 'normal_ripen' },
    { label: '仅有机化肥催熟', value: 'organic_ripen' },
    { label: '智能施肥（普通 + 有机催熟）', value: 'smart' },
  ]

  function syncLocalAutomationSettings() {
    if (settings.value) {
      if (!settings.value.automation) {
        localAutomationSettings.value.automation = {
          farm: false,
          farm_harvest_tiangong: true,
          task: false,
          sell: false,
          friend: false,
          friend_auto_accept: true,
          farm_push: false,
          farm_illustrated: true,
          land_upgrade: false,
          friend_steal: false,
          friend_help: false,
          friend_bad: false,
          friend_help_exp_limit: false,
          friend_help_protect_dog_ignore_exp_limit: true,
          friend_close_help_harvest: true,
          friend_close_help_plant: true,
          fertilizer_gift: false,
          fertilizer_buy_organic: false,
          fertilizer_buy_normal: false,
          mystery_shop_auto_buy: false,
          mystery_shop_allow_gold: true,
          mystery_shop_allow_coupon: false,
          mystery_shop_allow_gold_bean: false,
          mystery_shop_allow_diamond: false,
          mystery_shop_arrival_notify: false,
          mystery_shop_purchase_notify: false,
          fertilizer: 'none',
          skip_own_weed_bug: false,
          skip_auto_social_cleanup: false,
          fertilizer_multi_season: false,
          fertilizer_land_types: [...allFertilizerLandTypes],
          fertilizer_smart_seconds: 300,
          show_manual_fertilizer: true,
          solar_calendar_claim_events: true,
          solar_calendar_claim_seasons: true,
          solar_calendar_answer_quiz: true,
          qingmei_auto_claim_seed: true,
          qingmei_auto_brew_sell: true,
        }
      }
      else {
        const defaults = {
          farm: false,
          farm_harvest_tiangong: true,
          task: false,
          sell: false,
          friend: false,
          friend_auto_accept: true,
          farm_push: false,
          farm_illustrated: true,
          land_upgrade: false,
          friend_steal: false,
          friend_help: false,
          friend_bad: false,
          friend_help_exp_limit: false,
          friend_help_protect_dog_ignore_exp_limit: true,
          friend_close_help_harvest: true,
          friend_close_help_plant: true,
          fertilizer_gift: false,
          fertilizer_buy_organic: false,
          fertilizer_buy_normal: false,
          mystery_shop_auto_buy: false,
          mystery_shop_allow_gold: true,
          mystery_shop_allow_coupon: false,
          mystery_shop_allow_gold_bean: false,
          mystery_shop_allow_diamond: false,
          mystery_shop_arrival_notify: false,
          mystery_shop_purchase_notify: false,
          fertilizer: 'none',
          skip_own_weed_bug: false,
          skip_auto_social_cleanup: false,
          fertilizer_multi_season: false,
          fertilizer_land_types: [...allFertilizerLandTypes],
          fertilizer_smart_seconds: 300,
          show_manual_fertilizer: true,
          solar_calendar_claim_events: true,
          solar_calendar_claim_seasons: true,
          solar_calendar_answer_quiz: true,
          qingmei_auto_claim_seed: true,
          qingmei_auto_brew_sell: true,
        }
        localAutomationSettings.value.automation = {
          ...defaults,
          ...settings.value.automation,
        }
      }
      localAutomationSettings.value.automation.fertilizer_land_types = normalizeFertilizerLandTypes(localAutomationSettings.value.automation.fertilizer_land_types)
      if (localAutomationSettings.value.automation.fertilizer_smart_seconds === undefined) {
        localAutomationSettings.value.automation.fertilizer_smart_seconds = 300
      }
      if (localAutomationSettings.value.automation.show_manual_fertilizer === undefined) {
        localAutomationSettings.value.automation.show_manual_fertilizer = true
      }
      localAutomationSettings.value.fertilizerBuyOrganicCount = settings.value.fertilizerBuyOrganicCount ?? 10
      localAutomationSettings.value.fertilizerBuyOrganicThresholdHours = settings.value.fertilizerBuyOrganicThresholdHours ?? 10
      localAutomationSettings.value.fertilizerBuyNormalCount = settings.value.fertilizerBuyNormalCount ?? 10
      localAutomationSettings.value.fertilizerBuyNormalThresholdHours = settings.value.fertilizerBuyNormalThresholdHours ?? 10
      localAutomationSettings.value.fertilizerBuyCheckIntervalMinutes = settings.value.fertilizerBuyCheckIntervalMinutes ?? 30
      localAutomationSettings.value.emailClaimHour = settings.value.emailClaimHour
      localAutomationSettings.value.autoAcceptFriendMinLevel = settings.value.autoAcceptFriendMinLevel ?? 0
      localAutomationSettings.value.autoAcceptRequireOwnLevel = settings.value.autoAcceptRequireOwnLevel ?? false
      localAutomationSettings.value.autoAcceptHarvestStealEnabled = settings.value.autoAcceptHarvestStealEnabled ?? true
      localAutomationSettings.value.autoAcceptHarvestStealHarvest = settings.value.autoAcceptHarvestStealHarvest ?? 8
      localAutomationSettings.value.autoAcceptHarvestStealSteal = settings.value.autoAcceptHarvestStealSteal ?? 1
      savedAutomationSnapshot.value = JSON.stringify(localAutomationSettings.value)
    }
  }

  async function saveAutomationSettings() {
    const accountId = currentAccountId.value
    if (!accountId)
      return
    automationSaving.value = true
    try {
      const source = localAutomationSettings.value
      const automation = Object.fromEntries(Object.entries(source.automation).filter(([key]) => key.startsWith('ranch_') === inRanch.value))
      const payload = inRanch.value ? { automation } : { ...JSON.parse(JSON.stringify(source)), automation }
      if (!inRanch.value)
        payload.automation.fertilizer_land_types = normalizeFertilizerLandTypes(payload.automation.fertilizer_land_types)
      const res = await settingStore.saveSettings(accountId, payload)
      if (accountId !== currentAccountId.value)
        return
      if (res.ok) {
        syncLocalAutomationSettings()
        showAlert('自动控制设置已保存', 'primary')
  
        // 如果启用了自动购买化肥，立即检测并购买
        if (!inRanch.value && (payload.automation.fertilizer_buy_organic || payload.automation.fertilizer_buy_normal)) {
          try {
            const buyRes = await api.post('/api/fertilizer/check-and-buy', {
              buyOrganic: payload.automation.fertilizer_buy_organic,
              buyNormal: payload.automation.fertilizer_buy_normal,
              organicCount: payload.fertilizerBuyOrganicCount,
              organicThresholdHours: payload.fertilizerBuyOrganicThresholdHours,
              normalCount: payload.fertilizerBuyNormalCount,
              normalThresholdHours: payload.fertilizerBuyNormalThresholdHours,
            }, {
              headers: { 'x-account-id': accountId },
            })
            if (accountId === currentAccountId.value && buyRes.data?.ok) {
              const totalBought = (buyRes.data.organicBought || 0) + (buyRes.data.normalBought || 0)
              if (totalBought > 0)
                showAlert(`已自动购买 ${totalBought} 个化肥`, 'primary')
            }
          }
          catch (e) {
            console.error('检测购买化肥失败', e)
          }
        }
      }
      else {
        const message = res.unconfirmed && res.saved
          ? `自动控制已保存，但运行进程尚未确认应用：${res.error || '请稍后重试或重启账号'}`
          : `保存失败: ${res.error}`
        showAlert(message, res.unconfirmed && res.saved ? 'primary' : 'danger')
      }
    }
    finally {
      if (accountId === currentAccountId.value)
        automationSaving.value = false
    }
  }

  const sectionHostRef = ref<HTMLElement | null>(null)

  const sectionNav = ref<SectionNavItem[]>([])

  const activeSectionId = ref('')

  let sectionObserver: IntersectionObserver | null = null

  const sectionNavLabel = computed(() => activeTab.value === 'automation' ? '自动控制分区' : '系统设置分区')

  function collectSections() {
    sectionObserver?.disconnect()
    const nodes = Array.from(sectionHostRef.value?.querySelectorAll<HTMLElement>('[data-nav]') || [])
    sectionNav.value = nodes.filter(node => node.id).map(node => ({ id: node.id, label: node.dataset.nav || node.id }))
    if (!sectionNav.value.some(item => item.id === activeSectionId.value))
      activeSectionId.value = sectionNav.value[0]?.id || ''
    if (!nodes.length || typeof IntersectionObserver === 'undefined')
      return
    // 当前分区：顶边已越过视口 30% 处的最后一个分区；滚到底时取最后一个。
    const pickActive = () => {
      const line = window.innerHeight * 0.3
      const last = nodes[nodes.length - 1]
      if (last && last.getBoundingClientRect().bottom <= window.innerHeight + 4) {
        activeSectionId.value = last.id
        return
      }
      let currentId = nodes[0]?.id || ''
      for (const node of nodes) {
        if (node.getBoundingClientRect().top <= line)
          currentId = node.id
      }
      activeSectionId.value = currentId
    }
    sectionObserver = new IntersectionObserver(pickActive, { threshold: [0, 0.25, 0.5, 0.75, 1] })
    for (const node of nodes)
      sectionObserver.observe(node)
  }

  function jumpToSection(id: string) {
    const target = document.getElementById(id)
    if (!target)
      return
    activeSectionId.value = id
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  }

  watch(activeTab, (tab) => {
    if (tab === 'system' || tab === 'automation')
      void nextTick(collectSections)
    else
      sectionObserver?.disconnect()
  }, { immediate: true, flush: 'post' })

  watch([settingsLoading, loadedAccountId, currentAccountId], () => {
    if (activeTab.value === 'automation')
      void nextTick(collectSections)
  }, { flush: 'post' })

  watch(() => qqBotStore.config.channelEnabled, () => {
    if (activeTab.value === 'system')
      void nextTick(collectSections)
  })

  onBeforeUnmount(() => {
    sectionObserver?.disconnect()
    sectionObserver = null
  })

  const passwordSaving = ref(false)

  const offlineSaving = ref(false)

  const offlineTesting = ref(false)

  const passwordForm = ref({
    old: '',
    new: '',
    confirm: '',
  })

  const localOffline = ref(normalizeOfflineConfig())

  const hasActivePushChannel = computed(() =>
    localOffline.value.channels.some(c => c.enabled),
  )

  function getOfflineGeneralSnapshot(cfg = localOffline.value): string {
    return JSON.stringify({
      notificationTypes: cfg.notificationTypes,
      title: cfg.title,
      msg: cfg.msg,
      offlineDeleteSec: cfg.offlineDeleteSec,
    })
  }

  function syncLocalOfflineSettings(force = false) {
    if (!settings.value?.offlineReminder)
      return
    const next = normalizeOfflineConfig(settings.value.offlineReminder)
    if (!force && savedOfflineSnapshot.value && getOfflineGeneralSnapshot(localOffline.value) !== savedOfflineSnapshot.value) {
      localOffline.value = {
        ...localOffline.value,
        channel: next.channel,
        endpoint: next.endpoint,
        token: next.token,
        secret: next.secret,
        channels: next.channels,
      }
      return
    }
    localOffline.value = next
    savedOfflineSnapshot.value = getOfflineGeneralSnapshot(next)
  }

  async function loadStrategyData(accountId = currentAccountId.value) {
    if (!accountId)
      return
    const requestRevision = ++strategyLoadRevision
    const loaded = await settingStore.fetchSettings(accountId)
    if (!loaded || requestRevision !== strategyLoadRevision || accountId !== currentAccountId.value)
      return
    syncLocalStrategySettings()
    syncLocalAutomationSettings()
    syncLocalOfflineSettings(true)
    if (isAccountConnected(accountId))
      await fetchSeedOptions(accountId)
  }

  watch(currentAccountId, (accountId) => {
    savedOfflineSnapshot.value = ''
    savedAutomationSnapshot.value = ''
    savedStrategySnapshot.value = ''
    strategySaving.value = false
    automationSaving.value = false
    draggingBagSeedId.value = null
    bagSeeds.value = []
    bagSeedsError.value = null
    seedOptions.value = []
    seedOptionsRequestAccountId = ''
    seedOptionsLoadedAccountId = ''
    bagSeedsRequestAccountId = ''
    bagSeedsLoadedAccountId = ''
    strategyPreviewLabel.value = null
    if (accountId)
      loadStrategyData(accountId)
  })

  return {
    AccountKeepAliveCard,
    AccountModal,
    AutomationSettingsForm,
    BAG_FALLBACK_STRATEGY_OPTIONS,
    BagSeedPriorityItem,
    BaseButton,
    BaseInput,
    BaseSelect,
    BaseSwitch,
    ConfirmModal,
    GameResourceSyncPanel,
    GiftCodeRedeemCard,
    HarvestLinkSettings,
    NButton,
    NTab,
    NTimePicker,
    PageTabs,
    PushChannelsManager,
    QQBotPushSettings,
    ReleaseRollbackPanel,
    SettingsSection,
    SmtpSettings,
    accountExpiryText,
    accountQuotaText,
    accountStore,
    accountToDelete,
    accounts,
    accountsLoading,
    activeSectionId,
    activeTab,
    appUpdateStore,
    autoFixDisabled,
    automationSaving,
    bagSeeds,
    bagSeedsError,
    bagSeedsLoading,
    canShowAccountAvatar,
    clearStoppedLoading,
    codeAlerts,
    codeFixResults,
    codeFixing,
    codeLevelLabel,
    confirmClearStopped,
    confirmDelete,
    credentialStatus,
    currentAccountId,
    currentAccountName,
    deleteLoading,
    dragOverBagSeed,
    draggingBagSeedId,
    dropBagSeed,
    editingAccount,
    endBagSeedDrag,
    fertilizerLandTypeOptions,
    fertilizerOptions,
    getAccountAvatar,
    getOfflineGeneralSnapshot,
    getPlatformClass,
    getPlatformLabel,
    handleAccountAvatarError,
    handleBagFallbackStrategyChange,
    handleDelete,
    handlePreferredSeedChange,
    handleRenewByCard,
    handleSaved,
    hasActivePushChannel,
    inRanch,
    isAccountActive,
    isAdmin,
    jumpToSection,
    loadStrategyData,
    loadedAccountId,
    localAutomationSettings,
    localOffline,
    localStrategySettings,
    modalConfig,
    modalVisible,
    moveBagSeedDown,
    moveBagSeedUp,
    offlineSaving,
    offlineTesting,
    openAddModal,
    openClearStoppedConfirm,
    openEditModal,
    openRefillCodeModal,
    openSettings,
    orphanRestrictedSeeds,
    passwordForm,
    passwordSaving,
    plantingStrategyOptions,
    preferredSeedOptions,
    qqBotStore,
    refreshWxCredentials,
    refreshWxCredentialsLoading,
    renewCardCode,
    renewLoading,
    resetBagSeedPriority,
    runtimeState,
    saveAutomationSettings,
    saveStrategySettings,
    savedAutomationSnapshot,
    savedOfflineSnapshot,
    savedStrategySnapshot,
    sectionNav,
    sectionNavLabel,
    selectAccount,
    setActiveTab,
    setBagSeedLandTypes,
    settingStore,
    settings,
    settingsLoading,
    showAlert,
    showClearStoppedConfirm,
    showDeleteConfirm,
    showModal,
    sortedBagSeeds,
    startBagSeedDrag,
    statusStore,
    stoppedAccountsCount,
    strategyPreviewLabel,
    strategySaving,
    syncLocalOfflineSettings,
    toast,
    toggleAccount,
    tryAutoFix,
    userStore,
    visibleTabs,
    wxAccountCount,
    wxPreflightBadge,
    wxPreflightSummary,
  }
}
