import { createSettingsPart1 } from './settings-part1'
import { createSettingsPart2 } from './settings-part2'

export function useSettingsPage() {
  const part1 = createSettingsPart1()
  const part2 = createSettingsPart2(part1)
  return {
    ...part1,
    ...part2,
  }
}
