/* Bank loans: one at a time, 10% flat interest, repaid in one go or in parts. No DOM, so bank.test.mjs can check the money. */
export const LOANS = [100, 300, 600], INTEREST = .1;
export const borrow = (s, n) => s.debt > 0 || !LOANS.includes(n) ? s : { cash: s.cash + n, debt: Math.round(n * (1 + INTEREST)) };
export function repay(s) {
  const n = Math.min(s.debt, Math.floor(s.cash));
  return n > 0 ? { cash: s.cash - n, debt: s.debt - n } : s;
}
