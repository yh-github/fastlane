/** Scripts 206 and 216-224: the lists of the employment office. */
import { sierraLine, sierraLines } from '../../authentic/sierraText';

export const EMPLOYMENT_OFFICE_DIALOGUE = {
  greetings: sierraLines('206', 6, 12),
  askedForLess: sierraLine('206', 0),
  askedForSame: sierraLine('206', 1),
  gotRaise: sierraLine('206', 2),
  raiseDenied: sierraLine('206', 3),
  gotJob: sierraLine('206', 4),
  closing: sierraLine('206', 5),
  rejected: sierraLine('206', 13),
  noOpenings: 'No openings.',
};

export interface EmployerEntry {
  buildingId: string;
  label: string;
  left: number;
  top: number;
  jobs: {
    title: string;
    titleLeft: number;
    titleTop: number;
    /** Where the first job is, and how far apart they are. */
    top: number;
    step: number;
  };
}

export const EMPLOYERS: EmployerEntry[] = [
  {
    buildingId: 'z_mart', label: 'Z-Mart Discount', left: 23, top: 37,
    jobs: { title: 'Discount Store Jobs Available:', titleLeft: 22, titleTop: 35, top: 50, step: 10 },
  },
  {
    buildingId: 'burger_palace', label: 'Monolith Burgers', left: 22, top: 45,
    jobs: { title: "Monolith's Jobs Available:", titleLeft: 33, titleTop: 35, top: 50, step: 10 },
  },
  {
    buildingId: 'qt_clothing', label: 'QT Clothing', left: 35, top: 53,
    jobs: { title: 'QT Clothing Jobs Available:', titleLeft: 32, titleTop: 35, top: 50, step: 10 },
  },
  {
    buildingId: 'socket_city', label: 'Socket City Appliance', left: 12, top: 61,
    jobs: { title: 'Socket City Jobs Available:', titleLeft: 32, titleTop: 35, top: 50, step: 10 },
  },
  {
    buildingId: 'university', label: 'Hi-Tech University', left: 20, top: 69,
    jobs: { title: 'University Jobs Available:', titleLeft: 34, titleTop: 35, top: 50, step: 10 },
  },
  {
    buildingId: 'factory', label: 'Factory', left: 41, top: 77,
    jobs: { title: 'Factory Jobs Available:', titleLeft: 40, titleTop: 19, top: 30, step: 8 },
  },
  {
    buildingId: 'bank', label: 'Bank', left: 48, top: 85,
    jobs: { title: 'Bank Jobs Available:', titleLeft: 45, titleTop: 30, top: 45, step: 10 },
  },
  {
    buildingId: 'blacks_market', label: "Black's Market", left: 26, top: 93,
    jobs: { title: "Black's Market Jobs Available:", titleLeft: 22, titleTop: 30, top: 45, step: 10 },
  },
  {
    buildingId: 'apartment_complex', label: 'Rent Office', left: 35, top: 101,
    jobs: { title: 'Rent Office Jobs Available:', titleLeft: 33, titleTop: 45, top: 60, step: 10 },
  },
];

const FIRST_EMPLOYER_TOP = 37;
const EMPLOYER_STEP = 8;

/** Lists the employers of a campaign. Those the original does not have get a place in the same column. */
export function placeEmployers(employers: { id: string; name: string }[]): EmployerEntry[] {
  const isOriginal = employers.every(e => EMPLOYERS.some(entry => entry.buildingId === e.id));
  if (isOriginal) return EMPLOYERS.filter(entry => employers.some(e => e.id === entry.buildingId));
  return employers.map((employer, i) => ({
    buildingId: employer.id,
    label: employer.name,
    left: 20,
    top: FIRST_EMPLOYER_TOP + i * EMPLOYER_STEP,
    jobs: { title: `${employer.name} Jobs Available:`, titleLeft: 25, titleTop: 19, top: 30, step: 8 },
  }));
}
