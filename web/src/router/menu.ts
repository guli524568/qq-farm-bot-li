export interface MenuItem {
  path: string
  name: string
  label: string
  icon: string
  component: () => Promise<any>
  group?: 'estate' | 'explore' | 'manage'
  navLabel?: string
  mobileLabel?: string
  showInNav?: boolean
  adminOnly?: boolean
  defaultTab?: string
  meta?: {
    fullBleed?: boolean
    gameSpace?: string
    ranchSection?: string
    adminOnly?: boolean
  }
}

export const menuRoutes: MenuItem[] = [
  { path: '', name: 'dashboard', group: 'estate', navLabel: '农场概览', mobileLabel: '总览', label: '概览', icon: 'i-carbon-chart-pie', component: () => import('@/views/Dashboard.vue') },
  { path: 'personal', name: 'personal', group: 'estate', navLabel: '我的农场', mobileLabel: '农场', label: '个人', icon: 'i-carbon-user', component: () => import('@/views/Personal.vue') },
  { path: 'friends', name: 'friends', group: 'estate', navLabel: '好友农场', mobileLabel: '好友', label: '好友', icon: 'i-carbon-user-multiple', component: () => import('@/views/Friends.vue') },
  { path: 'activity', name: 'activity-center', group: 'explore', navLabel: '活动中心', mobileLabel: '发现', label: '活动', icon: 'i-carbon-gift', component: () => import('@/views/ActivityCenter.vue') },
  { path: 'illustrated', name: 'illustrated', group: 'explore', navLabel: '收藏图鉴', label: '图鉴', icon: 'i-carbon-book', component: () => import('@/views/Illustrated.vue') },
  { path: 'analytics', name: 'analytics', group: 'explore', navLabel: '数据分析', label: '分析', icon: 'i-carbon-analytics', component: () => import('@/views/Analytics.vue') },
  { path: 'solar-calendar', name: 'solar-calendar', group: 'explore', navLabel: '节气日历', label: '节气', icon: 'i-carbon-calendar', component: () => import('@/views/SolarCalendar.vue') },
  { path: 'game-mall', name: 'game-mall', group: 'explore', navLabel: '农场商城', label: '商城', icon: 'i-carbon-shopping-cart', component: () => import('@/views/GameMall.vue') },
  { path: 'users', name: 'users', group: 'manage', navLabel: '用户管理', label: '用户管理', icon: 'i-carbon-user-admin', adminOnly: true, meta: { adminOnly: true }, component: () => import('@/views/Users.vue') },
  { path: 'settings', name: 'Settings', group: 'manage', navLabel: '设置', mobileLabel: '我的', label: '设置', icon: 'i-carbon-settings', component: () => import('@/views/Settings.vue') },
]

export const ranchMenuRoutes: MenuItem[] = [
  { path: 'ranch', name: 'ranch-dashboard', label: '概览', icon: 'i-carbon-dashboard', component: () => import('@/views/RanchOverview.vue'), meta: { gameSpace: 'ranch' } },
  { path: 'ranch/personal', name: 'ranch-personal', label: '个人', icon: 'i-carbon-sprout', component: () => import('@/views/Ranch.vue'), meta: { gameSpace: 'ranch', ranchSection: 'personal' } },
  { path: 'ranch/illustrated', name: 'ranch-illustrated', label: '图鉴', icon: 'i-carbon-book', component: () => import('@/views/Ranch.vue'), meta: { gameSpace: 'ranch', ranchSection: 'illustrated' } },
  { path: 'ranch/activity', name: 'ranch-activity-center', label: '活动', icon: 'i-carbon-gift', component: () => import('@/views/Ranch.vue'), meta: { gameSpace: 'ranch', ranchSection: 'activity' } },
  { path: 'ranch/friends', name: 'ranch-friends', label: '好友', icon: 'i-carbon-user-multiple', component: () => import('@/views/Ranch.vue'), meta: { gameSpace: 'ranch', ranchSection: 'friends' } },
  { path: 'ranch/strategy', name: 'ranch-strategy', label: '策略', icon: 'i-carbon-settings-adjust', component: () => import('@/views/RanchStrategy.vue'), meta: { gameSpace: 'ranch' } },
  { path: 'ranch/game-mall', name: 'ranch-game-mall', label: '游戏商城', icon: 'i-carbon-shopping-cart', component: () => import('@/views/Ranch.vue'), meta: { gameSpace: 'ranch', ranchSection: 'mall' } },
  { path: 'ranch/settings', name: 'ranch-Settings', label: '设置', icon: 'i-carbon-settings', component: () => import('@/views/Settings.vue'), meta: { gameSpace: 'ranch' } },
]

export const allMenuRoutes: MenuItem[] = [...menuRoutes, ...ranchMenuRoutes]

export function getSpaceMenu(inRanch: boolean): MenuItem[] {
  return inRanch ? ranchMenuRoutes : menuRoutes.filter(item => item.showInNav !== false)
}

export const menuGroups = [
  { key: 'estate', label: '我的庄园' },
  { key: 'explore', label: '探索与成长' },
  { key: 'manage', label: '管理' },
] as const

export function visibleMenuRoutes(isAdmin = true) {
  return menuRoutes.filter(item => item.showInNav !== false && (!item.adminOnly || isAdmin))
}

export function menuPath(item: Pick<MenuItem, 'path'>) {
  return item.path ? `/${item.path}` : '/'
}

export function menuLink(item: Pick<MenuItem, 'path' | 'defaultTab'>) {
  return item.defaultTab
    ? { path: menuPath(item), query: { tab: item.defaultTab } }
    : menuPath(item)
}

function normalizePath(value: string) {
  const trimmed = value.replace(/\/+$/, '')
  return trimmed || '/'
}

export function matchMenu(path: string) {
  const target = normalizePath(path)
  return menuRoutes.find(item => normalizePath(menuPath(item)) === target)
    || ranchMenuRoutes.find(item => normalizePath(menuPath(item)) === target)
}

export function isMenuActive(item: Pick<MenuItem, 'path'>, path: string) {
  return normalizePath(menuPath(item)) === normalizePath(path)
}
