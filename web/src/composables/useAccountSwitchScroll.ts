import { getCurrentInstance, onUnmounted } from 'vue'

export interface SavedScrollPosition {
  windowX: number
  windowY: number
  containers: Array<{ el: HTMLElement, top: number, left: number }>
}

let pendingPosition: SavedScrollPosition | null = null
let lastRestoredPosition: SavedScrollPosition | null = null
let restoreTimers: ReturnType<typeof setTimeout>[] = []
let restoreToken = 0
let lastSwitchAt = 0

function clearRestoreTimers() {
  for (const timer of restoreTimers)
    clearTimeout(timer)
  restoreTimers = []
}

function collectContainers(): Array<{ el: HTMLElement, top: number, left: number }> {
  const containers: Array<{ el: HTMLElement, top: number, left: number }> = []
  const all = document.querySelectorAll<HTMLElement>('main, [data-scroll-root], .overflow-y-auto, .overflow-auto')
  for (const el of Array.from(all)) {
    if (el.scrollTop !== 0 || el.scrollLeft !== 0)
      containers.push({ el, top: el.scrollTop, left: el.scrollLeft })
  }
  return containers
}

function applyPosition(position: SavedScrollPosition) {
  if (Math.abs(window.scrollX - position.windowX) > 1 || Math.abs(window.scrollY - position.windowY) > 1)
    window.scrollTo(position.windowX, position.windowY)
  for (const item of position.containers) {
    if (!item.el.isConnected)
      continue
    if (Math.abs(item.el.scrollTop - item.top) > 1 || Math.abs(item.el.scrollLeft - item.left) > 1) {
      item.el.scrollTop = item.top
      item.el.scrollLeft = item.left
    }
  }
}

/** 切号前调用：记录当前页面和所有内部滚动容器的位置，并在后续一段时间持续还原。 */
export function beginAccountSwitch(options: { durationMs?: number } = {}) {
  const position: SavedScrollPosition = {
    windowX: window.scrollX,
    windowY: window.scrollY,
    containers: collectContainers(),
  }
  pendingPosition = position
  lastRestoredPosition = position
  lastSwitchAt = Date.now()
  const token = ++restoreToken
  clearRestoreTimers()

  // 数据按接口分批回来时 DOM 高度会多次变化，分多个时间点反复把位置拉回来
  const delays = [0, 50, 150, 300, 600, 1000, 1600, 2400, 3200]
  const duration = options.durationMs ?? 3500
  for (const delay of delays) {
    if (delay > duration)
      break
    const timer = setTimeout(() => {
      if (token !== restoreToken)
        return
      applyPosition(position)
    }, delay)
    restoreTimers.push(timer)
  }
  const clearTimer = setTimeout(() => {
    if (token === restoreToken)
      pendingPosition = null
  }, duration)
  restoreTimers.push(clearTimer)
}

/** 布局挂载后调用一次：绑定用户主动滚动则停止自动还原，避免和用户抢滚动条。 */
export function setupAccountSwitchScrollGuard() {
  const stopAutoRestore = () => {
    if (pendingPosition && Date.now() - lastSwitchAt > 120)
      clearRestoreTimers()
  }
  window.addEventListener('wheel', stopAutoRestore, { passive: true })
  window.addEventListener('touchstart', stopAutoRestore, { passive: true })
  window.addEventListener('keydown', stopAutoRestore)

  return () => {
    window.removeEventListener('wheel', stopAutoRestore)
    window.removeEventListener('touchstart', stopAutoRestore)
    window.removeEventListener('keydown', stopAutoRestore)
  }
}

/** 组件卸载时清理（仅用于单独使用 hook 的场景）。 */
export function useAccountSwitchScrollGuard() {
  if (!getCurrentInstance())
    return
  const cleanup = setupAccountSwitchScrollGuard()
  onUnmounted(cleanup)
}

export function getPendingAccountSwitchScroll() {
  return pendingPosition || (Date.now() - lastSwitchAt < 3000 ? lastRestoredPosition : null)
}
