import { useTranslation } from 'react-i18next';
import type { GameRules } from '../../engine/gameState';
import type { DisplaySettings } from '../../engine/displaySettings';
import type { ControllerAction } from '../../engine/gameController';
import type { DisplayChoice, SettingItem, SettingText } from './settingItems';

interface SettingRowProps {
  item: SettingItem;
  rules: GameRules;
  displaySettings: DisplaySettings;
  onAction: (action: ControllerAction) => void;
  onChangeDisplay: (change: Partial<DisplaySettings>) => void;
  /** Why this campaign does not offer the setting. The row then only explains itself. */
  unavailable?: SettingText;
}

/**
 * Mobile-friendly switch: a real checkbox for assistive technology under a
 * sliding track and thumb. The whole row is the click target.
 */
function SettingSwitch({ checked, ariaLabel }: { checked: boolean; ariaLabel: string }) {
  return (
    <div className={`settings-switch ${checked ? 'settings-switch--active' : ''}`} aria-hidden="true">
      <input type="checkbox" checked={checked} readOnly tabIndex={-1} aria-label={ariaLabel} className="settings-switch__input" />
      <div className="settings-switch__track">
        <div className="settings-switch__thumb" />
      </div>
    </div>
  );
}

function describeChoice({ key, options }: DisplayChoice, settings: DisplaySettings) {
  const index = options.findIndex(option => option.value === settings[key]);
  if (index === -1) throw new Error(`Unknown ${key}: ${settings[key]}`);
  return { current: options[index], change: { [key]: options[(index + 1) % options.length].value } };
}

export function SettingRow({ item, rules, displaySettings, onAction, onChangeDisplay, unavailable }: SettingRowProps) {
  const { t } = useTranslation();
  const text = ([key, defaultValue]: SettingText) => t(`settings.${key}`, { defaultValue });

  let description: SettingText;
  let control;
  let handleClick: () => void;
  if (item.kind === 'choice') {
    const { current, change } = describeChoice(item, displaySettings);
    description = current.description;
    control = <span className={`settings-badge ${current.badgeClass ?? ''}`}>{current.value.toUpperCase()}</span>;
    handleClick = () => onChangeDisplay(change);
  } else {
    const isOn = Boolean(item.kind === 'rule' ? rules[item.key] : displaySettings[item.key]);
    description = isOn ? item.on : item.off;
    control = <SettingSwitch checked={isOn} ariaLabel={text(item.title)} />;
    handleClick = () => {
      if (item.kind === 'rule') onAction({ type: 'debug_set_rule', rule: item.key, value: !isOn });
      else onChangeDisplay({ [item.key]: !isOn });
    };
  }
  if (unavailable) {
    description = unavailable;
    control = <span className="settings-badge settings-badge--disabled">N/A</span>;
  }

  return (
    <div
      className={`interaction-item settings-item ${unavailable ? '' : 'interaction-item--clickable'}`}
      onClick={unavailable ? undefined : handleClick}
      data-testid={item.testId}
      style={unavailable && { opacity: 0.6 }}
    >
      <div className="settings-item-row">
        <div className="settings-item-info">
          <div className="settings-item-title">{text(item.title)}</div>
          <div className="settings-item-desc">{text(description)}</div>
        </div>
        <div className="settings-item-control">{control}</div>
      </div>
    </div>
  );
}
