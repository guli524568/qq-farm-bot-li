<script setup lang="ts">
import { useSettingsPage } from './settings/settings-setup'

const {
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
  accountToDelete,
  accounts,
  accountsLoading,
  activeSectionId,
  activeTab,
  applyDevicePreset,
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
  defaultSystemConfig,
  deleteLoading,
  devicePresets,
  dragOverBagSeed,
  draggingBagSeedId,
  dropBagSeed,
  editingAccount,
  emptyReleasesSummary,
  endBagSeedDrag,
  fertilizerLandTypeOptions,
  fertilizerOptions,
  formatUpdateTimestamp,
  getAccountAvatar,
  getPlatformClass,
  getPlatformLabel,
  handleAccountAvatarError,
  handleApplySystemUpdate,
  handleBagFallbackStrategyChange,
  handleChangePassword,
  handleCheckSystemUpdates,
  handleDelete,
  handlePreferredSeedChange,
  handlePullSystemUpdates,
  handleReleaseStatusUpdated,
  handleRenewByCard,
  handleResetSystemConfig,
  handleSaveChannel,
  handleSaveLoginSettings,
  handleSaveOffline,
  handleSaveSystemConfig,
  handleSaved,
  handleTestOffline,
  hasActivePushChannel,
  inRanch,
  isAccountActive,
  isAdmin,
  jumpToSection,
  loadUpdateStatus,
  loadedAccountId,
  localAutomationSettings,
  localLoginSettings,
  localOffline,
  localStrategySettings,
  localSystemConfig,
  loginSettingsSaving,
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
  osOptions,
  passwordForm,
  passwordSaving,
  plantingStrategyOptions,
  platformOptions,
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
  sectionNav,
  sectionNavLabel,
  selectAccount,
  selectedPresetId,
  setActiveTab,
  setBagSeedLandTypes,
  settingStore,
  settingsLoading,
  showAlert,
  showClearStoppedConfirm,
  showDeleteConfirm,
  showModal,
  sortedBagSeeds,
  startBagSeedDrag,
  stoppedAccountsCount,
  strategyPreviewLabel,
  strategySaving,
  systemConfigLoading,
  systemConfigSaving,
  timeZoneOptions,
  toggleAccount,
  tryAutoFix,
  updateActionError,
  updateApplying,
  updateChecking,
  updateHeadline,
  updateLoading,
  updatePulling,
  updateStatus,
  userStore,
  visibleTabs,
  wxAccountCount,
  wxPreflightBadge,
  wxPreflightSummary,
} = useSettingsPage()
</script>

