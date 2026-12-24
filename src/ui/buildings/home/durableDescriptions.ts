import type { TFunction } from 'i18next';
import type { GameRules } from '../../../engine/gameState';
import { scopedTranslate, type Say } from '../../scopedTranslate';

export const DEFAULT_APPLIANCE_SPACE: Record<string, number> = {
  refrigerator: 40,
  freezer: 30,
  stove: 40,
  microwave: 20,
  dishwasher: 40,
  robot_vacuum: 10,
  color_tv: 20,
  bw_tv: 20,
  crt_tv: 25,
  plasma_tv: 10,
  tv: 20,
  stereo: 20,
  '8track': 20,
  vcr: 10,
  computer: 30,
  hot_tub: 50,
  encyclopedia: 20,
  dictionary: 10,
  atlas: 10,
  capote: 10,
  spare_parts: 2,
  knick_knack: 2,
  knick_knacks: 2,
  drip_coffee: 0,
  espresso: 0,
  double_shot: 0,
  coffee: 0
};

function describeBook(id: string, raisesMaxMental: boolean, say: Say): string {
  const synergy = say('bookSynergy', 'Part of the 3-book Reference Library (Dictionary, Encyclopedia, Atlas): owning all 3 grants a bonus study credit (-1 lesson required) for university degrees.');
  const maxMental = say('bookMaxMental', 'Continuously increases Max Mental capacity (+1).');
  const withEffects = (text: string) => `${text} ${synergy}${raisesMaxMental ? ` ${maxMental}` : ''}`;

  switch (id) {
    case 'dictionary':
      return withEffects(say('dictionary', 'Language and vocabulary reference.'));
    case 'encyclopedia':
      return withEffects(say('encyclopedia', 'Comprehensive general knowledge reference set.'));
    case 'atlas':
      return withEffects(say('atlas', 'World maps and geopolitical cartography.'));
    case 'capote':
      return `${say('capote', 'Literary prose anthology.')} ${raisesMaxMental ? maxMental : say('capoteClassic', 'Reference literature for your home collection.')}`;
    default:
      return say('book', 'Reference literature for your home apartment.');
  }
}

