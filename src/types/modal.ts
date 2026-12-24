export type ActiveModal =
  | { type: 'building' }
  | { type: 'newspaper' }
  | { type: 'inventory'; section?: string | null }
  | { type: 'goals'; playerIndex?: number }
  | { type: 'diploma'; degreeName: string }
  | { type: 'settings' }
  | { type: 'log' }
  | null;
