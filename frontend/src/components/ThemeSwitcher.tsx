import { Monitor, Moon, Sun } from 'lucide-react';
import { Segmented, type SegmentOption } from '@/components/Segmented';
import { setThemePreference, useThemePreference, type ThemePreference } from '@/lib/theme';

const OPTIONS: SegmentOption<ThemePreference>[] = [
  { value: 'light', label: 'Light', icon: <Sun size={14} />, iconOnly: true },
  { value: 'dark', label: 'Dark', icon: <Moon size={14} />, iconOnly: true },
  { value: 'system', label: 'System', icon: <Monitor size={14} />, iconOnly: true },
];

/** Light / Dark / System segmented control. */
export function ThemeSwitcher() {
  return <Segmented label="Theme" value={useThemePreference()} options={OPTIONS} onChange={setThemePreference} />;
}