export function getGameplayDescription(id: string, t: TFunction, rules?: GameRules, isBook?: boolean): string {
  const say = scopedTranslate(t, 'itemText');
  const hasConditions = Boolean(rules?.usePhysicalMentalConditions);

  if (id === 'wardrobe') {
    return say('wardrobe', 'Your personal apartment wardrobe. Select which outfit to wear for work and activities, or review clothes durability.');
  }
  if (isBook) return describeBook(id, hasConditions, say);

  switch (id) {
    case 'refrigerator':
      return say('refrigerator', 'Prevents fresh grocery spoilage for up to 6 food units at turn end. Without a refrigerator, unpreserved food rots into mess.');
    case 'freezer':
      return rules?.enableCookingSystem
        ? say('freezerCooking', 'Deep freeze food storage. Preserves up to 6 Fresh Food units standalone as a temporary fallback (incurs thawing delays: 3.0h counter thaw if cold, +1.0h on Stove alone, or +0.5h even with Microwave), or expands storage to 12 units with zero thaw delay when paired with a Refrigerator.')
        : say('freezer', 'Expands food preservation capacity from 6 up to 12 units per turn. Requires an active Refrigerator to function; does not prevent spoilage on its own.');
    case 'stove':
      if (rules?.enableCookingSystem) return say('stoveCooking', 'Essential kitchen heat source for cooking Fresh Groceries into Home-Cooked Meals (+1.5 net Physical, +2 Mental, 2.5h prep, +2 Mess; 1.5h & +1 Mess with Microwave).');
      return hasConditions
        ? say('stoveConditions', 'Cook hot meals at home. Restores +1 Physical when relaxing.')
        : say('stove', 'Cook hot meals at home. Awards +1 Happiness every turn.');
    case 'microwave':
      if (rules?.enableCookingSystem) return say('microwaveCooking', 'Reheats Fresh Groceries into quick Microwave Meals (1h, 0 Physical cost, +0.5 Physical, +1 Mental, +1 Mess; 1.5h from standalone Freezer). Also cuts Stove and Canned prep time by ~50%, reduces cooking Mess by 1, and reduces standalone Freezer thaw delays (+0.5h defrost).');
      return hasConditions
        ? say('microwaveConditions', 'Quickly reheat meals. Restores +1 Physical when relaxing and +1 Social when socializing.')
        : say('microwave', 'Quickly reheat meals. Awards +1 Happiness every turn.');
    case 'dishwasher':
      return say('dishwasher', 'Automated kitchen cleanup. Eliminates all kitchen Mess from cooking Stove, Microwave, and Canned meals, and cuts party Mess when hosting guests by a third.');
    case 'robot_vacuum':
      return say('robotVacuum', 'Autonomous Y2K floor cleaner. Automatically cleans up to 4 Mess at turn start for 0h and 0 stamina, provided apartment Mess <= 20 and there is at least 5 Free Space to maneuver.');
    case 'color_tv':
    case 'crt_tv':
      return hasConditions
        ? say('colorTvConditions', 'Cathode-ray color television set. Boosts guest socializing (+2 Social) and enhances apartment lifestyle.')
        : say('colorTv', 'Cathode-ray color television set. Living room entertainment for your apartment.');
    case 'plasma_tv':
      return hasConditions
        ? say('plasmaTvConditions', 'High-end flat-screen plasma television. Major boost to guest socializing (+3 Social) and premium apartment lifestyle.')
        : say('plasmaTv', 'High-end flat-screen plasma television. State-of-the-art living room luxury.');
    case 'bw_tv':
      return hasConditions
        ? say('bwTvConditions', 'Vintage black-and-white television. Boosts guest socializing (+1 Social) and enables VCR socializing synergy.')
        : say('bwTv', 'Vintage black-and-white television. Affordable living room entertainment.');
    case 'vcr':
      return hasConditions
        ? say('vcrConditions', 'Home video cassette recorder. Pairs with an active TV (Color or B&W) to boost weekend socializing (+1 Social) and lifestyle.')
        : say('vcr', 'Home video cassette recorder for movie playback.');
    case 'stereo':
    case '8track':
      return hasConditions
        ? say('stereoConditions', 'Home audio music player. Boosts guest socializing (+1 Social) and elevates apartment lifestyle.')
        : say('stereo', 'Home audio music player. Plays music throughout your apartment.');
    case 'computer':
      return hasConditions
        ? say('computerConditions', 'Personal microcomputer workstation. Awards a bonus credit when studying for university degrees (-1 lesson required), expands Max Mental (+3), and offers a chance each turn for freelance income ($10–$150).')
        : say('computer', 'Personal microcomputer workstation. Awards a bonus credit when studying for university degrees (-1 lesson required), plus a chance each turn for freelance income ($10–$150).');
    case 'hot_tub':
      return hasConditions
        ? say('hotTubConditions', 'Pinnacle home luxury. Prevents relaxation decay from dropping to dangerously low levels, restores condition each turn, and adds major lifestyle prestige.')
        : say('hotTub', 'Pinnacle home luxury. Prevents natural relaxation decay from dropping below critical medical illness threshold.');
    case 'spare_parts': {
      const parts = say('spareParts', 'Assorted machine parts from pawn shop rummage bins. Kept in your apartment to boost DIY appliance repair success rates by +20% to +30%.');
      return rules?.spaceCapping ? `${parts} ${say('sparePartsSpace', 'Occupies 2 space per box.')}` : parts;
    }
    case 'knick_knack':
    case 'knick_knacks':
      return hasConditions
        ? say('curiosConditions', 'Collectibles salvaged from pawn shop rummage bins. Furnishes aesthetic charm (+2.8 × √Count, max +15) and triggers weekend appraisal events.')
        : say('curios', 'Collectibles salvaged from pawn shop rummage bins. Unique knick-knacks for your home shelves.');
    case 'drip_coffee':
    case 'coffee':
      return say('coffee', 'Weekly coffee ration. Grants +1 Physical & +2 Mental on your 1st cup, adds +5 Mistake Buffer per cup (up to +10), and 2+ cups unlocks a Special Weekend Sprint.');
    default:
      return say('default', 'A quality piece of home furnishings that elevates your standard of living and makes your apartment feel like home.');
  }
}
