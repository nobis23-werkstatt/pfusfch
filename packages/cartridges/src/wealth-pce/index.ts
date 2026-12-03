import type { GoalSignalContract, OracleAdapter, OracleCartridge, SpanEstimate } from "@oracle/core";
import { monthlyInterest, runWaterfall, type DebtStrategy, type WaterfallInput } from "./waterfall.js";

export interface WealthScenario {
  monthlyIncomeEur: number;
  fixedCostsEur: number;
  debtBalanceEur: number;
  debtAprPct: number;
  debtMinEur: number;
  targetFreeCashflowEur: number;
  maxLossEur: number;
  weeklyHours: number;
  strategy: DebtStrategy;
}

export interface WealthState {
  month: number;
  cashReserveCents: number;
  incomeCents: number;
  fixedCents: number;
  debtBalanceCents: number;
  aprBps: number;
  minPayCents: number;
  hoursRemaining: number;
  netMonthlySurplusCents: number;
  strategy: DebtStrategy;
  span: SpanEstimate;
}

export function exportWealthToGSheetsTsv(s: WealthScenario): string {
  return [
    "metric\tvalue\tunit",
    `monthlyIncome\t${s.monthlyIncomeEur}\tEUR`,
    `fixedCosts\t${s.fixedCostsEur}\tEUR`,
    `debtBalance\t${s.debtBalanceEur}\tEUR`,
    `debtApr\t${s.debtAprPct}\t%`,
    `targetFreeCashflow\t${s.targetFreeCashflowEur}\tEUR`,
    `maxLoss\t${s.maxLossEur}\tEUR`,
  ].join("\n");
}

function parseScenario(payload: Record<string, unknown>): WealthScenario {
  return {
    monthlyIncomeEur: Number(payload.monthlyIncomeEur ?? 2400),
    fixedCostsEur: Number(payload.fixedCostsEur ?? 1550),
    debtBalanceEur: Number(payload.debtBalanceEur ?? 2800),
    debtAprPct: Number(payload.debtAprPct ?? 11.5),
    debtMinEur: Number(payload.debtMinEur ?? 120),
    targetFreeCashflowEur: Number(payload.targetFreeCashflowEur ?? 950),
    maxLossEur: Number(payload.maxLossEur ?? 300),
    weeklyHours: Number(payload.weeklyHours ?? 8),
    strategy: payload.strategy === "snowball" ? "snowball" : "avalanche",
  };
}

function simulateMonth(state: WealthState, incomeDeltaPct: number, fixedDeltaCents: number, reserveSpendCents: number): WealthState {
  const nextIncome = Math.round(state.incomeCents * (1 + incomeDeltaPct));
  const nextFixed = Math.max(20000, state.fixedCents + fixedDeltaCents);
  const interest = state.debtBalanceCents > 0 ? monthlyInterest(state.debtBalanceCents, state.aprBps) : 0;
  const wfInput: WaterfallInput = {
    month: `2026-${String((state.month % 12) + 1).padStart(2, "0")}`,
    incomes: [{ id: "main", amount: nextIncome }],
    fixedCosts: [{ id: "base", monthlyAmount: nextFixed, priority: 1 }],
    debts:
      state.debtBalanceCents > 0
        ? [{ id: "d1", balance: state.debtBalanceCents + interest, aprBps: state.aprBps, minPayment: state.minPayCents }]
        : [],
    strategy: state.strategy,
    buffer: 15000,
  };
  const wf = runWaterfall(wfInput);
  const nextDebt = wf.debtBalancesAfter[0]?.balanceAfter ?? 0;
  const nextReserve = state.cashReserveCents - reserveSpendCents + wf.bufferHeld + wf.unallocated;
  return {
    ...state,
    month: state.month + 1,
    incomeCents: nextIncome,
    fixedCents: nextFixed,
    debtBalanceCents: nextDebt,
    cashReserveCents: nextReserve,
    netMonthlySurplusCents: wf.surplus,
    span: {
      pess: Math.round((wf.unallocated + wf.bufferHeld) * 0.7 / 100),
      real: Math.round((wf.unallocated + wf.bufferHeld) / 100),
      opt: Math.round((wf.unallocated + wf.bufferHeld) * 1.35 / 100),
      unit: "EUR/Mo",
    },
  };
}

