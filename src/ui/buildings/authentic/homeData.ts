/** Scripts 200 and 202: what can be seen in each apartment. */
import { sierraLine } from '../../authentic/sierraText';

export const NO_TIME_TO_RELAX = sierraLine('202', 0);

export interface RoomObject {
  picture: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The furniture of the low-cost apartment. A burglar takes it for a turn. */
export const LOW_COST_FURNITURE: RoomObject[] = [
  { picture: 'low_cost_chair', left: 32, top: 60, width: 58, height: 50 },
  { picture: 'low_cost_sign', left: 49, top: 28, width: 70, height: 34 },
  { picture: 'low_cost_stool', left: 108, top: 81, width: 39, height: 23 },
];

/** The CD-ROM moved the chair up a little. */
export const CDROM_CHAIR_TOP = 57;

/** What a player in the security apartment can put on the shelves, by item id. */
export const SECURITY_POSSESSIONS: Record<string, RoomObject> = {
  color_tv: { picture: 'security_tv', left: 137, top: 34, width: 21, height: 33 },
  vcr: { picture: 'security_vcr', left: 137, top: 64, width: 21, height: 16 },
  stereo: { picture: 'security_stereo', left: 121, top: 43, width: 15, height: 28 },
  encyclopedia: { picture: 'security_books', left: 120, top: 15, width: 16, height: 21 },
};
