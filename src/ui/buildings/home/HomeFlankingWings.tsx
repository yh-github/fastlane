import { useState } from 'react';
import { HomeCardHelpModal, type HomeActionType } from './HomeCardHelpModal';
import { CleanCard, CleaningServiceCard } from './wings/CleaningCards';
import { HomeWing, type WingCardProps, type WingId } from './wings/HomeWing';
import { HostCard, RelaxCard } from './wings/LeisureCards';
import { PantryStatusCard } from './wings/PantryStatusCard';

export interface HomeFlankingWingsProps extends Omit<WingCardProps, 'onHelp'> {
  activeWing: WingId;
  onCloseWing?: () => void;
}

/** The home actions, folded out beside the apartment: leisure on the left, chores on the right. */
export function HomeFlankingWings({ activeWing, onCloseWing, ...shared }: HomeFlankingWingsProps) {
  const [activeHelp, setActiveHelp] = useState<HomeActionType | null>(null);
  const { rules, home } = shared;
  const card: WingCardProps = { ...shared, onHelp: setActiveHelp };

  return (
    <>
      {activeHelp && (
        <HomeCardHelpModal action={activeHelp} onClose={() => setActiveHelp(null)} rules={rules} home={home} />
      )}
      {activeWing === 'leisure' ? (
        <HomeWing wing="leisure" onClose={onCloseWing}>
          <RelaxCard {...card} />
          {rules?.usePhysicalMentalConditions && <HostCard {...card} />}
        </HomeWing>
      ) : (
        <HomeWing wing="chores" onClose={onCloseWing}>
          {rules?.trackMess && <CleanCard {...card} />}
          {rules?.trackMess && <CleaningServiceCard {...card} />}
          <PantryStatusCard {...card} />
        </HomeWing>
      )}
    </>
  );
}
