import { describe, it, expect } from 'vitest';
import { loadCampaign, type CampaignBundle } from '../src/engine/dataLoader';
import { createInitialGameState, type PlayerState } from '../src/engine/gameState';
import { gameReducer } from '../src/engine/gameReducer';
import { calcDurableHappiness } from '../src/engine/shoppingEngine';
import { Random } from '../src/utils/rng';

const GOALS = { wealth: 50, happiness: 50, education: 50, career: 50 };

/** Puts a rich player in a shop. Each call buys an item and returns the player before and after. */
function shopper(campaign: CampaignBundle, buildingId: string) {
  const state = createInitialGameState(campaign, [{ name: 'Player 1', isAi: false, goals: GOALS }], 'node_low_cost', {}, 12345);
  let player: PlayerState = {
    ...state.players[0],
    position: campaign.map.nodes.find(n => n.buildingId === buildingId)!.id,
    money: 20000,
    happiness: 20
  };
  return (itemId: string): [PlayerState, PlayerState] => {
    const before = player;
    player = gameReducer(before, { type: 'buy', itemId }, {
      campaign, rules: state.rules, turn: 1, economicIndex: 0, rng: new Random(1), state: { ...state, players: [before] }
    }).updatedPlayer;
    return [before, player];
  };
}

describe('QoL Improved inherits from the CD-ROM edition', () => {
  it('has the same items, shops and jobs', async () => {
    const cdrom = await loadCampaign('1990_classic_cdrom');
    const qol = await loadCampaign('qol_improved');
    expect(qol.jobs).toEqual(cdrom.jobs);
    expect(qol.items).toEqual(cdrom.items);
    expect(qol.buildings).toEqual(cdrom.buildings);

    const experience = qol.jobs.filter(job => job.locationId === 'socket_city').map(job => [job.id, job.requirements.experience]);
    expect(experience).toContainEqual([expect.stringMatching(/sales/), 20]);
  });

  it.each(['1990_classic_cdrom', 'qol_improved'])('sells clothes at QT that last 13, 13 and 11 weeks in %s', async id => {
    const buy = shopper(await loadCampaign(id), 'qt_clothing');
    expect(buy('business_suit')[1].inventory.businessClothesWeeks).toBe(13);
    expect(buy('dress_clothes')[1].inventory.dressClothesWeeks).toBe(13);
    const [before, after] = buy('casual_clothes');
    expect(after.inventory.casualClothesWeeks - before.inventory.casualClothesWeeks).toBe(11);
  });
});

describe('The reward for a first purchase', () => {
  const gain = ([before, after]: [PlayerState, PlayerState]) => after.happiness - before.happiness;

  it('is paid once for each appliance and book in QoL Improved', async () => {
    const qol = await loadCampaign('qol_improved');
    const socketCity = shopper(qol, 'socket_city');
    const amounts = {
      refrigerator: 1, freezer: 2, stove: 1, color_tv: 2, vcr: 2, stereo: 2, microwave: 2, hot_tub: 3, computer: 3
    };
    for (const [id, amount] of Object.entries(amounts)) {
      expect(gain(socketCity(id)), id).toBe(amount);
      expect(gain(socketCity(id)), `second ${id}`).toBe(0);
    }

    const zMart = shopper(qol, 'z_mart');
    for (const id of ['stereo', 'encyclopedia', 'dictionary', 'atlas']) {
      expect(gain(zMart(id)), id).toBe(1);
      expect(gain(zMart(id)), `second ${id}`).toBe(0);
    }
  });

  it('leaves the mental boost of Advanced as it was', async () => {
    const { items, config } = await loadCampaign('advanced');
    const boost = (id: string) => calcDurableHappiness({ ...items.find(i => i.id === id)!, store: 'socket_city' }, config.gameRules);
    expect(['color_tv', 'vcr', 'stereo', 'atlas', 'dictionary', 'encyclopedia'].map(boost)).toEqual([1, 1, 1, 0, 0, 0]);
  });
});
