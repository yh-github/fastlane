import type { CampaignBundle } from '../../engine/dataLoader';
import type { DisplaySettings } from '../../engine/displaySettings';
import { animatePlayerPath, showMapClick } from '../../graphics/mapRenderer';
import { AUTHENTIC_BUILDINGS } from '../../graphics/authenticData';

/** Scale from authentic 320×200 art to board coordinates. */
const AUTHENTIC_SCALE = 3.75;

type BoardSettings = Pick<DisplaySettings, 'authenticCurvedPaths' | 'guiStyle'>;
type PathPoint = { nodeId: string; x: number; y: number };

function usesCurvedBoard(campaign: CampaignBundle, display: BoardSettings): boolean {
  return display.authenticCurvedPaths !== false && Boolean(campaign.map.authenticNodes);
}

function getAuthenticBuilding(display: BoardSettings, nodeId: string) {
  return display.guiStyle === 'authentic'
    ? Object.values(AUTHENTIC_BUILDINGS).find(b => b.nodeId === nodeId)
    : undefined;
}

function getNodePoint(campaign: CampaignBundle, display: BoardSettings, nodeId: string) {
  const curved = usesCurvedBoard(campaign, display) ? campaign.map.authenticNodes?.[nodeId] : undefined;
  return curved ?? campaign.map.nodes.find(n => n.id === nodeId);
}

/** Points to draw while walking between two neighbouring nodes. */
function getHopPoints(
  campaign: CampaignBundle,
  display: BoardSettings,
  from: string,
  to: string,
  isFinalHop: boolean
): PathPoint[] {
  const points: PathPoint[] = [];
  const edge = campaign.map.edges?.find(e => (e.from === from && e.to === to) || (e.to === from && e.from === to));
  if (usesCurvedBoard(campaign, display) && edge?.path) {
    const waypoints = edge.from === from ? edge.path : [...edge.path].reverse();
    points.push(...waypoints.map(w => ({ nodeId: to, x: w.x, y: w.y })));
  }

  const building = isFinalHop ? getAuthenticBuilding(display, to) : undefined;
  const end = building
    ? { x: building.waypointX * AUTHENTIC_SCALE, y: building.waypointY * AUTHENTIC_SCALE }
    : getNodePoint(campaign, display, to);
  if (end) points.push({ nodeId: to, x: end.x, y: end.y });
  return points;
}

/** Animate one hop of a walk the player is making. */
export async function animateHop(
  campaign: CampaignBundle,
  display: BoardSettings,
  playerIndex: number,
  from: string,
  to: string,
  isFinalHop: boolean
): Promise<void> {
  const points = getHopPoints(campaign, display, from, to, isFinalHop);
  const stepMs = points.length > 1 ? Math.max(12, Math.round(300 / points.length)) : 300;
  await animatePlayerPath(points, playerIndex, stepMs, undefined, { easeOut: isFinalHop });
}

/** Animate the run home at the end of a turn. */
export async function animateRunHome(
  campaign: CampaignBundle,
  display: BoardSettings,
  playerIndex: number,
  route: string[]
): Promise<void> {
  const hops = route.length - 1;
  const points = route.slice(1).flatMap((to, i) => getHopPoints(campaign, display, route[i], to, i === hops - 1));
  const stepMs = Math.max(10, Math.round(150 / Math.max(1, points.length / hops)));
  await animatePlayerPath(points, playerIndex, stepMs, undefined, { easeOut: true });
}

/** Mark the clicked destination on the board. */
export function showDestinationMarker(campaign: CampaignBundle, display: BoardSettings, nodeId: string): void {
  const building = getAuthenticBuilding(display, nodeId);
  const point = building
    ? { x: building.doorX * AUTHENTIC_SCALE, y: building.doorY * AUTHENTIC_SCALE }
    : getNodePoint(campaign, display, nodeId);
  if (point) showMapClick(point.x, point.y);
}
