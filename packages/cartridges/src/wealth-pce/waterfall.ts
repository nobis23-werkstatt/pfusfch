// Port of paul1064/pce-neon core/waterfall.ts (integer cents, zero float drift)
export type DebtStrategy = "snowball" | "avalanche";

export interface WaterfallInput {
  month: string;
  incomes: Array<{ id: string; amount: number }>;
  fixedCosts: Array<{ id: string; monthlyAmount: number; priority: number }>;
  debts: Array<{ id: string; balance: number; aprBps: number; minPayment: number }>;
  strategy: DebtStrategy;
  buffer: number;
}

export interface WaterfallResult {
  month: string;
  totalIncome: number;
  fixedCostsDue: number;
  fixedCostsCovered: number;
  fixedCostGap: number;
  surplus: number;
  minimumGap: number;
  bufferHeld: number;
  totalToDebt: number;
  unallocated: number;
  debtBalancesAfter: Array<{ id: string; balanceAfter: number }>;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function runWaterfall(input: WaterfallInput): WaterfallResult {
  const totalIncome = sum(input.incomes.map((i) => i.amount));
  let pool = totalIncome;
  const take = (wanted: number) => {
    const got = Math.max(0, Math.min(pool, wanted));
    pool -= got;
    return got;
  };

  const fixedCosts = [...input.fixedCosts]
    .sort((a, b) => a.priority - b.priority || a.monthlyAmount - b.monthlyAmount || a.id.localeCompare(b.id))
    .map((fc) => ({ id: fc.id, due: fc.monthlyAmount, covered: take(fc.monthlyAmount) }));

  const fixedCostsDue = sum(fixedCosts.map((f) => f.due));
  const fixedCostsCovered = sum(fixedCosts.map((f) => f.covered));
  const surplus = pool;

  const ordered = input.debts
    .filter((d) => d.balance > 0)
    .sort(
      input.strategy === "snowball"
        ? (a, b) => a.balance - b.balance || b.aprBps - a.aprBps || a.id.localeCompare(b.id)
        : (a, b) => b.aprBps - a.aprBps || a.balance - b.balance || a.id.localeCompare(b.id)
    );

  const plan = ordered.map((d) => {
    const due = Math.min(d.minPayment, d.balance);
    const minimum = take(due);
    return { debtId: d.id, due, minimum, extra: 0, balanceAfter: d.balance - minimum };
  });
  const minimumGap = sum(plan.map((p) => p.due - p.minimum));
  const bufferHeld = take(input.buffer);

  for (const p of plan) {
    p.extra = take(p.balanceAfter);
    p.balanceAfter -= p.extra;
  }

  return {
    month: input.month,
    totalIncome,
    fixedCostsDue,
    fixedCostsCovered,
    fixedCostGap: fixedCostsDue - fixedCostsCovered,
    surplus,
    minimumGap,
    bufferHeld,
    totalToDebt: sum(plan.map((p) => p.minimum + p.extra)),
    unallocated: pool,
    debtBalancesAfter: plan.map((p) => ({ id: p.debtId, balanceAfter: p.balanceAfter })),
  };
}

export const monthlyInterest = (balance: number, aprBps: number): number =>
  Math.round((balance * aprBps) / 120000);
