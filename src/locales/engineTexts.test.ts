import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '../i18n';
import { CURIO_CATALOG, RARE_TRINKET_CATALOG, TINKER_GIZMO_CATALOG } from '../engine/curioCatalog';
import { loadCampaign, type CampaignBundle } from '../engine/dataLoader';
import {
  ARCADE_ENCOUNTER_CARDS, ARCADE_GLITCH_CARD, PARK_HAZARD_CARDS, PARK_OUTFIT_MUGGING_CARDS, PARK_RELAX_CARDS, PARK_WORKOUT_CARDS,
} from '../engine/actions/park/parkCards';
import { generateInitiativeCards } from '../engine/job/jobInitiativeDeck';
import { calcWorkShiftSummary } from '../engine/job/jobShiftSummary';
import { createTestPlayer } from '../engine/testFactories';
import { EVENT_SOUVENIRS, FREE_WEEKEND_CARDS, SPRINT_WEEKEND_CARDS } from '../engine/weekendCards';
import { translateBadge } from '../ui/buildings/work/workShift';
import { translateWeekendText } from '../ui/weekendText';
import { getItemDisplayName } from '../utils/itemUtils';
import { Random } from '../utils/rng';
import { translateEngineText, type TranslateText } from './engineText';

const CAMPAIGNS = ['1990_classic_floppy', '1990_classic_cdrom', 'qol_improved', 'advanced', 'advanced_2000', 'scrubs'];
const campaigns: CampaignBundle[] = [];
const t = i18n.t as TranslateText;

beforeAll(async () => {
  await i18n.loadLanguages('he');
  await i18n.changeLanguage('he');
  for (const id of CAMPAIGNS) campaigns.push(await loadCampaign(id));
});

/** The English texts that show up without a Hebrew version. */
function listUntranslated(texts: Iterable<string | undefined>, translate = (text: string) => translateEngineText(t, text)): string[] {
  return [...new Set(texts)].filter((text): text is string => {
    if (!text || !/[a-z]/i.test(text)) return false;
    const hebrew = translate(text);
    return !/[\u0590-\u05FF]/.test(hebrew) || hebrew.includes('{{');
  });
}

const listCardTexts = (cards: Array<{ title: string; description?: string; badge?: string }>) =>
  cards.flatMap(card => [card.title, card.description, card.badge]);

/** Every written text inside the shift summary that is meant for the player. */
function listLabels(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(listLabels);
  if (!node || typeof node !== 'object') return [];
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'string' && ['label', 'explanation', 'tooltip'].includes(key) ? [value] : listLabels(value));
}

/** Shift badges mix numbers, icons and a few known words. */
const isKnownBadge = (text: string) => !/[a-z]/i.test(translateBadge(text, i18n.t));

describe('Hebrew versions of the texts the engine writes', () => {
  it('covers the park and arcade cards', () => {
    expect(listUntranslated(listCardTexts([
      ...ARCADE_ENCOUNTER_CARDS, ARCADE_GLITCH_CARD, ...PARK_RELAX_CARDS, ...PARK_WORKOUT_CARDS, ...PARK_HAZARD_CARDS,
      ...Object.values(PARK_OUTFIT_MUGGING_CARDS),
    ]))).toEqual([]);
  });

  it('covers the curios, trinkets and souvenirs', () => {
    const things = [...CURIO_CATALOG, ...TINKER_GIZMO_CATALOG, ...RARE_TRINKET_CATALOG, ...Object.values(EVENT_SOUVENIRS).flat()];
    expect(listUntranslated(things.flatMap(thing => [thing.name, thing.description]))).toEqual([]);
  });

  it('covers the initiative cards of every job', () => {
    const texts = campaigns.flatMap(campaign => campaign.jobs.flatMap(job =>
      Array.from({ length: 8 }, (_, seed) => listCardTexts(generateInitiativeCards(
        createTestPlayer({ currentJobId: job.id }), job, campaign, new Random(seed + 1), undefined, seed + 1
      ).map(({ title, description }) => ({ title, description })))).flat()));
    expect(texts.length).toBeGreaterThan(0);
    expect(listUntranslated(texts)).toEqual([]);
  });

  it('covers the costs and risks of a shift', () => {
    const conditions = [{ physicalCondition: 50, mentalCondition: 50, socialCondition: 50 }, { physicalCondition: 3, mentalCondition: 3, socialCondition: 3 }];
    const texts = campaigns.filter(campaign => campaign.config.gameRules.usePhysicalMentalConditions).flatMap(campaign =>
      campaign.jobs.flatMap(job => conditions.flatMap(condition => [0, 4, 9].flatMap(workActionsThisTurn => [false, true].flatMap(isBusy =>
        listLabels(calcWorkShiftSummary(
          createTestPlayer({ ...condition, workActionsThisTurn, currentJobId: job.id, currentWage: job.baseWage }),
          job, 6, campaign.config.gameRules, campaign.config.statRules, campaign.education, campaign, isBusy
        )))))));
    expect(texts.length).toBeGreaterThan(0);
    expect(listUntranslated(texts).filter(text => !isKnownBadge(text))).toEqual([]);
  });

  it('covers the weekends of every campaign', () => {
    const missing = campaigns.flatMap(({ weekends }) => {
      const cards = [
        ...Object.values(SPRINT_WEEKEND_CARDS), ...Object.values(FREE_WEEKEND_CARDS),
        ...(weekends.randomWeekends ?? []).map((fluff, index) => ({ eventKey: `events.weekend.random_${index}`, fluff })),
        ...Object.entries(weekends.durableWeekends ?? {}).map(([id, { text }]) => ({ eventKey: `events.weekend.durable_${id}`, fluff: text })),
        ...Object.entries(weekends.ticketWeekends ?? {}).map(([id, { text }]) => ({ eventKey: `events.weekend.ticket_${id}`, fluff: text })),
      ];
      return cards.flatMap(card => listUntranslated([card.fluff], () => translateWeekendText(t, card)));
    });
    expect([...new Set(missing)]).toEqual([]);
  });

  it('covers the names of jobs and items in messages', () => {
    const names = campaigns.flatMap(({ jobs, items, education, buildings }) =>
      [...jobs.map(job => job.title), ...[...items, ...education, ...buildings].map(({ name }) => name)]);
    expect([...new Set(names)].filter(name => i18n.t('{{thing}}', { thing: name }) === name)).toEqual([]);
    const shopNames = campaigns.flatMap(({ items }) => items.map(item => getItemDisplayName(item.id, item, i18n.t)));
    expect([...new Set(shopNames)].filter(name => !/[\u0590-\u05FF]/.test(name))).toEqual([]);
    expect(i18n.t('{{thing}}', { thing: 'Vintage Tin Robot' })).toMatch(/[\u0590-\u05FF]/);
    expect(i18n.t('{{thing}}', { thing: 'Refrigerator' })).toBe(i18n.t('item.refrigerator'));
    expect(i18n.t('{{name}}', { name: 'Art' })).toBe('Art');
    for (const list of ['Deep Freezer, CRT Television', 'Mental & Social', ' (+2 Max Physical, -1 Mental)', 'Rushed Initiative']) {
      expect(i18n.t('{{list}}', { list })).not.toMatch(/[a-z]/i);
    }
  });
});
