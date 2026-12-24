import { beforeAll, describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import i18n from '../i18n';
import en from './en.json';
import he from './he.json';

// Import UI components to test rendered DOM output
import { 
  BankInterface, 
  StockTradeRow, 
  JobBoard, 
  HomeRelax, 
  RentOffice
} from '../ui/BuildingInteractions';
import { UniversityRegistry } from '../ui/buildings/UniversityRegistry';
import { WeekendScreen } from '../ui/WeekendScreen';
import { computeClerkResponse } from '../ui/buildingModal/clerkDialogue';
import { handlePayLoanAction } from '../engine/actions/financeActions';

// Helper to flatten nested JSON translation objects into dot-notated key/value pairs
function flattenTranslations(obj: Record<string, any>, prefix = ''): { key: string; value: string }[] {
  let results: { key: string; value: string }[] = [];
  for (const k of Object.keys(obj)) {
    const val = obj[k];
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (typeof val === 'string') {
      results.push({ key: fullKey, value: val });
    } else if (Array.isArray(val)) {
      val.forEach((item, idx) => {
        if (typeof item === 'string') {
          results.push({ key: `${fullKey}.${idx}`, value: item });
        } else if (typeof item === 'object' && item !== null) {
          results = results.concat(flattenTranslations(item, `${fullKey}.${idx}`));
        }
      });
    } else if (typeof val === 'object' && val !== null) {
      results = results.concat(flattenTranslations(val, fullKey));
    }
  }
  return results;
}

// Hebrew loads on demand in the game
beforeAll(async () => {
  await i18n.loadLanguages('he');
});

describe('Translation Interpolation & Template Verification', () => {
  it('has a Hebrew text for every English one', () => {
    const hebrewKeys = new Set(flattenTranslations(he).map(({ key }) => key.replace(/\.\d+$/, '')));
    const missing = flattenTranslations(en).filter(({ key }) => !hebrewKeys.has(key.replace(/\.\d+$/, '')));
    expect(missing).toEqual([]);
  });

  describe('Stock Trading Buttons', () => {
    it('en: buyBtn and sellBtn render plain labels without raw template placeholders', () => {
      i18n.changeLanguage('en');
      const buyText = i18n.t('stocks.buyBtn');
      const sellText = i18n.t('stocks.sellBtn');

      expect(buyText).toBe('Buy');
      expect(buyText).not.toContain('{{');
      expect(buyText).not.toContain('}}');

      expect(sellText).toBe('Sell');
      expect(sellText).not.toContain('{{');
      expect(sellText).not.toContain('}}');
    });

    it('he: buyBtn and sellBtn render Hebrew labels without raw template placeholders', () => {
      i18n.changeLanguage('he');
      const buyText = i18n.t('stocks.buyBtn');
      const sellText = i18n.t('stocks.sellBtn');

      expect(buyText).toBe('קנה');
      expect(buyText).not.toContain('{{');
      expect(buyText).not.toContain('}}');

      expect(sellText).toBe('מכור');
      expect(sellText).not.toContain('{{');
      expect(sellText).not.toContain('}}');
    });
  });

  describe('UI Interaction Buttons & Labels with Injected Values', () => {
    it('correctly injects values into English UI strings without leaving raw templates', () => {
      i18n.changeLanguage('en');

      // Stocks
      const priceText = i18n.t('stocks.price', { price: 49 });
      expect(priceText).toBe('Price: $49 / share');
      expect(priceText).not.toContain('{{');

      const ownedText = i18n.t('stocks.owned', { count: 12 });
      expect(ownedText).toBe('Owned: 12 shares');
      expect(ownedText).not.toContain('{{');

      // Job Board
      const askRaise = i18n.t('jobBoard.askRaise', { wage: 30, cost: 4 });
      expect(askRaise).toBe('Ask for Raise to $30/hr (4h)');
      expect(askRaise).not.toContain('{{');

      const askRaiseAdvanced = i18n.t('jobBoard.askRaiseAdvanced', { wage: 30, cost: 4 });
      expect(askRaiseAdvanced).toBe('Ask for Raise to $30/hr (4h, -1 🧠)');
      expect(askRaiseAdvanced).not.toContain('{{');

      const askRaiseBasic = i18n.t('jobBoard.askRaiseBasic');
      expect(askRaiseBasic).toBe('Ask for a Raise');

      const currentJob = i18n.t('jobBoard.currentJob', { wage: 18 });
      expect(currentJob).toBe('Current Job ($18/hr)');
      expect(currentJob).not.toContain('{{');

      const applyJob = i18n.t('jobBoard.apply', { cost: 4 });
      expect(applyJob).toBe('Apply (4h)');
      expect(applyJob).not.toContain('{{');

      const applyJobAdvanced = i18n.t('jobBoard.applyAdvanced', { cost: 4 });
      expect(applyJobAdvanced).toBe('Apply (4h, -1 🧠)');
      expect(applyJobAdvanced).not.toContain('{{');

      const applyJobBasic = i18n.t('jobBoard.applyBasic');
      expect(applyJobBasic).toBe('Apply');

      // Work Station
      const workTitle = i18n.t('workStation.title', { jobTitle: 'Senior Manager' });
      expect(workTitle).toBe('Your Job: Senior Manager');
      expect(workTitle).not.toContain('{{');

      const workShift = i18n.t('workStation.workShift', { cost: 6 });
      expect(workShift).toBe('Work Shift (up to 6h)');
      expect(workShift).not.toContain('{{');

      // Home Relax
      const relaxBtn = i18n.t('homeRelax.button', { cost: 6 });
      expect(relaxBtn).toBe('Relax (6h)');
      expect(relaxBtn).not.toContain('{{');

      // Bank
      const applyLoan = i18n.t('bank.applyLoan', { cost: 2 });
      expect(applyLoan).toBe('Apply for Loan (Costs 2h)');
      expect(applyLoan).not.toContain('{{');

      const makePayment = i18n.t('bank.makePayment', { amount: 50 });
      expect(makePayment).toBe('Make Loan Payment ($50 or remainder)');
      expect(makePayment).not.toContain('{{');

      // Rent Office
      const rentDue = i18n.t('rentOffice.rentDue', { amount: 450 });
      expect(rentDue).toBe('Rent Due: $450');
      expect(rentDue).not.toContain('{{');

      const paidUntil = i18n.t('rentOffice.paidUntil', { week: 4 });
      expect(paidUntil).toBe('Rent Paid Until: Week 4');
      expect(paidUntil).not.toContain('{{');

      const weeksPaid = i18n.t('rentOffice.weeksPaid', { count: 3 });
      expect(weeksPaid).toBe('(You have 3 weeks of rent paid)');
      expect(weeksPaid).not.toContain('{{');

      const payAdvance = i18n.t('rentOffice.payAdvance', { cost: 300 });
      expect(payAdvance).toBe('Pay Rent Advance ($300 / mo)');
      expect(payAdvance).not.toContain('{{');

      const rentClosed = i18n.t('rentOffice.closed', { week: 8 });
      expect(rentClosed).toBe('The Rent Office is closed. Come back during Week 8 to pay your rent or move to a new apartment.');
      expect(rentClosed).not.toContain('{{');

      // Weekend Screen
      const startWeek = i18n.t('weekendScreen.startWeek', { turn: 2 });
      expect(startWeek).toBe('Start Week 2');
      expect(startWeek).not.toContain('{{');
    });

    it('correctly injects values into Hebrew UI strings without leaving raw templates', () => {
      i18n.changeLanguage('he');

      const priceText = i18n.t('stocks.price', { price: 49 });
      expect(priceText).toBe('מחיר: 49$ למניה');
      expect(priceText).not.toContain('{{');

      const ownedText = i18n.t('stocks.owned', { count: 12 });
      expect(ownedText).toBe('בבעלותך: 12 מניות');
      expect(ownedText).not.toContain('{{');

      const askRaise = i18n.t('jobBoard.askRaise', { wage: 30, cost: 4 });
      expect(askRaise).toBe('בקש העלאה ל-30$/שעה (4 שעות)');
      expect(askRaise).not.toContain('{{');

      const askRaiseAdvanced = i18n.t('jobBoard.askRaiseAdvanced', { wage: 30, cost: 4 });
      // Invisible marks around the number keep the minus on its left.
      expect(askRaiseAdvanced).toBe('בקש העלאה ל-30$/שעה (4 שעות, \u2066-1\u2069 🧠)');
      expect(askRaiseAdvanced).not.toContain('{{');

      const askRaiseBasic = i18n.t('jobBoard.askRaiseBasic');
      expect(askRaiseBasic).toBe('בקש העלאה');

      const applyJob = i18n.t('jobBoard.apply', { cost: 4 });
      expect(applyJob).toBe('הגש מועמדות (4 שעות)');
      expect(applyJob).not.toContain('{{');

      const applyJobAdvanced = i18n.t('jobBoard.applyAdvanced', { cost: 4 });
      expect(applyJobAdvanced).toBe('הגש מועמדות (4 שעות, \u2066-1\u2069 🧠)');
      expect(applyJobAdvanced).not.toContain('{{');

      const applyJobBasic = i18n.t('jobBoard.applyBasic');
      expect(applyJobBasic).toBe('הגש מועמדות');

      const workShift = i18n.t('workStation.workShift', { cost: 6 });
      expect(workShift).toBe('משמרת עבודה (עד 6 שעות)');
      expect(workShift).not.toContain('{{');

      const relaxBtn = i18n.t('homeRelax.button', { cost: 6 });
      expect(relaxBtn).toBe('לנוח (6 שעות)');
      expect(relaxBtn).not.toContain('{{');

      const applyLoan = i18n.t('bank.applyLoan', { cost: 2 });
      expect(applyLoan).toBe('בקש הלוואה (עולה 2 שעות)');
      expect(applyLoan).not.toContain('{{');

      const makePayment = i18n.t('bank.makePayment', { amount: 50 });
      expect(makePayment).toBe('שלם הלוואה (50$ או שארית)');
      expect(makePayment).not.toContain('{{');

      const rentClosed = i18n.t('rentOffice.closed', { week: 8 });
      expect(rentClosed).toBe('משרד השכירות סגור. חזור במהלך שבוע 8 כדי לשלם שכר דירה או לעבור לדירה חדשה.');
      expect(rentClosed).not.toContain('{{');
    });
  });

  describe('Action Logs and Notification Strings', () => {
    it('interpolates event and action log parameters accurately', () => {
      i18n.changeLanguage('en');

      // Bank transaction logs
      expect(i18n.t('action.bank.deposit', { amount: 150 })).toBe('Deposited $150 into savings');
      expect(i18n.t('action.bank.withdraw', { amount: 100 })).toBe('Withdrew $100 from savings');

      // Stock transaction logs
      expect(i18n.t('action.broker.buy', { quantity: 5, stockId: 'ACME' })).toBe('Bought 5 shares of ACME');
      expect(i18n.t('action.broker.sell', { quantity: 3, stockId: 'ACME' })).toBe('Sold 3 shares of ACME');

      // Loan logs
      expect(i18n.t('action.loan.paidInstallment', { payment: 50, principal: 45, interest: 5 }))
        .toBe('Made a loan payment of $50 (Principal: $45, Interest: $5)');
      expect(i18n.t('action.loan.paidOff', { amount: 200 })).toBe('Paid off the remaining loan ($200)');

      // Doctor visit
      expect(i18n.t('events.doctorVisit', { cost: 100 })).toBe('You had to visit the doctor. It cost you $100.');
      expect(i18n.t('events.doctorVisit_reasons', { reasons: 'Starvation', cost: 100 }))
        .toBe('You had to visit the doctor (Starvation). It cost you $100.');

      // Appliance broke
      expect(i18n.t('events.applianceBroke', { appliance: 'Television', repairCost: 50 }))
        .toBe('Your Television broke! Repair cost: $50');

      // Computer profit
      expect(i18n.t('events.computerProfit', { profit: 75 }))
        .toBe('You made $75 profit from your computer.');

      // Pawn shop
      expect(i18n.t('action.pawn.pawned', { itemName: 'Microwave', value: 80 }))
        .toBe('Pawned Microwave for $80');
      expect(i18n.t('action.pawn.redeemed', { itemName: 'Microwave', cost: 100 }))
        .toBe('Redeemed Microwave for $100');
      expect(i18n.t('action.pawn.bought', { itemName: 'Toaster', cost: 40 }))
        .toBe('Bought Toaster from Pawn Shop for $40');
    });
  });

  describe('Exhaustive Locale Files Scan', () => {
    it('scans all template strings in en.json and verifies every interpolation succeeds without residual {{ or }}', () => {
      i18n.changeLanguage('en');
      const allEntries = flattenTranslations(en);

      for (const { key, value } of allEntries) {
        const matches = value.match(/\{\{([^}]+)\}\}/g);
        if (matches && matches.length > 0) {
          const params: Record<string, string | number> = {};
          matches.forEach((m) => {
            const varName = m.replace(/[{}]/g, '').trim();
            params[varName] = `[${varName.toUpperCase()}]`;
          });

          const rendered = i18n.t(key, params);
          expect(rendered, `Key '${key}' in en.json failed to interpolate all variables: ${rendered}`).not.toMatch(/\{\{[^}]+\}\}/);
          expect(rendered).not.toContain('{{');
          expect(rendered).not.toContain('}}');
        }
      }
    });

    it('scans all template strings in he.json and verifies every interpolation succeeds without residual {{ or }}', () => {
      i18n.changeLanguage('he');
      const allEntries = flattenTranslations(he);

      for (const { key, value } of allEntries) {
        const matches = value.match(/\{\{([^}]+)\}\}/g);
        if (matches && matches.length > 0) {
          const params: Record<string, string | number> = {};
          matches.forEach((m) => {
            const varName = m.replace(/[{}]/g, '').trim();
            params[varName] = `[${varName.toUpperCase()}]`;
          });

          const rendered = i18n.t(key, params);
          expect(rendered, `Key '${key}' in he.json failed to interpolate all variables: ${rendered}`).not.toMatch(/\{\{[^}]+\}\}/);
          expect(rendered).not.toContain('{{');
          expect(rendered).not.toContain('}}');
        }
      }
    });
  });

  describe('Rendered UI Component DOM Absence of Raw Template Strings', () => {
    const mockPlayer = {
      id: 'p1',
      name: 'Player 1',
      money: 500,
      hoursRemaining: 40,
      bankSavings: 200,
      loanDebt: 0,
      currentWage: 15,
      currentJobId: 'janitor',
      currentHousingId: 'low_cost',
      rentPaidUntilWeek: 4,
      inventory: {
        clothes: { casual: 4, dress: 0, business: 0 },
        appliances: ['tv'],
        foodUnits: 5,
        education: [],
        degrees: [],
        stocks: { tBills: 2, holdings: { 'blue_chip': 5, 'penny_stocks': 10 } }
      },
      stats: { education: 10, experience: 20, dependability: 50 },
      turnFlags: {}
    } as any;

    const mockCampaign = {
      config: {
        timeRules: { hoursPerTurn: 60, jobApplicationCost: 4, workSessionCost: 6, relaxCost: 6, studySessionCost: 6, loanCost: 2 },
        economyRules: { loanPaymentAmount: 50 }
      },
      housing: [
        { id: 'low_cost', name: 'Low Cost Apt', baseRent: 300, homeNodeId: 'node_low_cost' },
        { id: 'security', name: 'Security Apt', baseRent: 600, homeNodeId: 'node_security' }
      ],
      stocks: [
        { id: 'tbills', name: 'Treasury Bills', type: 'fixed', basePrice: 100 },
        { id: 'blue_chip', name: 'Blue Chip Stocks', type: 'fluctuating', basePrice: 50 },
        { id: 'penny_stocks', name: 'Penny Stocks', type: 'fluctuating', basePrice: 10 }
      ],
      education: [],
      items: [],
      jobs: [
        { id: 'janitor', title: 'Janitor', locationId: 'monolith_burgers', baseWage: 10, requirements: { experience: 0, dependability: 0, degrees: [] } }
      ],
      buildings: [
        { id: 'monolith_burgers', name: 'Monolith Burgers' }
      ]
    } as any;

    it('renders BankInterface without any raw {{...}} template tags anywhere in the DOM', () => {
      i18n.changeLanguage('en');
      const { container } = render(
        <BankInterface 
          player={mockPlayer} 
          campaign={mockCampaign} 
          rules={{ classicStockMarket: true, helpfulUI: true } as any} 
          onAction={vi.fn()} 
        />
      );

      expect(container.textContent).not.toMatch(/\{\{[^}]+\}\}/);
      expect(container.textContent).not.toContain('{{');
      expect(container.textContent).not.toContain('}}');
    });

    it('renders StockTradeRow without any raw {{...}} template tags in the DOM', () => {
      i18n.changeLanguage('en');
      const stockDef = { id: 'blue_chip', name: 'Blue Chip Stocks', basePrice: 50, type: 'fluctuating' as const };
      const { container } = render(
        <StockTradeRow 
          stock={stockDef} 
          quote={{ price: 50, sellFeePerShare: 0, netSellPrice: 50 }}
          owned={5} 
          playerMoney={500} 
          onAction={vi.fn()} 
        />
      );

      expect(container.textContent).not.toMatch(/\{\{[^}]+\}\}/);
      expect(container.textContent).not.toContain('{{');
      expect(container.textContent).not.toContain('}}');
      expect(container.textContent).toContain('Buy');
      expect(container.textContent).toContain('Sell');
      expect(container.textContent).toContain('Price: $50 / share');
      expect(container.textContent).toContain('Owned: 5 shares');
    });

    it('renders JobBoard without any raw {{...}} template tags in the DOM', () => {
      i18n.changeLanguage('en');
      const { container } = render(
        <JobBoard 
          player={mockPlayer} 
          availableJobs={mockCampaign.jobs} 
          buildings={mockCampaign.buildings} 
          campaign={mockCampaign} 
          onAction={vi.fn()} 
        />
      );

      expect(container.textContent).not.toMatch(/\{\{[^}]+\}\}/);
      expect(container.textContent).not.toContain('{{');
      expect(container.textContent).not.toContain('}}');
    });

    it('renders RentOffice without any raw {{...}} template tags in the DOM', () => {
      i18n.changeLanguage('en');
      const { container } = render(
        <RentOffice 
          player={mockPlayer} 
          turn={1} 
          economicIndex={0} 
          campaign={mockCampaign} 
          rules={{ helpfulUI: true } as any} 
          onAction={vi.fn()} 
        />
      );

      expect(container.textContent).not.toMatch(/\{\{[^}]+\}\}/);
      expect(container.textContent).not.toContain('{{');
      expect(container.textContent).not.toContain('}}');
    });

    it('renders HomeRelax without any raw {{...}} template tags in the DOM', () => {
      i18n.changeLanguage('en');
      const { container } = render(
        <HomeRelax 
          player={mockPlayer} 
          campaign={mockCampaign} 
          rules={{ helpfulUI: true } as any} 
          onAction={vi.fn()} 
        />
      );

      expect(container.textContent).not.toMatch(/\{\{[^}]+\}\}/);
      expect(container.textContent).not.toContain('{{');
      expect(container.textContent).not.toContain('}}');
    });

    it('renders WeekendScreen without any raw {{...}} template tags in the DOM', () => {
      i18n.changeLanguage('en');
      const { container } = render(
        <WeekendScreen 
          turn={2} 
          player={mockPlayer} 
          onStartWeek={vi.fn()} 
        />
      );

      expect(container.textContent).not.toMatch(/\{\{[^}]+\}\}/);
      expect(container.textContent).not.toContain('{{');
      expect(container.textContent).not.toContain('}}');
      expect(container.textContent).toContain('Start Week 2');
    });

    it('renders UniversityRegistry studying progress cleanly without raw {{...}} template tags in DOM', () => {
      i18n.changeLanguage('en');
      const mockEdu = [
        { id: 'junior_college', name: 'Junior College Degree', baseTuitionFee: 200, lessonsRequired: 10, prerequisites: [], rewards: { happiness: 5, dependability: 5, maxDepBoost: 5, maxExpBoost: 5 } }
      ];
      const studyingPlayer = {
        ...mockPlayer,
        enrolledClasses: { junior_college: 1 },
      };
      const { container } = render(
        <UniversityRegistry 
          player={studyingPlayer} 
          availableDegrees={mockEdu}
          campaign={{ ...mockCampaign, education: mockEdu } as any} 
          rules={{ helpfulUI: true } as any} 
          onAction={vi.fn()} 
        />
      );

      expect(container.textContent).not.toMatch(/\{\{[^}]+\}\}/);
      expect(container.textContent).not.toContain('{{completed}}');
      expect(container.textContent).not.toContain('{{required}}');
      expect(container.textContent).toContain('Lessons:');
      expect(container.textContent).toContain('1 / 10');
    });
  });

  describe('Clerk Dialogue and Loan Payment Interpolation (Literal Braces Prevention)', () => {
    const mockBuildingDef = {
      id: 'bank',
      name: 'Bank of Jones',
      description: 'Bank',
      archetype: 'bank'
    } as any;

    const mockEmploymentDef = {
      id: 'employment_office',
      name: 'Employment Office',
      description: 'Employment Office',
      archetype: 'employment'
    } as any;

    it('verifies computeClerkResponse handles pay_loan for paidOff without literal { or } in en and he', () => {
      // Test in English
      i18n.changeLanguage('en');
      const responseEn = computeClerkResponse(
        { type: 'pay_loan' },
        { key: 'action.loan.paidOff', params: { amount: 30 } },
        mockBuildingDef,
        i18n.t,
        (_key, fallback) => fallback
      );
      expect(responseEn).toBe('Congratulations! Your $30 payment clears the rest of your loan in full.');
      expect(responseEn).not.toContain('{');
      expect(responseEn).not.toContain('}');

      // Test in Hebrew
      i18n.changeLanguage('he');
      const responseHe = computeClerkResponse(
        { type: 'pay_loan' },
        { key: 'action.loan.paidOff', params: { amount: 30 } },
        mockBuildingDef,
        i18n.t,
        (_key, fallback) => fallback
      );
      expect(responseHe).toBe('מזל טוב! התשלום בסך $30 סוגר את יתרת ההלוואה שלך במלואה.');
      expect(responseHe).not.toContain('{');
      expect(responseHe).not.toContain('}');
    });

    it('verifies computeClerkResponse handles pay_loan for paidInstallment without literal { or } in en and he', () => {
      // Test in English
      i18n.changeLanguage('en');
      const responseEn = computeClerkResponse(
        { type: 'pay_loan' },
        { key: 'action.loan.paidInstallment', params: { payment: 50, principal: 45, interest: 5 } },
        mockBuildingDef,
        i18n.t,
        (_key, fallback) => fallback
      );
      expect(responseEn).toBe('Thank you for your payment of $50. Your loan account is up to date.');
      expect(responseEn).not.toContain('{');
      expect(responseEn).not.toContain('}');

      // Test in Hebrew
      i18n.changeLanguage('he');
      const responseHe = computeClerkResponse(
        { type: 'pay_loan' },
        { key: 'action.loan.paidInstallment', params: { payment: 50, principal: 45, interest: 5 } },
        mockBuildingDef,
        i18n.t,
        (_key, fallback) => fallback
      );
      expect(responseHe).toBe('תודה על התשלום בסך $50. חשבון ההלוואה שלך עודכן.');
      expect(responseHe).not.toContain('{');
      expect(responseHe).not.toContain('}');
    });

    it('guarantees handlePayLoanAction output fed into computeClerkResponse never leaks literal { or }', () => {
      const mockContext = {
        campaign: {
          config: {
            economyRules: {
              loanPaymentAmount: 50,
              loanPrincipalAmount: 45,
              loanInterestAmount: 5
            }
          }
        }
      } as any;

      // Case 1: Partial remaining loan debt (loan debt < 50)
      const playerWithSmallDebt = {
        id: 'p1',
        money: 200,
        loanDebt: 30,
        loanPaymentDeadline: 4
      } as any;

      const resultPaidOff = handlePayLoanAction(playerWithSmallDebt, { type: 'pay_loan' }, mockContext);
      ['en', 'he'].forEach(lang => {
        i18n.changeLanguage(lang);
        const text = computeClerkResponse(
          { type: 'pay_loan' },
          resultPaidOff.actionLog,
          mockBuildingDef,
          i18n.t,
          (_k, d) => d
        );
        expect(text).not.toContain('{');
        expect(text).not.toContain('}');
      });

      // Case 2: Standard installment
      const playerWithLargeDebt = {
        id: 'p1',
        money: 200,
        loanDebt: 500,
        loanPaymentDeadline: 4
      } as any;

      const resultInstallment = handlePayLoanAction(playerWithLargeDebt, { type: 'pay_loan' }, mockContext);
      ['en', 'he'].forEach(lang => {
        i18n.changeLanguage(lang);
        const text = computeClerkResponse(
          { type: 'pay_loan' },
          resultInstallment.actionLog,
          mockBuildingDef,
          i18n.t,
          (_k, d) => d
        );
        expect(text).not.toContain('{');
        expect(text).not.toContain('}');
      });
    });

    it('verifies Employment Office rejection responses are translated in Hebrew and contain no literal { or }', () => {
      i18n.changeLanguage('he');
      const rejectionLog = {
        key: 'action.job.rejected',
        params: {
          reasons: 'Not enough experience. Poor Work History.',
          missingDegrees: ''
        }
      };
      const text = computeClerkResponse(
        { type: 'apply', jobId: 'mechanic' },
        rejectionLog,
        mockEmploymentDef,
        i18n.t,
        (_k, d) => d
      );
      expect(text).toContain('מצטערים. לא קיבלת את העבודה מהסיבות הבאות:');
      expect(text).toContain('אין מספיק ניסיון.');
      expect(text).toContain('היסטוריית עבודה לקויה (אמינות נמוכה).');
      expect(text).not.toContain('{');
      expect(text).not.toContain('}');

      const noOpeningsLog = { key: 'action.job.noOpenings' };
      const noOpeningsText = computeClerkResponse(
        { type: 'apply', jobId: 'mechanic' },
        noOpeningsLog,
        mockEmploymentDef,
        i18n.t,
        (_k, d) => d
      );
      expect(noOpeningsText).toContain('מצטערים. לא קיבלת את העבודה מהסיבות הבאות:');
      expect(noOpeningsText).toContain('אין משרות פנויות לתפקיד זה.');
      expect(noOpeningsText).not.toContain('{');
      expect(noOpeningsText).not.toContain('}');
    });

    it('verifies computeClerkResponse reports study mistakes instead of praise in en and he', () => {
      const mockUniversityDef = {
        id: 'university',
        name: 'Hi-Tech U',
        archetype: 'university'
      } as any;

      const mistakeLog = {
        key: 'action.education.mistake',
        params: { name: 'Computer Science', type: 'Mental', strikes: 1, stats: ' (-1 Mental)' }
      };

      // Test English
      i18n.changeLanguage('en');
      const textEn = computeClerkResponse(
        { type: 'study', degreeId: 'cs' },
        mistakeLog,
        mockUniversityDef,
        i18n.t,
        (_k, d) => d
      );
      expect(textEn).toContain('Made a mistake studying Computer Science (Mental)!');
      expect(textEn).not.toContain('Good job studying');
      expect(textEn).not.toContain('{');
      expect(textEn).not.toContain('}');

      // Test Hebrew
      i18n.changeLanguage('he');
      const textHe = computeClerkResponse(
        { type: 'study', degreeId: 'cs' },
        mistakeLog,
        mockUniversityDef,
        i18n.t,
        (_k, d) => d
      );
      expect(textHe).toContain('שגית במהלך הלימודים ב-Computer Science (נפשי)!');
      expect(textHe).not.toContain('{');
      expect(textHe).not.toContain('}');
    });

    it('renders narrative clerk speech bubbles without game-term clutter in en and he', () => {
      const mockWorkDef = { id: 'factory', name: 'Factory', archetype: 'workplace' } as any;
      const workLogs = [
        { key: 'action.job.worked', params: { title: 'General Manager', wagesEarned: 328, stats: ' (-1 Physical, -1 Mental)' } },
        { key: 'action.job.executiveMistake' },
        { key: 'action.job.mistake', params: { type: 'Executive', penalty: 1, total: 1 } }
      ];

      i18n.changeLanguage('en');
      const enWork = computeClerkResponse({ type: 'work' }, workLogs, mockWorkDef, i18n.t, (_k, d) => d);
      expect(enWork).not.toContain('Dependability');
      expect(enWork).not.toContain('Mental');
      expect(enWork).not.toContain('{');

      i18n.changeLanguage('he');
      const heWork = computeClerkResponse({ type: 'work' }, workLogs, mockWorkDef, i18n.t, (_k, d) => d);
      expect(heWork).not.toContain('אמינות');
      expect(heWork).not.toContain('{');

      i18n.changeLanguage('en');
      const enRent = computeClerkResponse(
        { type: 'renegotiate_rent' },
        { key: 'action.rent.renegotiateApproved', params: { oldRent: 760, newRent: 680, standing: 3 } },
        mockBuildingDef,
        i18n.t,
        (_k, d) => d
      );
      expect(enRent).toContain('$680');
      expect(enRent).not.toContain('Standing');
    });
  });
});
