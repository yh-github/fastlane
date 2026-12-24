import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CampaignBundle } from '../../engine/dataLoader';
import type { GameRules, PlayerState } from '../../engine/gameState';
import { translateEngineText } from '../../locales/engineText';
import { useEscapeLayers } from '../hooks/useEscapeLayers';
import { BasicHomePanel } from './home/BasicHomePanel';
import { HomeApartmentView } from './home/HomeApartmentView';
import type { ActionFeedback } from './home/homePanel';
import { describeHome } from './home/homeStatus';
import { PantryDetailsModal } from './home/PantryDetailsModal';
import { UnfedRelaxDialog } from './home/UnfedRelaxDialog';
import type { HomeActions } from './home/wings/HomeWing';
import type { InteractionProps } from './types';

const FALLBACK_HOUSING_NAMES: Record<string, string> = {
  penthouse: 'Penthouse Suite',
  security: 'Security Apartments',
};

interface HomeRelaxProps extends InteractionProps {
  campaign?: CampaignBundle;
  rules?: GameRules;
  economicIndex?: number;
  onOpenInventory?: (section?: string) => void;
}

function hasIngredients({ inventory }: PlayerState): boolean {
  return (inventory?.freshFoodUnits || 0) > 0
    || (inventory?.fastFoodItems?.length || 0) > 0
    || (inventory?.cannedFoodUnits || 0) > 0;
}

/** The player's home. Runs the home actions, and picks the screen that fits the campaign. */
export function HomeRelax({ player, onAction, onOpenInventory, campaign, rules, economicIndex = 0 }: HomeRelaxProps) {
  const { t } = useTranslation();
  const [showUnfedWarning, setShowUnfedWarning] = useState(false);
  const [warnedThisVisit, setWarnedThisVisit] = useState(false);
  const [isPantryOpen, setIsPantryOpen] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<ActionFeedback | null>(null);

  useEscapeLayers([
    { isOpen: showUnfedWarning, close: () => setShowUnfedWarning(false) },
    { isOpen: isPantryOpen, close: () => setIsPantryOpen(false) },
  ]);

  const home = describeHome({ player, campaign, rules, economicIndex });

  const runAction = async (action: any) => {
    setActionFeedback(null);
    const result = await onAction(action);
    const log = Array.isArray(result) ? result[0] : result;
    if (log?.key?.includes?.('error')) {
      setActionFeedback({ message: String(t(log.key, log.params || { defaultValue: log.key })), isError: true });
    }
    return result;
  };

  const actions: HomeActions = {
    onRelax: () => {
      const isRisky = rules?.usePhysicalMentalConditions && !home.relax.isFed && player.hoursRemaining > 0;
      if (isRisky && !warnedThisVisit) setShowUnfedWarning(true);
      else runAction({ type: 'relax' });
    },
    onHost: () => runAction({ type: 'socialize_guests' }),
    onClean: () => runAction({ type: 'clean' }),
    onHireService: () => runAction({ type: 'call_cleaning_service' }),
    onOpenPantry: () => setIsPantryOpen(true),
    onAction: runAction,
  };

  const housing = campaign?.housing?.find(h => h.id === player.currentHousingId);
  const housingName = housing
    ? t(`housing.${housing.id}`, { defaultValue: housing.name })
    : translateEngineText(t, FALLBACK_HOUSING_NAMES[player.currentHousingId] ?? 'Low-Cost Housing');

  const HomePanel = (rules?.advancedHomeGUI ?? rules?.usePhysicalMentalConditions) ? HomeApartmentView : BasicHomePanel;

  return (
    <>
      <HomePanel
        player={player}
        campaign={campaign}
        rules={rules}
        economicIndex={economicIndex}
        housingName={housingName}
        home={home}
        actions={actions}
        actionFeedback={actionFeedback}
        onOpenInventory={onOpenInventory}
      />
      {showUnfedWarning && (
        <UnfedRelaxDialog
          canCookFirst={!!rules?.enableCookingSystem && hasIngredients(player)}
          onCookFirst={() => {
            setShowUnfedWarning(false);
            setIsPantryOpen(true);
          }}
          onCancel={() => setShowUnfedWarning(false)}
          onConfirm={() => {
            setWarnedThisVisit(true);
            setShowUnfedWarning(false);
            runAction({ type: 'relax' });
          }}
        />
      )}
      {isPantryOpen && (
        <PantryDetailsModal
          player={player}
          campaign={campaign}
          rules={rules}
          onAction={runAction}
          onClose={() => setIsPantryOpen(false)}
        />
      )}
    </>
  );
}
