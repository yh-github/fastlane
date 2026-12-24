/** Script 207: the text and book titles of Hi-Tech U. */
import { sierraLine, sierraLines } from '../../authentic/sierraText';

/** The picture of each title on a book's spine (view 707, loop 2), from the top of the pile down. */
export const UNIVERSITY_BOOKS: Record<string, number> = {
  trade_school: 0,
  electronics: 1,
  pre_engineering: 2,
  engineering: 3,
  junior_college: 4,
  business_admin: 5,
  academic: 6,
  graduate_school: 7,
  post_doctoral: 8,
  research: 9,
  publishing: 10,
};

export const UNIVERSITY_DIALOGUE = {
  greetings: sierraLines('207', 0, 21),
  needToEnroll: sierraLine('207', 23),
  noClasses: sierraLine('207', 26),
  askToEnroll: (fee: number) => sierraLine('207', 28, fee),
  selectClass: sierraLine('207', 29),
  declined: sierraLine('207', 30),
};

/** The clerk's words for each reason the engine turns an enrollment or a class down. */
export const UNIVERSITY_REFUSALS: Record<string, string> = {
  'action.error.notEnoughMoneyTuition': sierraLine('207', 25),
  'action.error.notEnoughTime': sierraLine('207', 22),
};
