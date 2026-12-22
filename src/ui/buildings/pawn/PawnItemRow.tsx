import type { ReactNode } from 'react';
import type { ViewRules } from '../../../hooks/useDisplaySettings';

interface PawnItemRowProps {
  itemId: string;
  imageAlt: string;
  name: string;
  /** Shown after the name when the item is broken. */
  brokenLabel?: string;
  space: number;
  hasSpace?: boolean;
  price: ReactNode;
  priceColor?: string;
  enabled?: boolean;
  onClick: () => void;
  actionTarget: string;
  title?: string;
  rules?: ViewRules;
  compact: boolean;
  /** Smaller tags and rows, for the two lists of the Pawn & Redeem tab. */
  dense?: boolean;
}

/** One clickable line in any of the pawn shop's lists. */
export function PawnItemRow({
  itemId, imageAlt, name, brokenLabel, space, hasSpace = true, price, priceColor, enabled = true,
  onClick, actionTarget, title, rules, compact, dense = false
}: PawnItemRowProps) {
  const imageSize = compact ? '22px' : '28px';
  const textSize = compact ? '12px' : '13px';
  const tagStyle = { marginLeft: '6px', fontSize: dense && compact ? '10px' : '11px' };

  return (
    <div
      className={`interaction-item store-item ${enabled ? 'interaction-item--clickable' : 'interaction-item--disabled'}`}
      onClick={enabled ? onClick : undefined}
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        margin: 0,
        padding: compact ? '5px 8px' : '8px 12px',
        opacity: enabled ? 1 : 0.5,
        cursor: enabled ? 'pointer' : 'not-allowed',
        borderRadius: '6px',
        minHeight: compact && !dense ? '36px' : undefined
      }}
      data-action-target={actionTarget}
      title={title}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
        {rules?.showItemImages && (
          <img
            src={`/assets/raw_images/${itemId}.png`}
            alt={imageAlt}
            style={{ width: imageSize, height: imageSize, objectFit: 'contain', backgroundColor: '#000', borderRadius: '4px', flexShrink: 0 }}
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        )}
        <span style={{ fontSize: textSize, lineHeight: 1.25, overflowWrap: 'break-word' }}>
          {name}
          {brokenLabel && (
            <span style={{ ...tagStyle, color: '#ef4444', fontWeight: 'bold' }}>({brokenLabel})</span>
          )}
          {rules?.spaceCapping && space > 0 && (
            <span style={{ ...tagStyle, color: hasSpace ? '#00e5ff' : '#e74c3c' }}>📦{space}</span>
          )}
        </span>
      </div>
      <span style={{ fontWeight: 'bold', fontSize: textSize, marginLeft: '8px', flexShrink: 0, color: priceColor }}>{price}</span>
    </div>
  );
}