export const wealthPceCartridge: OracleCartridge<WealthState> = {
  id: "wealth-pce",
  name: "PCE-Neon Cashflow & Strategy Oracle",
  shortName: "PCE-Wealth",
  tagline: "pce-neon Waterfall + Spannen-BFS (pess/real/opt) + 30-Tage-Realtest",
  presets: [
    {
      id: "debt-freedom",
      title: "Schulden-Tilgung & +950 €/Mo Ziel",
      subtitle: "Avalanche Waterfall mit 2.800 € Restschuld & 8 h/Woche",
      payload: { monthlyIncomeEur: 2400, fixedCostsEur: 1550, debtBalanceEur: 2800, targetFreeCashflowEur: 950, maxLossEur: 300 },
    },
    {
      id: "tight-gap",
      title: "Fixkosten-Unterdeckung (Stresstest)",
      subtitle: "Erkennt negative Liquidität bevor Risiko-Hebel gewählt wird",
      payload: { monthlyIncomeEur: 1300, fixedCostsEur: 1450, debtBalanceEur: 2000, targetFreeCashflowEur: 600, maxLossEur: 100 },
    },
    {
      id: "creator-scale",
      title: "Schuldenfrei → Micro-SaaS Skalierung",
      subtitle: "Vergleicht Preiserhöhung vs. Eitelkeits-Reichweite",
      payload: { monthlyIncomeEur: 3100, fixedCostsEur: 1600, debtBalanceEur: 0, targetFreeCashflowEur: 1900, maxLossEur: 400 },
    },
    {
      id: "freelance-buffer",
      title: "Freelancer 3-Monats-Notgroschen (+1.400 €/Mo)",
      subtitle: "Abo-Schnitt + 15 % Tagessatz-Anpassung ohne Fremdkapital",
      payload: { monthlyIncomeEur: 2800, fixedCostsEur: 1650, debtBalanceEur: 900, targetFreeCashflowEur: 1400, maxLossEur: 250 },
    },
    {
      id: "studio-release",
      title: "Indie-Studio Katalog-Hebel (+1.200 €/Mo)",
      subtitle: "Kombiniert Fixkosten-Disziplin mit 30-Tage-Produktlaunch",
      payload: { monthlyIncomeEur: 2200, fixedCostsEur: 1350, debtBalanceEur: 0, targetFreeCashflowEur: 1200, maxLossEur: 350 },
    },
    {
      id: "zero-buffer-trap",
      title: "Null-Puffer Produktlaunch (Risiko-Falle)",
      subtitle: "Zeigt warum Launch unter 150 € Reserve gestoppt wird",
      payload: { monthlyIncomeEur: 1900, fixedCostsEur: 1820, debtBalanceEur: 1500, targetFreeCashflowEur: 900, maxLossEur: 80 },
    },
  ],
  calibrations: [
    { id: "cal-debt", label: "Standard-Waterfall erreicht schuldenfreies Ziel", expectedFound: true, payload: { monthlyIncomeEur: 2400, fixedCostsEur: 1550, debtBalanceEur: 2800, targetFreeCashflowEur: 950, maxLossEur: 300 } },
    { id: "cal-gap", label: "Unterdeckung verhindert ungedeckten Hebel als Falle", expectedFound: false, expectedTrapCountMin: 1, payload: { monthlyIncomeEur: 1200, fixedCostsEur: 1500, debtBalanceEur: 3000, targetFreeCashflowEur: 800, maxLossEur: 100 } },
    { id: "cal-decoy", label: "Vanity-Reichweite ohne Cashflow als Köder markiert", expectedFound: true, expectedDecoyCountMin: 1, payload: { monthlyIncomeEur: 3100, fixedCostsEur: 1600, debtBalanceEur: 0, targetFreeCashflowEur: 1850, maxLossEur: 400 } },
    { id: "cal-free", label: "Freelancer-Szenario erreicht +1.400 €/Mo Zielpfad", expectedFound: true, payload: { monthlyIncomeEur: 2800, fixedCostsEur: 1650, debtBalanceEur: 900, targetFreeCashflowEur: 1400, maxLossEur: 250 } },
    { id: "cal-studio", label: "Indie-Studio erreicht +1.200 €/Mo ohne Verschuldung", expectedFound: true, payload: { monthlyIncomeEur: 2200, fixedCostsEur: 1350, debtBalanceEur: 0, targetFreeCashflowEur: 1200, maxLossEur: 350 } },
    { id: "cal-zbuf", label: "Unter-150-EUR-Reserve meldet Launch-Falle", expectedFound: true, expectedTrapCountMin: 1, payload: { monthlyIncomeEur: 1900, fixedCostsEur: 1400, debtBalanceEur: 0, targetFreeCashflowEur: 750, maxLossEur: 80 } },
  ],
  buildGoalContract(payload): GoalSignalContract {
    const sc = parseScenario(payload);
    return {
      goalSummary: `Erreiche ${sc.targetFreeCashflowEur} €/Monat freien Cashflow bei 0 Restschuld und max. ${sc.maxLossEur} € Verlustrisiko`,
      hardSignalDescription: `debtBalance == 0 && netFreeCashflow >= ${sc.targetFreeCashflowEur} EUR/Mo`,
      writableScope: "local-vault",
      maxNodes: 600,
      maxDepth: 7,
      maxLossRiskEur: sc.maxLossEur,
      counterProbeAction: "Kleinstes 30-Tage-Realexperiment: 15 % Preistest an 5 Bestandskunden oder 1 Tool-Abo kündigen",
      abortCriterion: `Sofort-Abbruch falls Verlust > ${sc.maxLossEur} € oder Fixkosten-Lücke > 0 €`,
    };
  },
  createAdapter(payload): OracleAdapter<WealthState, string> {
    const sc = parseScenario(payload);
    const targetCents = sc.targetFreeCashflowEur * 100;
    const maxLossCents = sc.maxLossEur * 100;

    return {
      initial: {
        month: 0,
        cashReserveCents: maxLossCents,
        incomeCents: sc.monthlyIncomeEur * 100,
        fixedCents: sc.fixedCostsEur * 100,
        debtBalanceCents: sc.debtBalanceEur * 100,
        aprBps: Math.round(sc.debtAprPct * 100),
        minPayCents: sc.debtMinEur * 100,
        hoursRemaining: sc.weeklyHours,
        netMonthlySurplusCents: (sc.monthlyIncomeEur - sc.fixedCostsEur) * 100,
        strategy: sc.strategy,
        span: { pess: 0, real: sc.monthlyIncomeEur - sc.fixedCostsEur, opt: 0, unit: "EUR/Mo" },
      },
      actions: () => [
        "cut-comfort-subs(-120EUR)",
        "avalanche-waterfall-month",
        "raise-offer-price(+15%)",
        "launch-30d-micro-product",
        "unhedged-leverage-bet",
        "vanity-social-ads-campaign",
      ],
      step: (s, action) => {
        if (action === "unhedged-leverage-bet") {
          return { state: s, trap: "Hebel ohne Verlustgrenze (übersteigt MaxLoss-Limit)" };
        }
        if (action === "vanity-social-ads-campaign") {
          return {
            state: simulateMonth(s, 0.01, 5000, 8000),
            decoy: "Reichweite/Umsatz steigt leicht, aber Netto-Cashflow sinkt durch Ad-Spend",
          };
        }

        let next = s;
        if (action === "cut-comfort-subs(-120EUR)") {
          next = simulateMonth(s, 0, -12000, 0);
        } else if (action === "avalanche-waterfall-month") {
          next = simulateMonth(s, 0.02, 0, 0);
        } else if (action === "raise-offer-price(+15%)") {
          next = simulateMonth(s, 0.14, 0, 0);
        } else if (action === "launch-30d-micro-product") {
          if (s.cashReserveCents < 15000) {
            return { state: s, trap: "Puffer unter 150 € – Produktlaunch reißt Verlustgrenze" };
          }
          next = simulateMonth(s, 0.18, 2000, 10000);
        }

        if (next.incomeCents < next.fixedCents) {
          return {
            state: next,
            trap: `Fixkosten-Unterdeckung (${Math.round((next.fixedCents - next.incomeCents) / 100)} € Lücke)`,
          };
        }
        if (next.cashReserveCents < 0) {
          return { state: next, trap: "Liquiditäts-Puffer aufgebraucht" };
        }

        const freeSurplus = next.incomeCents - next.fixedCents;
        if (next.debtBalanceCents === 0 && freeSurplus >= targetCents) {
          return {
            state: next,
            goal: true,
            score: Math.round(freeSurplus / 100),
            span: next.span,
            note: `Schuldenfrei in ${next.month} Mo · Netto +${Math.round(freeSurplus / 100)} €/Mo (Spanne ${next.span.pess}/${next.span.real}/${next.span.opt})`,
          };
        }

        return {
          state: next,
          span: next.span,
          note: `Mo ${next.month}: Restschuld ${Math.round(next.debtBalanceCents / 100)} € · Überschuss ${Math.round(freeSurplus / 100)} €`,
        };
      },
      key: (s) =>
        `${s.month}:${Math.round(s.incomeCents / 5000)}:${Math.round(s.fixedCents / 5000)}:${Math.round(s.debtBalanceCents / 10000)}`,
    };
  },
};
