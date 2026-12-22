import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface SettingsCategoryProps {
  id: string;
  title: ReactNode;
  collapsed: boolean;
  onToggle: (id: string) => void;
  children: ReactNode;
}

/** A foldable group of settings. */
export function SettingsCategory({ id, title, collapsed, onToggle, children }: SettingsCategoryProps) {
  const { t } = useTranslation();
  return (
    <>
      <div className="settings-category-header" onClick={() => onToggle(id)} data-testid={`category-header-${id}`}>
        <span>{title}</span>
        <span style={{ fontSize: '0.75rem', opacity: 0.85 }}>
          {collapsed ? '▶ ' + t('settings.show', { defaultValue: 'Expand' }) : '▼ ' + t('settings.hide', { defaultValue: 'Fold' })}
        </span>
      </div>
      {!collapsed && <div className="settings-items-grid">{children}</div>}
    </>
  );
}
