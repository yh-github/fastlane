/**
 * BuildingInteractions.tsx — Re-exports building interaction components.
 * Individual building components are modularized in src/ui/buildings/
 */
export { ActionReasonModal } from './buildings/ActionReasonModal';
export { JobBoard, WorkStation } from './buildings/JobBoard';
export { StoreFront } from './buildings/StoreFront';
export { HomeRelax } from './buildings/HomeRelax';
export { RentOffice } from './buildings/RentOffice';
export { BankInterface } from './buildings/BankInterface';
export { BankTransactionDialog } from './buildings/bank/BankTransactionDialog';
export { StockTradeDialog } from './buildings/bank/StockTradeDialog';
export { StockTradeRow } from './buildings/bank/StockTradeRow';
export { PawnShop, DiscountAndPawnShop } from './buildings/PawnShop';
export { UniversityRegistry } from './buildings/UniversityRegistry';
export type { InteractionProps } from './buildings/types';
