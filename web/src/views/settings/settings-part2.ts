import api from '@/api'
import type { ReleasesSummary } from '@/components/settings/ReleaseRollbackPanel.vue'
import type { PushChannelChange } from '@/stores/setting'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getApiErrorMessage } from '@/api'
import { useUnsavedEditGuard } from '@/composables/useUnsavedEditGuard'
import { getPushChannelLabel, normalizeOfflineConfig } from '@/stores/setting'
import type { createSettingsPart1, SystemUpdateState } from './settings-part1'

export function createSettingsPart2(deps: ReturnType<typeof createSettingsPart1>) {
  const {
    accountStore,
    accounts,
    appUpdateStore,
    currentAccountId,
    getOfflineGeneralSnapshot,
    hasActivePushChannel,
    isAdmin,
    loadStrategyData,
    localAutomationSettings,
    localOffline,
    localStrategySettings,
    offlineSaving,
    offlineTesting,
    passwordForm,
    passwordSaving,
    qqBotStore,
    savedAutomationSnapshot,
    savedOfflineSnapshot,
    savedStrategySnapshot,
    settingStore,
    settings,
    showAlert,
    showModal,
    statusStore,
    syncLocalOfflineSettings,
    toast,
    userStore,
  } = deps

  watch(settings, () => {
    syncLocalOfflineSettings(false)
  }, { deep: true })

  async function handleChangePassword() {
    if (!passwordForm.value.old || !passwordForm.value.new) {
      showAlert('请填写完整', 'danger')
      return
    }
    if (passwordForm.value.new !== passwordForm.value.confirm) {
      showAlert('两次密码输入不一致', 'danger')
      return
    }
    if (passwordForm.value.new.length < 6) {
      showAlert('密码长度至少6位', 'danger')
      return
    }
  
    passwordSaving.value = true
    try {
      const res = await userStore.changePassword(passwordForm.value.old, passwordForm.value.new)
  
      if (res.ok) {
        showAlert('密码修改成功，请重新登录', 'primary')
        passwordForm.value = { old: '', new: '', confirm: '' }
        setTimeout(() => {
          userStore.logout()
          window.location.href = '/login'
        }, 1500)
      }
      else {
        showAlert(`修改失败: ${res.error || '未知错误'}`, 'danger')
      }
    }
    finally {
      passwordSaving.value = false
    }
  }

  async function handleSaveChannel(change: PushChannelChange, onDone: (ok: boolean) => void) {
    offlineSaving.value = true
    try {
      const result = await settingStore.saveOfflineConfig(change)
      if (!result.ok)
        showAlert(`保存推送渠道失败: ${result.error || '未知错误'}`, 'danger')
      onDone(result.ok)
    }
    finally {
      offlineSaving.value = false
    }
  }

  async function handleSaveOffline() {
    offlineSaving.value = true
    try {
      const { title, msg, offlineDeleteSec, notificationTypes } = localOffline.value
      const res = await settingStore.saveOfflineConfig({ title, msg, offlineDeleteSec, notificationTypes })
  
      if (res.ok) {
        localOffline.value = normalizeOfflineConfig(settingStore.settings.offlineReminder)
        savedOfflineSnapshot.value = getOfflineGeneralSnapshot(localOffline.value)
        showAlert('通知设置已保存', 'primary')
      }
      else {
        showAlert(`保存失败: ${res.error || '未知错误'}`, 'danger')
      }
    }
    finally {
      offlineSaving.value = false
    }
  }

  async function handleTestOffline() {
    if (!hasActivePushChannel.value) {
      showAlert('请先配置并启用至少一个推送渠道', 'danger')
      return
    }
  
    offlineTesting.value = true
    try {
      const { data } = await api.post('/api/settings/offline-reminder/test', {
        title: localOffline.value.title,
        msg: localOffline.value.msg,
      })
      if (data?.ok) {
        const failed = Array.isArray(data.data) ? data.data.filter((item: { ok: boolean }) => !item.ok) : []
        const message = data.message || '测试消息发送成功'
        if (failed.length)
          showAlert(`${message}。${failed.map((item: { channel: string, msg: string }) => `${getPushChannelLabel(item.channel)}：${item.msg}`).join('；')}`, 'danger')
        else
          showAlert(message, 'primary')
      }
      else {
        showAlert(`测试失败: ${getApiErrorMessage(data, '未知错误')}`, 'danger')
      }
    }
    catch (e: any) {
      const msg = getApiErrorMessage(e, '请求失败')
      showAlert(`测试失败: ${msg}`, 'danger')
    }
    finally {
      offlineTesting.value = false
    }
  }

  const systemConfigSaving = ref(false)

  const systemConfigLoading = ref(false)

  const loginSettingsSaving = ref(false)

  const savedSystemConfigSnapshot = ref('')

  const savedLoginSettingsSnapshot = ref('')

  const defaultDeviceInfo = {
    os: 'Windows',
    clientVersion: '',
    sysSoftware: 'Windows 10',
    network: 'wifi',
    memory: '16384',
    deviceId: 'DESKTOP-PC<WPC>',
    userAgent: '',
  }

  const localSystemConfig = ref({
    serverUrl: '',
    clientVersion: '',
    wxClientVersion: '',
    platform: 'qq',
    os: 'Windows',
    timeZone: 'Asia/Shanghai',
    deviceInfo: { ...defaultDeviceInfo },
  })

  const defaultSystemConfig = ref({
    serverUrl: '',
    clientVersion: '',
    wxClientVersion: '',
    platform: 'qq',
    os: 'Windows',
    timeZone: 'Asia/Shanghai',
    deviceInfo: { ...defaultDeviceInfo },
  })

  const localLoginSettings = ref({
    wechatQrLogin: true,
    qqQrLogin: false,
    napCatEndpoint: '',
    napCatSignature: '',
  })

  const devicePresets = ref<any[]>([])

  const selectedPresetId = ref('')

  const timeZoneOptions = ref([
    { label: '北京时间 / 上海（UTC+8）', value: 'Asia/Shanghai' },
  ])

  const platformOptions = [
    { label: 'QQ', value: 'qq' },
    { label: '微信', value: 'wx' },
  ]

  const osOptions = [
    { label: 'Windows', value: 'Windows' },
    { label: 'iOS', value: 'iOS' },
    { label: 'Android', value: 'Android' },
  ]

  function normalizeSystemConfig(source: any, fallback: any) {
    return {
      serverUrl: source?.serverUrl || '',
      clientVersion: source?.clientVersion || '',
      wxClientVersion: source?.wxClientVersion || fallback.wxClientVersion || '',
      platform: source?.platform || 'qq',
      os: source?.os || 'Windows',
      timeZone: source?.timeZone || fallback.timeZone || 'Asia/Shanghai',
      deviceInfo: source?.deviceInfo ? { ...fallback.deviceInfo, ...source.deviceInfo } : { ...fallback.deviceInfo },
    }
  }

  function normalizeLoginSettings(source: any) {
    return {
      wechatQrLogin: typeof source?.wechatQrLogin === 'boolean' ? source.wechatQrLogin : true,
      qqQrLogin: typeof source?.qqQrLogin === 'boolean' ? source.qqQrLogin : false,
      napCatEndpoint: typeof source?.napCatEndpoint === 'string' ? source.napCatEndpoint.trim() : '',
      napCatSignature: typeof source?.napCatSignature === 'string' ? source.napCatSignature.trim() : '',
    }
  }

  async function loadDevicePresets() {
    try {
      const { data } = await api.get('/api/settings/device-presets')
      if (data?.ok && Array.isArray(data.data))
        devicePresets.value = data.data
    }
    catch (e) {
      console.error('加载设备预设失败:', e)
    }
  }

  function applyDevicePreset(presetId: string) {
    const preset = devicePresets.value.find(item => item.id === presetId)
    if (!preset)
      return
    const deviceInfo = { ...defaultDeviceInfo, ...(preset.deviceInfo || {}) }
    localSystemConfig.value = {
      ...localSystemConfig.value,
      os: deviceInfo.os || 'Windows',
      clientVersion: deviceInfo.clientVersion || '',
      deviceInfo,
    }
    selectedPresetId.value = presetId
  }

  async function loadSystemConfig() {
    systemConfigLoading.value = true
    try {
      const { data } = await api.get('/api/settings/system-config')
      if (data?.ok) {
        if (Array.isArray(data.data.timeZones) && data.data.timeZones.length) {
          timeZoneOptions.value = data.data.timeZones.map((option: any) => ({
            label: String(option.label || option.value || ''),
            value: String(option.value || 'Asia/Shanghai'),
          }))
        }
        defaultSystemConfig.value = normalizeSystemConfig(data.data.default, defaultSystemConfig.value)
        localSystemConfig.value = normalizeSystemConfig(data.data.saved || data.data.default, defaultSystemConfig.value)
        localLoginSettings.value = normalizeLoginSettings(data.data.loginSettings)
        savedSystemConfigSnapshot.value = JSON.stringify(localSystemConfig.value)
        savedLoginSettingsSnapshot.value = JSON.stringify(localLoginSettings.value)
      }
    }
    catch (e) {
      console.error('加载系统配置失败:', e)
    }
    finally {
      systemConfigLoading.value = false
    }
  }

  async function handleSaveLoginSettings() {
    loginSettingsSaving.value = true
    try {
      const { data } = await api.post('/api/settings/login-config', localLoginSettings.value)
      if (data?.ok) {
        localLoginSettings.value = normalizeLoginSettings(data.data)
        savedLoginSettingsSnapshot.value = JSON.stringify(localLoginSettings.value)
      }
      showAlert(data?.ok ? '登录设置已保存' : getApiErrorMessage(data, '保存失败'), data?.ok ? 'primary' : 'danger')
    }
    catch (e: any) {
      showAlert(`保存失败: ${getApiErrorMessage(e, '未知错误')}`, 'danger')
    }
    finally {
      loginSettingsSaving.value = false
    }
  }

  async function handleSaveSystemConfig() {
    systemConfigSaving.value = true
    try {
      localSystemConfig.value.clientVersion = localSystemConfig.value.deviceInfo.clientVersion
      localSystemConfig.value.os = localSystemConfig.value.deviceInfo.os
      const { data } = await api.post('/api/settings/system-config', localSystemConfig.value)
      if (data?.ok)
        savedSystemConfigSnapshot.value = JSON.stringify(localSystemConfig.value)
      showAlert(data?.ok ? '系统配置已保存，连接参数在下次登录时生效' : getApiErrorMessage(data, '保存失败'), data?.ok ? 'primary' : 'danger')
    }
    catch (e: any) {
      showAlert(`保存失败: ${getApiErrorMessage(e, '未知错误')}`, 'danger')
    }
    finally {
      systemConfigSaving.value = false
    }
  }

  async function handleResetSystemConfig() {
    systemConfigSaving.value = true
    try {
      const { data } = await api.post('/api/settings/system-config/reset')
      if (data?.ok) {
        localSystemConfig.value = normalizeSystemConfig(data.data.saved, defaultSystemConfig.value)
        selectedPresetId.value = ''
        savedSystemConfigSnapshot.value = JSON.stringify(localSystemConfig.value)
        showAlert('系统配置已重置，连接参数在下次登录时生效', 'primary')
      }
      else {
        showAlert(getApiErrorMessage(data, '重置失败'), 'danger')
      }
    }
    catch (e: any) {
      showAlert(`重置失败: ${getApiErrorMessage(e, '未知错误')}`, 'danger')
    }
    finally {
      systemConfigSaving.value = false
    }
  }

  const isSystemConfigDirty = computed(() =>
    Boolean(savedSystemConfigSnapshot.value)
    && JSON.stringify(localSystemConfig.value) !== savedSystemConfigSnapshot.value,
  )

  const isLoginSettingsDirty = computed(() =>
    Boolean(savedLoginSettingsSnapshot.value)
    && JSON.stringify(localLoginSettings.value) !== savedLoginSettingsSnapshot.value,
  )

  const isOfflineDirty = computed(() =>
    Boolean(savedOfflineSnapshot.value)
    && getOfflineGeneralSnapshot(localOffline.value) !== savedOfflineSnapshot.value,
  )

  const isPasswordFormDirty = computed(() => Boolean(passwordForm.value.old || passwordForm.value.new || passwordForm.value.confirm))

  const hasUnsavedSettings = computed(() =>
    showModal.value
    || (Boolean(savedStrategySnapshot.value) && JSON.stringify(localStrategySettings.value) !== savedStrategySnapshot.value)
    || (Boolean(savedAutomationSnapshot.value) && JSON.stringify(localAutomationSettings.value) !== savedAutomationSnapshot.value)
    || isSystemConfigDirty.value
    || isLoginSettingsDirty.value
    || isOfflineDirty.value
    || isPasswordFormDirty.value,
  )

  useUnsavedEditGuard(hasUnsavedSettings)

  const emptyReleasesSummary: ReleasesSummary = {
    totalCount: 0,
    compatibleCount: 0,
    outdatedCount: 0,
    totalSizeBytes: 0,
    outdatedSizeBytes: 0,
    orphanHostCount: 0,
    orphanWebCount: 0,
    orphanSizeBytes: 0,
  }

  const updateStatus = ref<SystemUpdateState | null>(null)

  const updateLoading = ref(false)

  const updateChecking = ref(false)

  const updatePulling = ref(false)

  const updateApplying = ref(false)

  const updateActionError = ref('')

  const updateRequestConfig = { skipErrorToast: true, timeout: 90_000 }

  let updateViewActive = true

  let updatePollTimer: ReturnType<typeof setTimeout> | null = null

  function clearUpdatePollTimer() {
    if (updatePollTimer) {
      clearTimeout(updatePollTimer)
      updatePollTimer = null
    }
  }

  function scheduleUpdatePollIfBusy() {
    clearUpdatePollTimer()
    if (!updateViewActive)
      return
    const status = updateStatus.value
    if (status?.job?.status === 'running' || status?.deployBusy) {
      updatePollTimer = setTimeout(() => {
        void loadUpdateStatus({ silent: true })
      }, 2000)
    }
  }

  async function loadUpdateStatus(options: { silent?: boolean } = {}) {
    if (!options.silent) {
      updateActionError.value = ''
      updateLoading.value = true
    }
    try {
      const { data } = await api.get('/api/system/update/status', updateRequestConfig)
      if (data?.ok && data.data) {
        updateStatus.value = data.data
        scheduleUpdatePollIfBusy()
      }
    }
    catch (e: any) {
      if (!options.silent)
        updateActionError.value = getApiErrorMessage(e, '获取更新状态失败')
      if (updateStatus.value?.job?.status === 'running')
        scheduleUpdatePollIfBusy()
    }
    finally {
      if (!options.silent)
        updateLoading.value = false
    }
  }

  onMounted(async () => {
    await accountStore.fetchAccounts()
    if (!currentAccountId.value && accounts.value.length > 0 && accounts.value[0]) {
      accountStore.selectAccount(String(accounts.value[0].id))
    }
    if (currentAccountId.value)
      await loadStrategyData(currentAccountId.value)
    else
      await settingStore.fetchSettings('')
    await userStore.fetchUserInfo()
    if (isAdmin.value) {
      await Promise.all([loadSystemConfig(), loadDevicePresets(), loadUpdateStatus(), qqBotStore.ensureLoaded().catch(() => {})])
    }
  })

  function handleReleaseStatusUpdated(nextStatus: SystemUpdateState) {
    updateStatus.value = nextStatus
    scheduleUpdatePollIfBusy()
  }

  async function handleCheckSystemUpdates() {
    updateChecking.value = true
    updateActionError.value = ''
    try {
      const { data } = await api.post('/api/system/update/check', {}, updateRequestConfig)
      if (data?.ok && data.data) {
        updateStatus.value = data.data
        scheduleUpdatePollIfBusy()
        if (data.data.behindCount > 0)
          toast.info(`发现 ${data.data.behindCount} 个可拉取更新`)
        else if (data.data.needsApply)
          toast.info(data.data.updateHint)
        else
          toast.success('当前分支已是最新')
      }
      else {
        updateActionError.value = getApiErrorMessage(data, '检查更新失败')
      }
    }
    catch (e: any) {
      updateActionError.value = getApiErrorMessage(e, '检查更新失败')
    }
    finally {
      updateChecking.value = false
    }
  }

  async function handlePullSystemUpdates() {
    updatePulling.value = true
    updateActionError.value = ''
    try {
      const { data } = await api.post('/api/system/update/pull', {}, updateRequestConfig)
      if (data?.ok && data.data?.status) {
        updateStatus.value = data.data.status
        scheduleUpdatePollIfBusy()
        if (data.data.pulled)
          toast.success(`代码已更新到 ${data.data.toCommit}`)
        else
          toast.info('当前没有可拉取的提交')
      }
      else {
        updateActionError.value = getApiErrorMessage(data, '拉取更新失败')
      }
    }
    catch (e: any) {
      updateActionError.value = getApiErrorMessage(e, '拉取更新失败')
    }
    finally {
      updatePulling.value = false
    }
  }

  async function handleApplySystemUpdate(pullFirst: boolean) {
    updateApplying.value = true
    updateActionError.value = ''
    try {
      const { data } = await api.post('/api/system/update/apply', { pullFirst }, updateRequestConfig)
      if (data?.ok && data.data?.status) {
        updateStatus.value = data.data.status
        scheduleUpdatePollIfBusy()
        if (data.data.job)
          toast.info('已开始更新，准备新版期间可以继续使用面板')
        else
          toast.success('网页端和服务端均无需更新')
      }
      else {
        updateActionError.value = getApiErrorMessage(data, '启动在线更新失败')
      }
    }
    catch (e: any) {
      updateActionError.value = getApiErrorMessage(e, '启动在线更新失败')
    }
    finally {
      updateApplying.value = false
    }
  }

  const updateHeadline = computed<{ label: string, tone: 'busy' | 'pending' | 'warn' | 'ok' | 'muted' }>(() => {
    const status = updateStatus.value
    if (!status)
      return { label: '', tone: 'muted' }
    if (status.job?.status === 'running' || status.deployBusy)
      return { label: '更新中', tone: 'busy' }
    if (!status.gitSupported)
      return { label: '不支持在线更新', tone: 'muted' }
    if (status.behindCount > 0)
      return { label: `${status.behindCount} 个可更新`, tone: 'pending' }
    if (status.needsApply)
      return { label: '待应用', tone: 'pending' }
    if (status.dirtyFiles.length || status.aheadCount > 0)
      return { label: '本地有改动', tone: 'warn' }
    if (status.hostMaintenance)
      return { label: '游戏连接服务', tone: 'muted' }
    if (!status.lastCheckedAt)
      return { label: '未检查', tone: 'muted' }
    return { label: '已是最新', tone: 'ok' }
  })

  function formatUpdateTimestamp(ms: number | null | undefined): string {
    if (!ms)
      return '未检查'
    const date = new Date(ms)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${date.getMonth() + 1}-${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  }

  watch(() => statusStore.realtimeReconnectCount, (count) => {
    if (count <= 0)
      return
    void loadUpdateStatus({ silent: true })
    void appUpdateStore.checkVersionNow(true)
  })

  onBeforeUnmount(() => {
    updateViewActive = false
    clearUpdatePollTimer()
  })

  return {
    applyDevicePreset,
    defaultSystemConfig,
    devicePresets,
    emptyReleasesSummary,
    formatUpdateTimestamp,
    handleApplySystemUpdate,
    handleChangePassword,
    handleCheckSystemUpdates,
    handlePullSystemUpdates,
    handleReleaseStatusUpdated,
    handleResetSystemConfig,
    handleSaveChannel,
    handleSaveLoginSettings,
    handleSaveOffline,
    handleSaveSystemConfig,
    handleTestOffline,
    loadUpdateStatus,
    localLoginSettings,
    localSystemConfig,
    loginSettingsSaving,
    osOptions,
    platformOptions,
    selectedPresetId,
    systemConfigLoading,
    systemConfigSaving,
    timeZoneOptions,
    updateActionError,
    updateApplying,
    updateChecking,
    updateHeadline,
    updateLoading,
    updatePulling,
    updateStatus,
  }
}
