export interface RanchMenuItem {
  path: string
  name: string
  label: string
  navLabel?: string
  icon: string
  mobileLabel?: string
}

export const ranchMenu: RanchMenuItem[] = [
  { path: '/ranch', name: 'ranch-dashboard', label: '概览', navLabel: '牧场概览', icon: 'i-carbon-dashboard', mobileLabel: '概览' },
  { path: '/ranch/personal', name: 'ranch-personal', label: '个人', icon: 'i-carbon-sprout', mobileLabel: '个人' },
  { path: '/ranch/illustrated', name: 'ranch-illustrated', label: '图鉴', icon: 'i-carbon-book' },
  { path: '/ranch/activity', name: 'ranch-activity-center', label: '活动', icon: 'i-carbon-gift', mobileLabel: '活动' },
  { path: '/ranch/friends', name: 'ranch-friends', label: '好友', icon: 'i-carbon-user-multiple' },
  { path: '/ranch/strategy', name: 'ranch-strategy', label: '策略', icon: 'i-carbon-settings-adjust' },
  { path: '/ranch/game-mall', name: 'ranch-game-mall', label: '游戏商城', navLabel: '游戏商城', icon: 'i-carbon-shopping-cart', mobileLabel: '商城' },
  { path: '/ranch/settings', name: 'ranch-Settings', label: '设置', icon: 'i-carbon-settings', mobileLabel: '设置' },
]

const normalize = (value: string) => value.replace(/\/+$/, '') || '/'

export function isRanchMenuActive(item: Pick<RanchMenuItem, 'path'>, path: string) {
  const target = normalize(path)
  const base = normalize(item.path)
  if (base === '/ranch')
    return target === '/ranch'
  return target === base || target.startsWith(`${base}/`)
}

export function matchRanchMenu(path: string) {
  return ranchMenu.find(item => isRanchMenuActive(item, path))
}
