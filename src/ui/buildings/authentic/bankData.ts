/** Script 204: the lines and menu of the bank. */
import { sierraLine, sierraLines } from '../../authentic/sierraText';

export const BANK_GREETINGS = sierraLines('204', 0, 9);

export const BANK_DIALOGUE = {
  notEnoughCash: sierraLine('204', 10),
  depositThankYou: sierraLine('204', 11),
  depositNoCash: sierraLine('204', 12),
  withdrawPenalty: sierraLine('204', 13),
  withdrawNoSavings: sierraLine('204', 14),
  loanPaymentThankYou: sierraLine('204', 16),
  loanPaymentNoLoan: sierraLine('204', 17),
  loanExtendPrompt: (amount: number) => sierraLine('204', 18, amount),
  loanGrantPrompt: (amount: number) => sierraLine('204', 19, amount),
  loanApproved: (amount: number) => sierraLine('204', 20, amount),
  loanDeclinedOffer: sierraLine('204', 21),
  loanIneligibleExtend: sierraLine('204', 22),
  loanIneligible: sierraLine('204', 23),
  loanNoTime: sierraLine('204', 24),
  brokerNoTime: sierraLine('204', 25),
};