<template>
  <div class="settings-page page-stack">
    <div class="settings-content">
      <PageTabs :value="activeTab" @update:value="setActiveTab">
        <NTab v-for="tab in visibleTabs" :key="tab.key" :name="tab.key">
          <span class="inline-flex items-center gap-2">
            <span :class="tab.icon" />
            {{ tab.label }}
          </span>
        </NTab>
      </PageTabs>

      <div class="settings-body">
        <!-- 账号管理 -->
        <div v-if="activeTab === 'account'" class="space-y-4">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 class="text-lg text-gray-900 font-bold dark:text-gray-100">
                账号管理
              </h3>
              <p class="mt-1 text-xs text-gray-500">
                共 {{ accounts.length }} 个账号，其中微信 {{ wxAccountCount }} 个
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <BaseButton
                variant="primary"
                size="sm"
                :loading="refreshWxCredentialsLoading"
                :disabled="accountsLoading || accounts.length === 0"
                @click="refreshWxCredentials"
              >
                <span class="i-carbon-renew mr-2" />
                <span class="hidden sm:inline">续期全部微信授权</span>
                <span class="sm:hidden">授权续期</span>
              </BaseButton>
              <BaseButton
                variant="secondary"
                size="sm"
                :disabled="stoppedAccountsCount === 0"
                @click="openClearStoppedConfirm"
              >
                <span class="i-carbon-trash-can mr-2" />
                <span class="hidden sm:inline">一键清理</span>
                <span class="sm:hidden">清理</span>
                ({{ stoppedAccountsCount }})
              </BaseButton>
              <BaseButton
                variant="primary"
                size="sm"
                @click="openAddModal"
              >
                <span class="i-carbon-add mr-2" />
                添加账号
              </BaseButton>
            </div>
          </div>

          <!-- Code 过期自动监听：能自动换码的自动补，不能自动补的一键打开补 Code 弹窗 -->
          <div
            class="farm-card border rounded-2xl bg-white p-3 shadow-md dark:bg-gray-800 sm:p-4"
            :class="codeAlerts.length ? '!border-amber-300 dark:!border-amber-700' : 'border-transparent'"
            role="region"
            aria-label="Code 自动监听"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="i-carbon-radar text-base text-amber-500" aria-hidden="true" />
                <strong class="text-sm text-gray-900 dark:text-gray-100">Code 自动监听</strong>
                <span class="rounded bg-green-50 px-1.5 py-0.5 text-[10px] text-green-600 dark:bg-green-900/30 dark:text-green-400">
                  已开启 · 每 10 秒检查
                </span>
              </div>
              <span class="text-xs text-gray-500">
                {{ codeAlerts.length ? `${codeAlerts.length} 个账号需要补 Code` : '所有账号 Code 正常' }}
              </span>
            </div>
            <p class="mt-1.5 text-xs text-gray-500">
              微信凭证到期前自动换 Code；QQ 掉线时尽力自动重签。补 Code 后账号会自动重新上线，失败时会提示手动补码。
            </p>
            <div v-if="codeAlerts.length" class="mt-3 flex flex-col gap-2">
              <div
                v-for="item in codeAlerts"
                :key="item.accountId"
                class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 dark:bg-amber-900/20"
              >
                <div class="min-w-0">
                  <p class="flex flex-wrap items-center gap-1.5 text-xs text-gray-800 font-medium dark:text-gray-100">
                    {{ item.name || item.accountId }}
                    <span class="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                      {{ codeLevelLabel(item.level) }}
                    </span>
                    <span class="text-[10px] text-gray-400">{{ getPlatformLabel(item.platform) }}</span>
                  </p>
                  <p class="mt-0.5 break-words text-xs text-gray-500">
                    {{ item.reason }}
                    <span v-if="codeFixResults[item.accountId]" :class="codeFixResults[item.accountId]?.ok ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'">
                      · {{ codeFixResults[item.accountId]?.message }}
                    </span>
                  </p>
                </div>
                <div class="flex shrink-0 gap-2">
                  <BaseButton
                    v-if="item.autoFixable"
                    variant="secondary"
                    size="sm"
                    :loading="codeFixing.has(item.accountId)"
                    @click="tryAutoFix(item, true)"
                  >
                    {{ autoFixDisabled.has(item.accountId) ? '重试自动补' : '自动补 Code' }}
                  </BaseButton>
                  <BaseButton variant="primary" size="sm" @click="openRefillCodeModal(item)">
                    立即补 Code
                  </BaseButton>
                </div>
              </div>
            </div>
          </div>

          <div v-if="accountsLoading && accounts.length === 0" class="py-8 text-center text-gray-500">
            <span class="i-carbon-circle-dash mb-2 inline-block animate-spin text-2xl" />
            <div>加载中...</div>
          </div>

          <div v-else-if="accounts.length === 0" class="farm-card rounded-2xl bg-white py-12 text-center shadow-md dark:bg-gray-800">
            <div class="i-carbon-user-avatar mb-4 inline-block text-4xl text-gray-400" />
            <p class="mb-4 text-gray-500">
              暂无账号
            </p>
            <BaseButton
              variant="text"
              size="sm"
              @click="openAddModal"
            >
              立即添加
            </BaseButton>
          </div>

          <div v-else class="grid grid-cols-1 gap-4 lg:grid-cols-3 sm:grid-cols-2 xl:grid-cols-4">
            <div
              v-for="acc in accounts"
              :key="acc.id"
              class="cursor-pointer border cartoon-card rounded-2xl bg-white p-3 shadow-md transition-all duration-200 dark:bg-gray-800 sm:p-4"
              :class="String(currentAccountId) === String(acc.id)
                ? 'ring-2'
                : 'border-transparent'"
              :style="String(currentAccountId) === String(acc.id)
                ? { borderColor: 'var(--theme-primary)', backgroundColor: 'rgba(var(--theme-primary-rgb, 59, 130, 246), 0.1)' }
                : {}"
              @click="selectAccount(acc)"
            >
              <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div class="min-w-0 flex flex-1 items-center gap-3">
                  <div class="h-10 w-10 flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-100 sm:h-12 sm:w-12 dark:bg-gray-700">
                    <img
                      v-if="canShowAccountAvatar(acc)"
                      :src="getAccountAvatar(acc)"
                      class="h-full w-full object-cover"
                      @error="handleAccountAvatarError(acc)"
                    >
                    <span v-else class="i-carbon-user text-xl text-gray-400 sm:text-2xl" />
                  </div>
                  <div class="min-w-0 flex-1">
                    <h4 class="truncate text-base font-bold sm:text-lg">
                      {{ acc.name || acc.nick || acc.id }}
                    </h4>
                    <div class="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span
                        v-if="acc.platform"
                        class="rounded px-1.5 py-0.5 text-[10px] leading-tight font-medium"
                        :class="getPlatformClass(acc.platform)"
                      >
                        {{ getPlatformLabel(acc.platform) }}
                      </span>
                      <span class="truncate text-xs text-gray-500 sm:text-sm">
                        {{ acc.uin || '未绑定' }}
                      </span>
                    </div>
                  </div>
                </div>
                <div class="flex items-center justify-end gap-2 sm:flex-col sm:items-end">
                  <BaseButton
                    variant="secondary"
                    size="sm"
                    class="border rounded-full shadow-sm transition-all duration-500 ease-in-out sm:w-20 active:scale-95"
                    :class="isAccountActive(acc) ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100 focus:ring-red-500 active:border-red-300 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/30 dark:focus:ring-red-500 dark:active:border-red-700' : 'border-green-200 bg-green-50 text-green-600 hover:bg-green-100 focus:ring-green-500 active:border-green-300 dark:border-green-800 dark:bg-green-900/20 dark:text-green-400 dark:hover:bg-green-900/30 dark:focus:ring-green-500 dark:active:border-green-700'"
                    :disabled="acc.runtimeState === 'stopping'"
                    @click.stop="toggleAccount(acc)"
                  >
                    <span class="mr-1" :class="isAccountActive(acc) ? 'i-carbon-stop-filled' : 'i-carbon-play-filled'" />
                    {{ isAccountActive(acc) ? '停止' : '启动' }}
                  </BaseButton>
                </div>
              </div>

              <div class="mt-3 min-h-5 flex items-center gap-2 text-xs text-gray-600 tabular-nums dark:text-gray-300" role="status">
                <span v-if="runtimeState(acc).busy" class="i-carbon-circle-dash shrink-0 animate-spin" />
                <span v-else class="h-2 w-2 shrink-0 rounded-full" :class="runtimeState(acc).color" />
                <span class="min-w-0 break-words">{{ runtimeState(acc).text }}</span>
              </div>

              <p v-if="acc.platform === 'wx'" class="mt-3 break-words text-xs tabular-nums" :class="credentialStatus(acc).color">
                {{ credentialStatus(acc).text }}
              </p>

              <div v-if="wxPreflightBadge(acc)" class="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span
                  class="rounded px-1.5 py-0.5 text-[10px] leading-tight font-medium"
                  :class="wxPreflightBadge(acc)?.badgeClass"
                  :title="wxPreflightBadge(acc)?.hint"
                >
                  免扫码续期：{{ wxPreflightBadge(acc)?.text }}
                </span>
                <span class="hidden text-[10px] text-gray-400 sm:inline">{{ wxPreflightBadge(acc)?.hint }}</span>
              </div>

              <p
                v-if="wxPreflightSummary(acc)"
                class="mt-1.5 break-words text-xs tabular-nums"
                :class="wxPreflightSummary(acc)?.color"
                :title="wxPreflightSummary(acc)?.hint"
              >
                {{ wxPreflightSummary(acc)?.text }}
              </p>

              <!-- 微信账号比 QQ 多出凭证状态、免扫码标记与续期统计三块，卡片高度天然不一致。
                   PC 端（sm 起）用这段弹性占位把剩余高度吃掉，让所有卡片的横线与底部按钮行
                   落在同一水平线上；手机端单列排布不需要对齐，直接不渲染。 -->
              <div class="hidden sm:block sm:flex-1" aria-hidden="true" />

              <div class="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 sm:mt-4 dark:border-gray-700 sm:pt-4">
                <div class="hidden items-center gap-2 text-xs text-gray-500 sm:flex">
                  <span>{{ acc.name ? '点击卡片切换当前账号' : '' }}</span>
                </div>

                <div class="flex flex-1 justify-end gap-1 sm:flex-initial sm:gap-2">
                  <BaseButton
                    variant="ghost"
                    class="min-h-[36px] min-w-[36px] !p-2"
                    title="设置"
                    @click.stop="openSettings(acc)"
                  >
                    <span class="i-carbon-settings" />
                  </BaseButton>
                  <BaseButton
                    variant="ghost"
                    class="min-h-[36px] min-w-[36px] !p-2"
                    title="编辑"
                    @click.stop="openEditModal(acc)"
                  >
                    <span class="i-carbon-edit" />
                  </BaseButton>
                  <BaseButton
                    variant="ghost"
                    class="min-h-[36px] min-w-[36px] text-red-500 !p-2 dark:text-red-400 hover:text-red-600 dark:hover:text-red-300"
                    title="删除"
                    @click.stop="handleDelete(acc)"
                  >
                    <span class="i-carbon-trash-can" />
                  </BaseButton>
                </div>
              </div>
            </div>
          </div>

          <AccountKeepAliveCard v-if="isAdmin" @notify="showAlert" />

          <!-- 收获关联（大小号）：仅模型层，联动收获链路尚未接入 -->
          <HarvestLinkSettings
            v-if="currentAccountId"
            :account-id="currentAccountId"
            :accounts="accounts"
            @open-account="selectAccount({ id: $event })"
          />

          <AccountModal
            :show="showModal"
            :edit-data="editingAccount"
            @close="showModal = false"
            @saved="handleSaved"
          />

          <ConfirmModal
            :show="showDeleteConfirm"
            :loading="deleteLoading"
            title="删除账号"
            :message="accountToDelete ? `确定要删除账号 ${accountToDelete.name || accountToDelete.id} 吗?` : ''"
            confirm-text="删除"
            type="danger"
            @close="!deleteLoading && (showDeleteConfirm = false)"
            @cancel="!deleteLoading && (showDeleteConfirm = false)"
            @confirm="confirmDelete"
          />

          <ConfirmModal
            :show="showClearStoppedConfirm"
            :loading="clearStoppedLoading"
            title="一键清理已停止账号"
            :message="`确定要清理 ${stoppedAccountsCount} 个已停止的账号吗？此操作不可恢复！`"
            confirm-text="确认清理"
            type="danger"
            @close="!clearStoppedLoading && (showClearStoppedConfirm = false)"
            @cancel="!clearStoppedLoading && (showClearStoppedConfirm = false)"
            @confirm="confirmClearStopped"
          />
        </div>

        <!-- 策略设置 -->
        <div v-else-if="activeTab === 'strategy' && !inRanch" class="space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="flex items-center gap-2 text-lg text-gray-900 font-bold dark:text-gray-100">
              <div class="i-fas-cog text-lg" />
              策略设置
              <span v-if="currentAccountName" class="ml-2 text-sm text-gray-500 font-normal dark:text-gray-400">
                ({{ currentAccountName }})
              </span>
            </h3>
          </div>

          <div v-if="settingsLoading" class="py-4 text-center text-gray-500">
            <span class="i-carbon-circle-dash mx-auto mb-2 inline-block animate-spin text-2xl" />
            <p>加载中...</p>
          </div>

          <div v-else-if="!currentAccountId || loadedAccountId !== currentAccountId" class="py-8 text-center text-gray-500">
            <div class="i-carbon-settings mx-auto mb-2 text-3xl text-gray-400" />
            <p>{{ currentAccountId ? '账号设置加载失败，请切换账号或刷新页面重试' : '请先选择账号' }}</p>
          </div>

          <div v-else class="space-y-4">
            <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
              <BaseSelect
                v-model="localStrategySettings.plantingStrategy"
                label="种植策略"
                :options="plantingStrategyOptions"
              />
              <BaseSelect
                v-if="localStrategySettings.plantingStrategy === 'preferred'"
                v-model="localStrategySettings.preferredSeedId"
                label="优先种植种子"
                :options="preferredSeedOptions"
              />
              <BaseSelect
                v-else-if="localStrategySettings.plantingStrategy === 'bag_priority' && localStrategySettings.bagSeedFallbackStrategy === 'preferred'"
                v-model="localStrategySettings.preferredSeedId"
                label="优先种植种子"
                :options="preferredSeedOptions"
                @change="handlePreferredSeedChange"
              />
              <div v-else class="flex flex-col gap-1.5">
                <label class="text-sm text-gray-700 font-medium dark:text-gray-300">
                  {{ localStrategySettings.plantingStrategy === 'bag_priority' ? '第二优先策略预览' : '策略选种预览' }}
                </label>
                <div
                  class="w-full flex items-center justify-between border border-gray-200 rounded-lg bg-gray-50 px-3 py-2 text-gray-500 dark:border-gray-600 dark:bg-gray-800/50 dark:text-gray-400"
                >
                  <span class="truncate">{{ strategyPreviewLabel ?? '加载中...' }}</span>
                  <span class="shrink-0 text-lg text-gray-400">▼</span>
                </div>
              </div>
            </div>

            <div v-if="localStrategySettings.plantingStrategy === 'bag_priority'" class="space-y-3">
              <BaseSelect
                v-model="localStrategySettings.bagSeedFallbackStrategy"
                label="第二优先策略"
                :options="BAG_FALLBACK_STRATEGY_OPTIONS"
                @change="handleBagFallbackStrategyChange"
              />
              <div class="border border-gray-200 rounded-lg bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-800/40">
                <BaseSwitch
                  v-model="localStrategySettings.bagSeedMultiLandReservationEnabled"
                  label="为高优先级多格种子预留土地"
                />
                <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  开启后可能暂时留空部分土地，直到明确排在前面的多格种子凑齐连续布局。默认关闭。
                </p>
              </div>
              <div class="border border-amber-200 rounded-lg bg-amber-50/70 p-3 space-y-3 dark:border-amber-800/50 dark:bg-amber-900/20">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div class="text-sm text-amber-900 font-semibold dark:text-amber-200">
                      背包种子优先顺序
                    </div>
                    <p class="mt-1 text-xs text-amber-700/90 dark:text-amber-300/90">
                      先按下方顺序消耗背包中的 1x1 / 2x2 种子；背包种子不足时，再按“第二优先策略”补种。切换第二优先策略或重置时会据此重新排序。
                    </p>
                    <p class="mt-1 text-xs text-amber-700/90 dark:text-amber-300/90">
                      配了土地限制的种子会先占用它能种的地块，再由不限制的种子使用剩余空地。
                    </p>
                  </div>
                  <NButton
                    size="tiny"
                    type="warning"
                    secondary
                    @click="resetBagSeedPriority"
                  >
                    重置顺序
                  </NButton>
                </div>
                <div v-if="bagSeedsLoading" class="py-4 text-center text-sm text-amber-700 dark:text-amber-300">
                  加载中...
                </div>
                <div v-else-if="bagSeedsError" class="py-4 text-center text-sm text-red-600 dark:text-red-400">
                  {{ bagSeedsError }}
                </div>
                <div v-else-if="bagSeeds.length === 0" class="py-4 text-center text-sm text-amber-700 dark:text-amber-300">
                  背包中暂无 1x1 / 2x2 种子
                </div>
                <div v-else class="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  <BagSeedPriorityItem
                    v-for="(seed, index) in sortedBagSeeds"
                    :key="seed.seedId"
                    :seed="seed"
                    :index="index"
                    :land-types="localStrategySettings.bagSeedLandTypes[String(seed.seedId)]"
                    :land-type-options="fertilizerLandTypeOptions"
                    :dragging="draggingBagSeedId === seed.seedId"
                    :can-move-up="index > 0"
                    :can-move-down="index < sortedBagSeeds.length - 1"
                    @move-up="moveBagSeedUp(seed.seedId)"
                    @move-down="moveBagSeedDown(seed.seedId)"
                    @update:land-types="setBagSeedLandTypes(seed.seedId, $event)"
                    @drag-start="startBagSeedDrag(seed.seedId, $event)"
                    @drag-end="endBagSeedDrag"
                    @drag-over="dragOverBagSeed(seed.seedId, $event)"
                    @drop="dropBagSeed(seed.seedId, $event)"
                  />
                </div>
                <div v-if="orphanRestrictedSeeds.length > 0" class="border-t border-amber-200 pt-2 dark:border-amber-800/50">
                  <div class="text-xs text-amber-800 dark:text-amber-300">
                    未持有但已配限制
                  </div>
                  <p class="mt-1 text-[11px] text-amber-700/80 dark:text-amber-300/80">
                    这些种子当前不在背包中，限制已保留，重新入库后仍生效。
                  </p>
                  <div class="mt-2 flex flex-wrap gap-1.5">
                    <span
                      v-for="item in orphanRestrictedSeeds"
                      :key="item.seedId"
                      class="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-[11px] text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                    >
                      {{ item.name }} · {{ item.scope }}
                      <button
                        type="button"
                        class="i-carbon-close text-amber-600 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-100"
                        :title="`清除 ${item.name} 的土地限制`"
                        :aria-label="`清除 ${item.name} 的土地限制`"
                        @click="setBagSeedLandTypes(item.seedId, [])"
                      />
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
              <BaseInput
                v-model.number="localStrategySettings.intervals.farmMin"
                label="农场巡查最小 (秒)"
                type="number"
                min="1"
              />
              <BaseInput
                v-model.number="localStrategySettings.intervals.farmMax"
                label="农场巡查最大 (秒)"
                type="number"
                min="1"
              />
            </div>

            <div class="grid grid-cols-2 gap-3 md:grid-cols-2">
              <BaseInput
                v-model.number="localStrategySettings.intervals.friendMin"
                label="好友任务最小 (秒)"
                type="number"
                min="1"
              />
              <BaseInput
                v-model.number="localStrategySettings.intervals.friendMax"
                label="好友任务最大 (秒)"
                type="number"
                min="1"
              />
            </div>

            <div class="flex flex-wrap items-center gap-4 border-t pt-3 dark:border-gray-700">
              <BaseSwitch
                v-model="localStrategySettings.friendQuietHours.enabled"
                label="启用静默时段"
              />
              <div class="flex items-center gap-2">
                <NTimePicker
                  v-model:formatted-value="localStrategySettings.friendQuietHours.start"
                  class="w-28"
                  format="HH:mm"
                  value-format="HH:mm"
                  :clearable="false"
                  :disabled="!localStrategySettings.friendQuietHours.enabled"
                  size="small"
                />
                <span class="text-xs text-gray-500">-</span>
                <NTimePicker
                  v-model:formatted-value="localStrategySettings.friendQuietHours.end"
                  class="w-28"
                  format="HH:mm"
                  value-format="HH:mm"
                  :clearable="false"
                  :disabled="!localStrategySettings.friendQuietHours.enabled"
                  size="small"
                />
              </div>
              <BaseSwitch
                v-model="localStrategySettings.friendQuietHours.continueFarm"
                label="静默时继续农场巡查"
                :disabled="!localStrategySettings.friendQuietHours.enabled"
              />
            </div>

            <div class="border-t pt-3 space-y-3 dark:border-gray-700">
              <h4 class="text-sm text-gray-700 font-medium dark:text-gray-300">
                种植与偷菜延迟设置
              </h4>
              <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
                <BaseSwitch
                  v-model="localStrategySettings.plantOrderRandom"
                  label="种植顺序随机"
                />
                <BaseInput
                  v-model.number="localStrategySettings.plantDelaySeconds"
                  label="种植延迟 (秒)"
                  type="number"
                  min="0"
                  max="60"
                />
                <BaseInput
                  v-model.number="localStrategySettings.stealDelaySeconds"
                  label="偷菜延迟 (秒)"
                  type="number"
                  min="0"
                  max="300"
                />
              </div>
            </div>

            <div class="flex justify-end gap-2 border-t pt-3 dark:border-gray-700">
              <BaseButton
                variant="primary"
                size="sm"
                :loading="strategySaving"
                @click="saveStrategySettings"
              >
                保存策略设置
              </BaseButton>
            </div>
          </div>
        </div>

        <!-- 自动控制：和系统设置同一套外壳——宽屏左侧分区目录 + 右侧单列卡片，
             卡片位置由分区顺序决定，不再按高度做瀑布流（加一块别的卡不会跳位）。 -->
        <div v-else-if="activeTab === 'automation'" class="settings-shell">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-1">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-lg text-gray-900 font-bold dark:text-gray-100">
                自动控制
              </h3>
              <span
                v-if="currentAccountName"
                class="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300"
              >
                {{ currentAccountName }}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <p class="text-xs text-gray-500 dark:text-gray-400">
                按账号保存，切换账号会读取该账号自己的开关
              </p>
              <BaseButton
                variant="primary"
                size="sm"
                :loading="automationSaving"
                :disabled="settingsLoading || !currentAccountId"
                @click="saveAutomationSettings"
              >
                <span class="i-carbon-save mr-1.5" />
                保存
              </BaseButton>
            </div>
          </div>

          <div class="settings-layout">
            <nav v-if="sectionNav.length" class="settings-nav" :aria-label="sectionNavLabel">
              <a
                v-for="item in sectionNav"
                :key="item.id"
                :href="`#${item.id}`"
                class="settings-nav__item"
                :class="{ 'is-active': activeSectionId === item.id }"
                :aria-current="activeSectionId === item.id ? 'location' : undefined"
                @click.prevent="jumpToSection(item.id)"
              >
                <span class="settings-nav__label">{{ item.label }}</span>
              </a>
            </nav>
            <div ref="sectionHostRef" class="settings-stack">
              <div v-if="settingsLoading" class="py-8 text-center text-gray-500">
                <span class="i-carbon-circle-dash mx-auto mb-2 inline-block animate-spin text-2xl" />
                <p>加载中...</p>
              </div>

              <div v-else-if="!currentAccountId || loadedAccountId !== currentAccountId" class="py-8 text-center text-gray-500">
                <div class="i-carbon-settings mx-auto mb-2 text-3xl text-gray-400" />
                <p>{{ currentAccountId ? '账号设置加载失败，请切换账号或刷新页面重试' : '请先选择账号' }}</p>
              </div>

              <AutomationSettingsForm
                v-else
                v-model="localAutomationSettings"
                nav
                :saving="automationSaving"
                :in-ranch="inRanch"
                :fertilizer-land-type-options="fertilizerLandTypeOptions"
                :fertilizer-options="fertilizerOptions"
                @save="saveAutomationSettings"
              />
            </div>
          </div>
        </div>

        <!-- 系统设置：按「连接 / 通知 / 安全 / 工具 / 维护」分组。
             分组内是显式两列栅格，卡片位置由所属分组决定，
             不再是高度平衡的瀑布流——加一张卡不会把别处的卡顶走。 -->
        <!-- 系统设置：宽屏左侧分区目录 + 右侧单列卡片；窄屏目录退化成页首横向标签。
             单列而不是两列栅格：卡片位置固定，加一块新配置不会让别的块跳位；
             卡片内部自己用多列排字段，横向空间不浪费。 -->
        <div v-else-if="activeTab === 'system'" class="settings-shell">
          <div class="settings-layout">
            <nav v-if="sectionNav.length" class="settings-nav" :aria-label="sectionNavLabel">
              <a
                v-for="item in sectionNav"
                :key="item.id"
                :href="`#${item.id}`"
                class="settings-nav__item"
                :class="{ 'is-active': activeSectionId === item.id }"
                :aria-current="activeSectionId === item.id ? 'location' : undefined"
                @click.prevent="jumpToSection(item.id)"
              >
                <span class="settings-nav__label">{{ item.label }}</span>
                <span
                  v-if="item.id === 'settings-update' && (updateStatus?.behindCount ?? 0) > 0"
                  class="settings-nav__badge"
                  :title="`${updateStatus?.behindCount} 个可拉取更新`"
                >
                  {{ updateStatus?.behindCount }}
                </span>
              </a>
            </nav>
            <div ref="sectionHostRef" class="settings-stack">
          <SettingsSection v-if="isAdmin" id="settings-env" data-nav="运行环境" title="运行环境" subtitle="服务器连接、时区与客户端设备参数" icon="i-carbon-settings-adjust" tone="blue">
          <div v-if="systemConfigLoading" class="py-8 text-center text-gray-500">
            <span class="i-svg-spinners-90-ring-with-bg inline-block text-2xl" />
          </div>
          <div v-else class="space-y-3">
            <div v-if="devicePresets.length" class="border border-gray-200 rounded-lg bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-900/30">
              <label class="mb-2 block text-sm text-gray-700 font-medium dark:text-gray-300">设备预设</label>
              <div class="flex flex-wrap gap-2">
                <NButton
                  v-for="preset in devicePresets"
                  :key="preset.id"
                  size="small"
                  :type="selectedPresetId === preset.id ? 'primary' : 'default'"
                  :secondary="selectedPresetId !== preset.id"
                  :title="preset.description"
                  @click="applyDevicePreset(preset.id)"
                >
                  {{ preset.name }}
                </NButton>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <BaseInput
                v-model="localSystemConfig.serverUrl"
                label="服务器地址"
                type="text"
                placeholder="wss://..."
              />
              <div>
                <BaseSelect
                  v-model="localSystemConfig.timeZone"
                  label="系统时区"
                  :options="timeZoneOptions"
                />
                <p class="mt-1 text-xs text-gray-500 leading-relaxed dark:text-gray-400">
                  礼包、任务、安静时段和日志均以此时区为准。
                </p>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div class="border border-gray-200 rounded-lg bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-900/30">
                <label class="mb-2 block text-sm text-gray-700 font-medium dark:text-gray-300">平台</label>
                <div class="flex flex-wrap gap-2">
                  <NButton
                    v-for="option in platformOptions"
                    :key="option.value"
                    size="small"
                    :type="localSystemConfig.platform === option.value ? 'primary' : 'default'"
                    :secondary="localSystemConfig.platform !== option.value"
                    @click="localSystemConfig.platform = option.value"
                  >
                    {{ option.label }}
                  </NButton>
                </div>
              </div>
              <div class="border border-gray-200 rounded-lg bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-900/30">
                <label class="mb-2 block text-sm text-gray-700 font-medium dark:text-gray-300">系统</label>
                <div class="flex flex-wrap gap-2">
                  <NButton
                    v-for="option in osOptions"
                    :key="option.value"
                    size="small"
                    :type="localSystemConfig.deviceInfo.os === option.value ? 'primary' : 'default'"
                    :secondary="localSystemConfig.deviceInfo.os !== option.value"
                    @click="localSystemConfig.deviceInfo.os = option.value; localSystemConfig.os = option.value"
                  >
                    {{ option.label }}
                  </NButton>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <BaseInput
                v-model="localSystemConfig.deviceInfo.clientVersion"
                label="QQ 客户端版本"
                type="text"
                :placeholder="defaultSystemConfig.deviceInfo.clientVersion || '从服务器加载中...'"
              />
              <BaseInput
                v-model="localSystemConfig.wxClientVersion"
                label="微信客户端版本"
                type="text"
                :placeholder="defaultSystemConfig.wxClientVersion || '从服务器加载中...'"
              />
              <BaseInput
                v-model="localSystemConfig.deviceInfo.sysSoftware"
                label="系统版本"
                type="text"
                placeholder="Windows 10"
              />
              <BaseInput
                v-model="localSystemConfig.deviceInfo.deviceId"
                label="设备标识"
                type="text"
                placeholder="DESKTOP-PC<WPC>"
              />
              <BaseInput
                v-model="localSystemConfig.deviceInfo.memory"
                label="内存 (MB)"
                type="text"
                placeholder="16384"
              />
              <BaseInput
                v-model="localSystemConfig.deviceInfo.network"
                label="网络"
                type="text"
                placeholder="wifi"
              />
              <BaseInput
                v-model="localSystemConfig.deviceInfo.userAgent"
                label="User-Agent"
                type="text"
                placeholder="Mozilla/5.0 ..."
              />
            </div>

            <div class="flex justify-end gap-2 border-t pt-3 dark:border-gray-700">
              <BaseButton variant="secondary" size="sm" :loading="systemConfigSaving" @click="handleResetSystemConfig">
                重置
              </BaseButton>
              <BaseButton variant="primary" size="sm" :loading="systemConfigSaving" @click="handleSaveSystemConfig">
                保存运行环境
                </BaseButton>
            </div>
          </div>
          </SettingsSection>

          <SettingsSection v-if="isAdmin" id="settings-login" data-nav="登录设置" title="登录设置" subtitle="控制添加账号时可用的扫码登录方式" icon="i-carbon-login" tone="violet">
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div class="border border-gray-200 rounded-lg bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-900/30">
              <BaseSwitch v-model="localLoginSettings.wechatQrLogin" label="微信扫码登录" />
            </div>
            <div class="border border-gray-200 rounded-lg bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-900/30">
              <BaseSwitch v-model="localLoginSettings.qqQrLogin" label="QQ扫码登录" />
            </div>
          </div>

          <div class="mt-3 flex justify-end border-t pt-3 dark:border-gray-700">
            <BaseButton
              variant="primary"
              size="sm"
              :loading="loginSettingsSaving"
              @click="handleSaveLoginSettings"
            >
              保存登录设置
            </BaseButton>
          </div>
          </SettingsSection>

          <SettingsSection v-if="isAdmin" id="settings-notify" data-nav="通知设置" title="通知类型与文案" subtitle="选择要通知的事件，并自定义下线提醒的标题与内容。" icon="i-carbon-notification" tone="green">
          <fieldset v-if="localOffline.notificationTypes" class="min-w-0">
            <legend class="notification-type-label mb-3">
              通知类型
            </legend>
            <div class="flex flex-wrap gap-2">
              <div class="notification-type-option">
                <BaseSwitch v-model="localOffline.notificationTypes.offline" label="账号下线" />
              </div>
              <div class="notification-type-option flex-wrap justify-between gap-x-3 gap-y-2" role="group" aria-labelledby="notification-merchant-label">
                <span id="notification-merchant-label" class="notification-type-label">神秘商人</span>
                <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <BaseSwitch v-model="localOffline.notificationTypes.mysteryArrival" label="到货" />
                  <BaseSwitch v-model="localOffline.notificationTypes.mysteryPurchase" label="自动购买" />
                </div>
              </div>
              <div class="notification-type-option">
                <BaseSwitch v-model="localOffline.notificationTypes.rareShopPurchase" label="稀有商店购买" />
              </div>
            </div>
          </fieldset>

          <p class="mt-2 text-xs text-gray-500 leading-relaxed dark:text-gray-400">
            神秘商人提醒还需在对应账号的「自动控制」中开启，这里只决定是否推送。
          </p>

          <div class="grid grid-cols-1 mt-3 gap-3 sm:grid-cols-2">
            <BaseInput
              v-model="localOffline.title"
              label="下线通知标题"
              type="text"
              placeholder="提醒标题"
            />
            <BaseInput
              v-model.number="localOffline.offlineDeleteSec"
              label="离线删除账号 (秒)"
              type="number"
              min="0"
              placeholder="0 表示不删除"
            />
            <BaseInput
              v-model="localOffline.msg"
              label="下线通知内容"
              type="text"
              placeholder="提醒内容"
              class="sm:col-span-2"
            />
          </div>

          <div class="mt-3 flex justify-end border-t pt-3 dark:border-gray-700">
            <BaseButton
              variant="primary"
              size="sm"
              :loading="offlineSaving"
              :disabled="offlineTesting || settingStore.supportsPushChannels === null"
              @click="handleSaveOffline"
            >
              保存通知设置
            </BaseButton>
          </div>
          </SettingsSection>

          <SettingsSection v-if="isAdmin" id="settings-channels" data-nav="推送渠道" title="推送渠道" subtitle="邮件、钉钉、企业微信、Webhook 等渠道逐个启用；邮件渠道使用下方 SMTP 配置发件。" icon="i-carbon-send-alt" tone="sky">
          <PushChannelsManager
            :config="localOffline"
            :saving="offlineSaving || settingStore.supportsPushChannels === null"
            :supports-channels="settingStore.supportsPushChannels !== false"
            @save-channel="handleSaveChannel"
          />

          <div class="mt-3 flex justify-end border-t pt-3 dark:border-gray-700">
            <BaseButton
              variant="secondary"
              size="sm"
              :loading="offlineTesting"
              :disabled="offlineSaving || !hasActivePushChannel"
              @click="handleTestOffline"
            >
              测试已启用渠道
            </BaseButton>
          </div>
          </SettingsSection>

          <SettingsSection v-if="isAdmin" id="settings-smtp" data-nav="邮件服务" title="邮件服务（SMTP）" subtitle="全局发件配置，所有「邮箱」推送渠道都使用这里的发件邮箱。" icon="i-carbon-email" tone="green">
            <SmtpSettings embedded />
          </SettingsSection>

          <!-- QQ 机器人组件自带标题与开关，且内部是多列卡片；
               这里只提供锚点，不再套一层 SettingsSection 的头部。 -->
          <div v-if="qqBotStore.config.channelEnabled" id="settings-qqbot" data-nav="QQ 机器人">
            <QQBotPushSettings v-if="isAdmin" />
          </div>

                    <SettingsSection v-if="!isAdmin" id="settings-account-plan" data-nav="我的账户" title="我的账户与卡密续费" subtitle="查看账号配额与有效期，使用卡密自助续费或扩充配额" icon="i-carbon-user-profile" tone="blue">
            <div class="space-y-4">
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div class="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                  <div class="text-xs text-gray-500">登录账号</div>
                  <div class="mt-1 text-base font-semibold">{{ userStore.userInfo?.username || '—' }}</div>
                </div>
                <div class="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                  <div class="text-xs text-gray-500">账号配额（已用 / 上限）</div>
                  <div class="mt-1 text-base font-semibold">{{ accounts.length }} / {{ accountQuotaText }}</div>
                </div>
                <div class="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
                  <div class="text-xs text-gray-500">有效期至</div>
                  <div class="mt-1 text-base font-semibold">{{ accountExpiryText }}</div>
                </div>
              </div>
              <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div class="flex-1">
                  <BaseInput v-model="renewCardCode" placeholder="输入卡密（续费或配额卡）" clearable />
                </div>
                <BaseButton variant="primary" :loading="renewLoading" @click="handleRenewByCard">卡密续费</BaseButton>
              </div>
              <p class="text-xs text-gray-500">时间卡可延长使用有效期；配额卡可增加可同时运行的游戏账号上限。续费后刷新即可生效。</p>
            </div>
          </SettingsSection>
          <SettingsSection id="settings-admin" data-nav="账户安全" :title="isAdmin ? '修改管理员密码' : '修改登录密码'" subtitle="更新你的登录凭据（修改后需重新登录）" icon="i-carbon-password" tone="amber">
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <BaseInput
              v-model="passwordForm.old"
              label="当前密码"
              type="password"
              placeholder="当前管理员密码"
            />
            <BaseInput
              v-model="passwordForm.new"
              label="新密码"
              type="password"
              placeholder="至少 6 位"
            />
            <BaseInput
              v-model="passwordForm.confirm"
              label="确认新密码"
              type="password"
              placeholder="再次输入新密码"
            />
          </div>

          <div class="mt-3 flex items-center justify-end border-t pt-3 dark:border-gray-700">
            <BaseButton
              variant="primary"
              size="sm"
              :loading="passwordSaving"
              @click="handleChangePassword"
            >
              修改管理员密码
            </BaseButton>
          </div>
          </SettingsSection>

          <SettingsSection v-if="isAdmin" id="settings-giftcode" data-nav="口令码兑换" title="口令码兑换" subtitle="向指定在线账号或全部在线账号发送游戏口令码 / 礼包码兑换请求" icon="i-carbon-gift" tone="rose">
            <GiftCodeRedeemCard embedded />
          </SettingsSection>

          <SettingsSection v-if="isAdmin" id="settings-resources" data-nav="官方资源" title="官方资源同步" subtitle="从官方 CDN 拉取新版配置表、物品与作物图标及变异贴图，写入独立覆盖层并热重载生效" icon="i-carbon-cloud-download" tone="green">
            <GameResourceSyncPanel />
          </SettingsSection>

          <SettingsSection v-if="isAdmin" class="system-update-card min-w-0" id="settings-update" data-nav="版本更新" title="版本更新" subtitle="检查分支更新、拉取代码与回滚历史版本" icon="i-carbon-renew" tone="blue">
          <div v-if="updateLoading && !updateStatus" class="py-6 text-center text-gray-500">
            <span class="i-svg-spinners-90-ring-with-bg inline-block text-2xl" />
          </div>
          <div v-else-if="updateStatus" class="update-workspace">
            <section class="update-pane update-pane--status" aria-labelledby="update-status-title">
              <header class="update-pane__head">
                <div class="update-pane__heading">
                  <h5 id="update-status-title" class="update-pane__title">
                    当前版本
                  </h5>
                  <span class="update-state" :class="`update-state--${updateHeadline.tone}`">
                    <span v-if="updateHeadline.tone === 'busy'" class="i-svg-spinners-90-ring-with-bg" aria-hidden="true" />
                    {{ updateHeadline.label }}
                  </span>
                </div>
                <div class="update-pane__actions">
                  <BaseButton
                    variant="secondary"
                    size="sm"
                    :loading="updateChecking"
                    :disabled="!updateStatus.canCheck || updatePulling || updateApplying || updateStatus.deployBusy"
                    @click="handleCheckSystemUpdates"
                  >
                    <span class="i-carbon-renew mr-1" aria-hidden="true" />检查更新
                  </BaseButton>
                  <BaseButton
                    v-if="updateStatus.canPull"
                    variant="secondary"
                    size="sm"
                    :loading="updatePulling"
                    :disabled="updateChecking || updateApplying || updateStatus.deployBusy"
                    @click="handlePullSystemUpdates"
                  >
                    仅拉取代码
                  </BaseButton>
                  <BaseButton
                    v-if="updateStatus.applySupported && updateStatus.behindCount > 0"
                    variant="primary"
                    size="sm"
                    :loading="updateApplying"
                    :disabled="!updateStatus.canApply || updateChecking || updatePulling"
                    @click="handleApplySystemUpdate(true)"
                  >
                    拉取并更新
                  </BaseButton>
                  <BaseButton
                    v-else-if="updateStatus.applySupported && updateStatus.needsApply"
                    variant="primary"
                    size="sm"
                    :loading="updateApplying"
                    :disabled="!updateStatus.canApply || updateChecking || updatePulling"
                    @click="handleApplySystemUpdate(false)"
                  >
                    应用更新
                  </BaseButton>
                </div>
              </header>

              <dl class="update-facts">
                <div class="update-fact">
                  <dt>分支</dt>
                  <dd class="update-fact__value font-mono">
                    <span>{{ updateStatus.detached ? '游离 HEAD' : (updateStatus.branch || '-') }}</span>
                    <span class="update-fact__muted" aria-label="跟踪">→</span>
                    <span :class="{ 'update-fact__muted': !updateStatus.upstream }">{{ updateStatus.upstream || '未关联远程' }}</span>
                  </dd>
                </div>
                <div class="update-fact">
                  <dt>提交</dt>
                  <dd class="update-fact__value" :title="updateStatus.commitSubject || undefined">
                    <code class="update-fact__sha">{{ updateStatus.shortCommit || '-' }}</code>
                    <span v-if="updateStatus.commitSubject" class="update-fact__subject">{{ updateStatus.commitSubject }}</span>
                  </dd>
                </div>
                <div class="update-fact">
                  <dt>最近检查</dt>
                  <dd class="update-fact__value">
                    {{ formatUpdateTimestamp(updateStatus.lastCheckedAt) }}
                  </dd>
                </div>
              </dl>

              <div v-if="!updateStatus.gitSupported" class="update-notice update-notice--muted">
                {{ updateStatus.unsupportedReason }}
              </div>

              <template v-else>
                <div v-if="updateStatus.dirtyFiles.length" class="update-notice update-notice--warn">
                  检测到未提交的本地修改（{{ updateStatus.dirtyFiles.slice(0, 3).join('，') }}{{ updateStatus.dirtyFiles.length > 3 ? ' 等' : '' }}），已禁用自动拉取以避免覆盖。
                </div>

                <div v-if="updateStatus.aheadCount > 0" class="update-notice update-notice--warn">
                  本地有 {{ updateStatus.aheadCount }} 个未推送的提交，无法直接自动拉取更新。
                </div>

                <div v-if="updateStatus.needsApply && updateStatus.behindCount === 0" class="update-notice update-notice--info">
                  {{ updateStatus.updateHint }}
                </div>

                <div v-if="updateStatus.hostMaintenance" class="update-notice update-notice--muted">
                  {{ updateStatus.hostMaintenance }}
                </div>

                <div v-if="updateStatus.behindCount > 0" class="update-block">
                  <div class="update-block__title">
                    可拉取更新<span class="update-block__count">{{ updateStatus.behindCount }}</span>
                  </div>
                  <ul class="update-commits">
                    <li v-for="item in updateStatus.incomingCommits" :key="item.hash" class="update-commits__row">
                      <code class="update-commits__sha">{{ item.shortHash }}</code>
                      <span class="update-commits__subject" :title="item.subject">{{ item.subject }}</span>
                      <span class="update-commits__author">{{ item.author }}</span>
                    </li>
                  </ul>
                </div>

                <div v-if="!updateStatus.applySupported && updateStatus.applyUnsupportedReason" class="update-notice update-notice--muted">
                  {{ updateStatus.applyUnsupportedReason }}
                </div>
              </template>

              <div
                v-if="updateStatus.job"
                class="update-block update-job"
                :class="`update-job--${updateStatus.job.status}`"
                role="status"
              >
                <div class="update-block__title">
                  <span
                    v-if="updateStatus.job.status === 'running'"
                    class="update-job__icon i-svg-spinners-90-ring-with-bg"
                    aria-hidden="true"
                  />
                  <span
                    v-else-if="updateStatus.job.status === 'succeeded'"
                    class="update-job__icon i-carbon-checkmark-filled"
                    aria-hidden="true"
                  />
                  <span v-else class="update-job__icon i-carbon-warning-filled" aria-hidden="true" />
                  <span class="min-w-0 truncate">
                    {{ updateStatus.job.phase || '更新任务' }}{{ updateStatus.job.detail ? ` · ${updateStatus.job.detail}` : '' }}
                  </span>
                </div>
                <div v-if="updateStatus.job.error" class="update-job__error">
                  {{ updateStatus.job.error }}
                </div>
                <pre v-if="updateStatus.job.recentLines?.length" class="update-job__log">{{ updateStatus.job.recentLines.slice(-6).join('\n') }}</pre>
              </div>

              <div v-if="updateActionError || updateStatus.lastCheckError" role="alert" class="update-error">
                {{ updateActionError || updateStatus.lastCheckError }}
              </div>
            </section>

            <ReleaseRollbackPanel
              class="update-pane update-pane--releases"
              :releases="updateStatus.releases || []"
              :summary="updateStatus.releasesSummary || emptyReleasesSummary"
              :mode="updateStatus.mode"
              :apply-supported="updateStatus.applySupported"
              :apply-unsupported-reason="updateStatus.applyUnsupportedReason"
              :deploy-busy="updateStatus.deployBusy"
              :keep-backups="updateStatus.keepBackups"
              :disabled="updateChecking || updatePulling || updateApplying"
              @status-updated="handleReleaseStatusUpdated"
              @backup-changed="updateStatus.keepBackups = $event"
            />
          </div>
          <div v-else-if="updateActionError" class="flex flex-wrap items-center gap-2">
            <span class="text-xs text-red-600 dark:text-red-400">{{ updateActionError }}</span>
            <BaseButton size="sm" variant="secondary" @click="loadUpdateStatus()">
              重新加载
            </BaseButton>
          </div>
          </SettingsSection>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ConfirmModal
      :show="modalVisible"
      :title="modalConfig.title"
      :message="modalConfig.message"
      :type="modalConfig.type"
      :is-alert="modalConfig.isAlert"
      confirm-text="知道了"
      @confirm="modalVisible = false"
      @cancel="modalVisible = false"
    />
  </div>
</template>

<style scoped src="./settings/settings.css"></style>
