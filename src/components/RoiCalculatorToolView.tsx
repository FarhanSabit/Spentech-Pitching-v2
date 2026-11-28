import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  Calculator,
  Check,
  Crosshair,
  DollarSign,
  Download,
  Percent,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useStack } from '../store/StackContext';
import { POST_MONEY_CAP_K, SAFE_DISCOUNT_PCT } from './InvestorRoiCalculator';

type ChartDisplayMode = 'stacked' | 'grouped' | 'moic';

interface RoiPreset {
  id: string;
  label: string;
  subtitle: string;
  investmentUsd: number;
  annualGrowthRatePct: number;
  horizonYears: number;
  exitMultiple: number;
}

const ROI_PRESETS: RoiPreset[] = [
  {
    id: 'angel-conservative',
    label: 'Angel Base ($50K)',
    subtitle: '28% CAGR · 5-Yr Horizon',
    investmentUsd: 50000,
    annualGrowthRatePct: 28,
    horizonYears: 5,
    exitMultiple: 10,
  },
  {
    id: 'syndicate-balanced',
    label: 'Syndicate ($100K)',
    subtitle: '35% CAGR · 5-Yr Horizon',
    investmentUsd: 100000,
    annualGrowthRatePct: 35,
    horizonYears: 5,
    exitMultiple: 10,
  },
  {
    id: 'colead-growth',
    label: 'Co-Lead ($250K)',
    subtitle: '42% CAGR · 5-Yr Horizon',
    investmentUsd: 250000,
    annualGrowthRatePct: 42,
    horizonYears: 5,
    exitMultiple: 12,
  },
  {
    id: 'full-safe-lead',
    label: 'Full SAFE Lead ($500K)',
    subtitle: '48% CAGR · 5-Yr Horizon',
    investmentUsd: 500000,
    annualGrowthRatePct: 48,
    horizonYears: 5,
    exitMultiple: 12,
  },
];

export interface YearlyRoiBarPoint {
  yearNumber: number;
  fiscalYear: string;
  yearLabel: string;
  principalUsd: number;
  projectedGainUsd: number;
  totalValueUsd: number;
  conservativeTotalUsd: number;
  upsideTotalUsd: number;
  annualReturnUsd: number;
  cumulativeRoiPct: number;
  moic: number;
  impliedSafeStakePct: number;
  impliedEnterpriseValueUsd: number;
  // Break-even overlay fields
  breakEvenThresholdUsd: number;
  netPositionVsBreakEvenUsd: number;
  capitalRecoveryPct: number;
  isBreakEvenCrossoverYear: boolean;
  isPostBreakEven: boolean;
}

function formatCurrencyUsd(amount: number, compact = false): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (compact) {
    if (abs >= 1_000_000) {
      return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    }
    if (abs >= 1_000) {
      return `${sign}$${(abs / 1_000).toFixed(1)}K`;
    }
  }
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

export interface RoiCalculatorToolViewProps {
  embedded?: boolean;
  onNavigateToFullFinancials?: () => void;
}

export function RoiCalculatorToolView({
  embedded = false,
  onNavigateToFullFinancials,
}: RoiCalculatorToolViewProps) {
  const {
    theme,
    investorCalculatorState,
    updateInvestorCalculatorState,
    setActiveTab,
    openContactModal,
  } = useStack();
  const isDark = theme === 'dark';

  // Local interactive parameters synced with investor defaults
  const [investmentUsd, setInvestmentUsd] = useState<number>(() =>
    Math.max(10000, (investorCalculatorState.investmentK || 250) * 1000),
  );
  const [annualGrowthRatePct, setAnnualGrowthRatePct] = useState<number>(35);
  const [horizonYears, setHorizonYears] = useState<number>(() =>
    Math.max(1, Math.min(10, investorCalculatorState.horizonYears || 5)),
  );
  const [exitBonusMultiple, setExitBonusMultiple] = useState<number>(
    () => investorCalculatorState.exitMultiple || 10,
  );
  const [dilutionPct, setDilutionPct] = useState<number>(
    () => investorCalculatorState.dilutionPct || 0,
  );
  const [hurdleRatePct, setHurdleRatePct] = useState<number>(8);
  const [showBreakEvenOverlay, setShowBreakEvenOverlay] = useState<boolean>(true);
  const [chartMode, setChartMode] = useState<ChartDisplayMode>('stacked');
  const [showScenarioComparison, setShowScenarioComparison] = useState<boolean>(true);
  const [csvExported, setCsvExported] = useState<boolean>(false);

  const handleInvestmentChange = (nextUsd: number) => {
    const clamped = Math.max(10000, Math.min(2000000, Math.round(nextUsd)));
    setInvestmentUsd(clamped);
    const inK = Math.round(clamped / 1000);
    if (inK >= 25 && inK <= 500) {
      updateInvestorCalculatorState({ investmentK: inK });
    }
  };

  const handleHorizonChange = (nextYears: number) => {
    const clamped = Math.max(1, Math.min(10, Math.round(nextYears)));
    setHorizonYears(clamped);
    if (clamped <= 5) {
      updateInvestorCalculatorState({ horizonYears: clamped });
    }
  };

  const handleApplyPreset = (preset: RoiPreset) => {
    handleInvestmentChange(preset.investmentUsd);
    setAnnualGrowthRatePct(preset.annualGrowthRatePct);
    handleHorizonChange(preset.horizonYears);
    setExitBonusMultiple(preset.exitMultiple);
    updateInvestorCalculatorState({ exitMultiple: preset.exitMultiple });
  };

  const handleResetDefaults = () => {
    handleInvestmentChange(250000);
    setAnnualGrowthRatePct(35);
    handleHorizonChange(5);
    setExitBonusMultiple(10);
    setDilutionPct(0);
    setHurdleRatePct(8);
    setShowBreakEvenOverlay(true);
    setChartMode('stacked');
    setShowScenarioComparison(true);
    updateInvestorCalculatorState({
      investmentK: 250,
      horizonYears: 5,
      exitMultiple: 10,
      dilutionPct: 0,
    });
  };

  // Compute dynamic year-by-year projection series + Break-Even trajectory for the Recharts ComposedChart
  const {
    projectionSeries,
    breakEvenCrossoverPoint,
    interpolatedBreakEvenYears,
    interpolatedBreakEvenMonths,
  } = useMemo(() => {
    const points: YearlyRoiBarPoint[] = [];
    const baseRate = annualGrowthRatePct / 100;
    const conservativeRate = Math.max(0.05, baseRate * 0.72);
    const upsideRate = baseRate * 1.28;
    const dilutionFactor = 1 - dilutionPct / 100;
    const exitMultiplierBoost = 1 + (exitBonusMultiple - 10) * 0.035;
    const hurdleRate = hurdleRatePct / 100;

    const preDilutionSafePct = Math.min(
      25,
      (investmentUsd / (POST_MONEY_CAP_K * 1000)) * 100,
    );
    const effectiveSafePct = Number((preDilutionSafePct * dilutionFactor).toFixed(2));

    let prevTotal = investmentUsd;
    let crossoverFound = false;
    let crossoverPoint: YearlyRoiBarPoint | null = null;
    let exactBreakEvenYears: number | null = null;

    for (let yr = 1; yr <= horizonYears; yr += 1) {
      const fiscalYear = `FY${2026 + yr}`;
      const compoundFactor = Math.pow(1 + baseRate, yr);
      const adjustedCompound =
        yr === horizonYears
          ? compoundFactor * Math.max(0.8, exitMultiplierBoost) * dilutionFactor
          : compoundFactor * dilutionFactor;

      const totalValueUsd = Math.round(investmentUsd * Math.max(0.55, adjustedCompound));
      const projectedGainUsd = Math.max(0, totalValueUsd - investmentUsd);
      const annualReturnUsd = Math.round(totalValueUsd - prevTotal);
      prevTotal = totalValueUsd;

      const conservativeTotalUsd = Math.round(
        investmentUsd * Math.pow(1 + conservativeRate, yr) * dilutionFactor,
      );
      const upsideTotalUsd = Math.round(
        investmentUsd *
          Math.pow(1 + upsideRate, yr) *
          (yr === horizonYears ? Math.max(1, exitMultiplierBoost) : 1) *
          dilutionFactor,
      );

      // Break-Even Hurdle Threshold: Initial Principal + Opportunity Cost / Deployment Setup Recovery Curve
      // Starts at 1.0x principal + initial deployment overhead and compounds at the investor's hurdle rate
      const setupRampCostFactor = yr === 1 ? 1.18 : yr === 2 ? 1.12 : 1.06;
      const breakEvenThresholdUsd = Math.round(
        investmentUsd * Math.pow(1 + hurdleRate, yr) * setupRampCostFactor,
      );

      // Net Cumulative Gain vs. Break-Even Hurdle (crosses >= 0 at break-even point)
      const netPositionVsBreakEvenUsd = totalValueUsd - breakEvenThresholdUsd;
      // Capital Recovery % (100% = Break-even reached where Projected Gain covers Initial Principal + Hurdle)
      const capitalRecoveryPct =
        breakEvenThresholdUsd > 0
          ? Number(((totalValueUsd / breakEvenThresholdUsd) * 100).toFixed(1))
          : 100;

      const isPostBreakEven = totalValueUsd >= breakEvenThresholdUsd;
      let isBreakEvenCrossoverYear = false;

      if (isPostBreakEven && !crossoverFound) {
        crossoverFound = true;
        isBreakEvenCrossoverYear = true;
        const prevNet =
          points.length > 0
            ? points[points.length - 1].netPositionVsBreakEvenUsd
            : -investmentUsd * 0.25;
        const span = netPositionVsBreakEvenUsd - prevNet;
        const fraction = span > 0 ? Math.max(0.1, Math.min(0.95, Math.abs(prevNet) / span)) : 0.5;
        exactBreakEvenYears = Number(((yr - 1) + fraction).toFixed(1));
      }

      const cumulativeRoiPct =
        investmentUsd > 0
          ? Number((((totalValueUsd - investmentUsd) / investmentUsd) * 100).toFixed(1))
          : 0;
      const moic =
        investmentUsd > 0 ? Number((totalValueUsd / investmentUsd).toFixed(2)) : 1;

      const impliedEnterpriseValueUsd =
        effectiveSafePct > 0
          ? Math.round(totalValueUsd / (effectiveSafePct / 100))
          : totalValueUsd * 10;

      const point: YearlyRoiBarPoint = {
        yearNumber: yr,
        fiscalYear,
        yearLabel: `Year ${yr} (${fiscalYear})`,
        principalUsd: investmentUsd,
        projectedGainUsd,
        totalValueUsd,
        conservativeTotalUsd,
        upsideTotalUsd,
        annualReturnUsd,
        cumulativeRoiPct,
        moic,
        impliedSafeStakePct: effectiveSafePct,
        impliedEnterpriseValueUsd,
        breakEvenThresholdUsd,
        netPositionVsBreakEvenUsd,
        capitalRecoveryPct,
        isBreakEvenCrossoverYear,
        isPostBreakEven,
      };

      if (isBreakEvenCrossoverYear) {
        crossoverPoint = point;
      }

      points.push(point);
    }

    const months =
      exactBreakEvenYears !== null ? Math.max(2, Math.round(exactBreakEvenYears * 12)) : null;

    return {
      projectionSeries: points,
      breakEvenCrossoverPoint: crossoverPoint,
      interpolatedBreakEvenYears: exactBreakEvenYears,
      interpolatedBreakEvenMonths: months,
    };
  }, [
    investmentUsd,
    annualGrowthRatePct,
    horizonYears,
    exitBonusMultiple,
    dilutionPct,
    hurdleRatePct,
  ]);

  const terminalPoint =
    projectionSeries[projectionSeries.length - 1] ?? projectionSeries[0];

  const effectiveCagrPct = useMemo(() => {
    if (!terminalPoint || investmentUsd <= 0 || horizonYears <= 0) return 0;
    return Number(
      ((Math.pow(terminalPoint.totalValueUsd / investmentUsd, 1 / horizonYears) - 1) * 100).toFixed(
        1,
      ),
    );
  }, [terminalPoint, investmentUsd, horizonYears]);

  const handleExportCsv = () => {
    const headers = [
      'Year',
      'Fiscal Year',
      'Initial Investment (USD)',
      'Projected Net Gain (USD)',
      'Total Projected Value (USD)',
      'Break-Even Threshold (USD)',
      'Net Surplus vs Break-Even (USD)',
      'Break-Even Recovery (%)',
      'Conservative Case (USD)',
      'Upside Case (USD)',
      'Cumulative ROI (%)',
      'Return Multiple (MOIC)',
      'Implied SAFE Stake (%)',
    ];
    const rows = projectionSeries.map((row) => [
      `Year ${row.yearNumber}`,
      row.fiscalYear,
      row.principalUsd,
      row.projectedGainUsd,
      row.totalValueUsd,
      row.breakEvenThresholdUsd,
      row.netPositionVsBreakEvenUsd,
      `${row.capitalRecoveryPct}%`,
      row.conservativeTotalUsd,
      row.upsideTotalUsd,
      `${row.cumulativeRoiPct}%`,
      `${row.moic}x`,
      `${row.impliedSafeStakePct}%`,
    ]);
    const csvContent = [headers, ...rows]
      .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `spenta-investor-roi-projection-${horizonYears}yr.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setCsvExported(true);
    window.setTimeout(() => setCsvExported(false), 2200);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl border border-[#E4DFD6] dark:border-[#232B4A] bg-white dark:bg-[#141A32] p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#1C6E46] dark:text-[#6FCB9F] font-semibold">
            <Calculator className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>
              INTERACTIVE INVESTOR RETURN SIMULATOR · ${POST_MONEY_CAP_K / 1000}M SAFE CAP ·{' '}
              {SAFE_DISCOUNT_PCT}% DISCOUNT
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#16213A] dark:text-[#E7EBF5] tracking-tight mt-1">
            ROI Calculator — Projected Investment, Growth Rate &amp; Break-Even Horizon Modeler
          </h1>
          <p className="text-xs sm:text-sm text-[#4A5568] dark:text-[#A4ADC6] mt-1 max-w-3xl">
            Input your projected investment amount, expected annual compound growth rate (CAGR),
            and exit time horizon to dynamically visualize year-by-year capital appreciation,
            secondary break-even point line overlays, and return multiples (MOIC).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start xl:self-auto shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#1C6E46]/40 dark:border-[#6FCB9F]/40 bg-[#1C6E46]/10 dark:bg-[#6FCB9F]/15 text-[#1C6E46] dark:text-[#6FCB9F] hover:bg-[#1C6E46]/20 text-xs font-bold transition-colors cursor-pointer"
          >
            {csvExported ? (
              <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
            ) : (
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
            <span>{csvExported ? 'CSV Exported' : 'Export Schedule CSV'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E4DFD6] dark:border-[#232B4A] bg-[#FAF8F4] dark:bg-[#0F1529] hover:border-[#1F3863] dark:hover:border-[#8FA6E8] text-xs font-semibold text-[#16213A] dark:text-[#E7EBF5] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Reset Defaults</span>
          </button>

          {!embedded && (
            <button
              type="button"
              onClick={() => {
                if (onNavigateToFullFinancials) {
                  onNavigateToFullFinancials();
                } else {
                  setActiveTab('Financials');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F3863] hover:bg-[#16294B] dark:bg-[#8FA6E8] dark:hover:bg-[#7B95E2] text-white dark:text-[#0B1020] text-xs font-bold transition-colors cursor-pointer"
            >
              <span>5-Year P&amp;L Model</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </section>

      {/* Quick Allocation & Growth Presets */}
      <section
        aria-label="Quick Investor Allocation Presets"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {ROI_PRESETS.map((preset) => {
          const isSelected =
            investmentUsd === preset.investmentUsd &&
            annualGrowthRatePct === preset.annualGrowthRatePct &&
            horizonYears === preset.horizonYears;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset)}
              aria-pressed={isSelected}
              className={`rounded-xl p-3.5 text-left border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                isSelected
                  ? 'bg-[#1F3863] text-white border-[#1F3863] dark:bg-[#8FA6E8] dark:text-[#0B1020] dark:border-[#8FA6E8] shadow-sm'
                  : 'bg-white dark:bg-[#141A32] border-[#E4DFD6] dark:border-[#232B4A] text-[#16213A] dark:text-[#E7EBF5] hover:border-[#1C6E46] dark:hover:border-[#6FCB9F]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-extrabold tracking-tight truncate">
                  {preset.label}
                </div>
                <div
                  className={`text-[11px] font-mono mt-0.5 truncate ${
                    isSelected
                      ? 'text-[#C6D2EE] dark:text-[#1E293B]'
                      : 'text-[#5F6576] dark:text-[#8E96B0]'
                  }`}
                >
                  {preset.subtitle}
                </div>
              </div>
              <Sparkles
                className={`w-4 h-4 shrink-0 ${
                  isSelected
                    ? 'text-[#A7E6C6] dark:text-[#0F5132]'
                    : 'text-[#1C6E46] dark:text-[#6FCB9F]'
                }`}
                strokeWidth={1.75}
              />
            </button>
          );
        })}
      </section>

      {/* Main Workspace Split: Left Input Parameters | Right Recharts Dynamic Bar + Break-Even Line Overlay Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Investor Inputs (Investment Amount, Growth Rate, Time Horizon, Break-Even Hurdle & Valuation Sensitivity) */}
        <section
          aria-label="ROI Calculator Input Parameters"
          className="lg:col-span-5 rounded-2xl border border-[#E4DFD6] dark:border-[#232B4A] bg-white dark:bg-[#141A32] p-5 space-y-5 flex flex-col justify-between"
        >
          <div className="space-y-5">
            <div className="border-b border-[#E4DFD6] dark:border-[#232B4A] pb-3">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[#1C6E46] dark:text-[#6FCB9F] font-semibold">
                Step 1 · Configure Investment Parameters
              </div>
              <h2 className="text-base font-extrabold text-[#16213A] dark:text-[#E7EBF5] mt-0.5">
                Capital Allocation &amp; Growth Inputs
              </h2>
            </div>

            {/* 1. Projected Investment Amount */}
            <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0F1529] border border-[#E4DFD6] dark:border-[#232B4A] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="roi-calc-investment-input"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16213A] dark:text-[#E7EBF5]"
                >
                  <DollarSign className="w-3.5 h-3.5 text-[#1C6E46] dark:text-[#6FCB9F]" />
                  <span>Projected Investment Amount (USD)</span>
                </label>
                <span className="font-mono text-sm font-extrabold text-[#1C6E46] dark:text-[#6FCB9F] tabular-nums">
                  {formatCurrencyUsd(investmentUsd)}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#5F6576] dark:text-[#8E96B0]">
                    $
                  </span>
                  <input
                    id="roi-calc-investment-input"
                    type="number"
                    min={10000}
                    max={2000000}
                    step={5000}
                    value={investmentUsd}
                    onChange={(e) => handleInvestmentChange(Number(e.target.value) || 10000)}
                    aria-label="Projected Investment Amount in USD"
                    className="w-full rounded-lg bg-white dark:bg-[#141A32] border border-[#E4DFD6] dark:border-[#232B4A] pl-7 pr-3 py-2 font-mono text-sm font-bold text-[#16213A] dark:text-[#E7EBF5] focus:outline-none focus:border-[#1C6E46] dark:focus:border-[#6FCB9F] tabular-nums"
                  />
                </div>
                <div className="text-[11px] font-mono text-[#5F6576] dark:text-[#8E96B0] shrink-0">
                  Stake:{' '}
                  <strong className="text-[#16213A] dark:text-[#E7EBF5]">
                    {terminalPoint?.impliedSafeStakePct}%
                  </strong>
                </div>
              </div>

              <input
                type="range"
                min={10000}
                max={1000000}
                step={10000}
                value={Math.min(1000000, investmentUsd)}
                onChange={(e) => handleInvestmentChange(Number(e.target.value))}
                aria-label="Projected Investment Amount Slider"
                className="w-full spenta-slider"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#5F6576] dark:text-[#8E96B0] tabular-nums">
                <span>$10K</span>
                <span>$100K</span>
                <span>$250K</span>
                <span className="font-bold text-[#1C6E46] dark:text-[#6FCB9F]">$500K SAFE</span>
                <span>$1.0M</span>
              </div>
            </div>

            {/* 2. Projected Annual Growth Rate (CAGR %) */}
            <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0F1529] border border-[#E4DFD6] dark:border-[#232B4A] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="roi-calc-growth-input"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16213A] dark:text-[#E7EBF5]"
                >
                  <Percent className="w-3.5 h-3.5 text-[#1F3863] dark:text-[#8FA6E8]" />
                  <span>Projected Annual Growth Rate (CAGR)</span>
                </label>
                <span className="font-mono text-sm font-extrabold text-[#1F3863] dark:text-[#8FA6E8] tabular-nums">
                  {annualGrowthRatePct.toFixed(1)}% / yr
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="roi-calc-growth-input"
                  type="number"
                  min={5}
                  max={100}
                  step={1}
                  value={annualGrowthRatePct}
                  onChange={(e) =>
                    setAnnualGrowthRatePct(
                      Math.max(5, Math.min(100, Number(e.target.value) || 5)),
                    )
                  }
                  aria-label="Projected Annual Growth Rate Percentage"
                  className="w-28 rounded-lg bg-white dark:bg-[#141A32] border border-[#E4DFD6] dark:border-[#232B4A] px-3 py-1.5 font-mono text-sm font-bold text-[#16213A] dark:text-[#E7EBF5] focus:outline-none focus:border-[#1F3863] dark:focus:border-[#8FA6E8] tabular-nums"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[20, 28, 35, 48, 65].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setAnnualGrowthRatePct(pct)}
                      className={`px-2 py-1 rounded-md font-mono text-[11px] font-semibold border transition-colors cursor-pointer ${
                        annualGrowthRatePct === pct
                          ? 'bg-[#1F3863] text-white border-[#1F3863] dark:bg-[#8FA6E8] dark:text-[#0B1020]'
                          : 'bg-white dark:bg-[#141A32] text-[#4A5568] dark:text-[#C8D0E4] border-[#E4DFD6] dark:border-[#232B4A] hover:border-[#1F3863]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="range"
                min={5}
                max={100}
                step={1}
                value={annualGrowthRatePct}
                onChange={(e) => setAnnualGrowthRatePct(Number(e.target.value))}
                aria-label="Annual Growth Rate Slider"
                className="w-full spenta-slider"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#5F6576] dark:text-[#8E96B0] tabular-nums">
                <span>5% Floor</span>
                <span>25% Conservative</span>
                <span className="font-bold text-[#1C6E46] dark:text-[#6FCB9F]">35% Target</span>
                <span>60% High</span>
                <span>100%</span>
              </div>
            </div>

            {/* 3. Investment Time Horizon (Years) */}
            <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0F1529] border border-[#E4DFD6] dark:border-[#232B4A] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="roi-calc-horizon-slider"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16213A] dark:text-[#E7EBF5]"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-[#1C6E46] dark:text-[#6FCB9F]" />
                  <span>Investment Time Horizon</span>
                </label>
                <span className="font-mono text-sm font-extrabold text-[#1C6E46] dark:text-[#6FCB9F] tabular-nums">
                  {horizonYears} {horizonYears === 1 ? 'Year' : 'Years'} (FY2027–{terminalPoint?.fiscalYear})
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 5, 7].map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => handleHorizonChange(yr)}
                    className={`py-1.5 rounded-lg font-mono text-xs font-bold border transition-colors cursor-pointer ${
                      horizonYears === yr
                        ? 'bg-[#1C6E46] text-white border-[#1C6E46] dark:bg-[#6FCB9F] dark:text-[#0B1020]'
                        : 'bg-white dark:bg-[#141A32] text-[#16213A] dark:text-[#E7EBF5] border-[#E4DFD6] dark:border-[#232B4A] hover:border-[#1C6E46]'
                    }`}
                  >
                    {yr}Y
                  </button>
                ))}
              </div>

              <input
                id="roi-calc-horizon-slider"
                type="range"
                min={1}
                max={10}
                step={1}
                value={horizonYears}
                onChange={(e) => handleHorizonChange(Number(e.target.value))}
                aria-label="Time Horizon in Years"
                className="w-full spenta-slider"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#5F6576] dark:text-[#8E96B0] tabular-nums">
                <span>1 Yr</span>
                <span>3 Yrs</span>
                <span className="font-bold text-[#1C6E46] dark:text-[#6FCB9F]">5 Yrs (FY31)</span>
                <span>7 Yrs</span>
                <span>10 Yrs</span>
              </div>
            </div>

            {/* 4. Valuation Multiple, Dilution & Break-Even Hurdle Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0F1529] border border-[#E4DFD6] dark:border-[#232B4A] p-3">
                <div className="flex justify-between text-[10px] font-mono text-[#5F6576] dark:text-[#8E96B0] mb-1.5 tabular-nums">
                  <span>Exit Multiple</span>
                  <strong className="text-[#16213A] dark:text-[#E7EBF5]">
                    {exitBonusMultiple.toFixed(1)}×
                  </strong>
                </div>
                <input
                  type="range"
                  min={6}
                  max={18}
                  step={0.5}
                  value={exitBonusMultiple}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setExitBonusMultiple(val);
                    updateInvestorCalculatorState({ exitMultiple: val });
                  }}
                  aria-label="Exit Enterprise Value Multiple"
                  className="w-full spenta-slider"
                />
              </div>

              <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0F1529] border border-[#E4DFD6] dark:border-[#232B4A] p-3">
                <div className="flex justify-between text-[10px] font-mono text-[#5F6576] dark:text-[#8E96B0] mb-1.5 tabular-nums">
                  <span>Dilution</span>
                  <strong className="text-[#16213A] dark:text-[#E7EBF5]">{dilutionPct}%</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={5}
                  value={dilutionPct}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setDilutionPct(val);
                    updateInvestorCalculatorState({ dilutionPct: val });
                  }}
                  aria-label="Follow-on Dilution Percentage"
                  className="w-full spenta-slider"
                />
              </div>

              <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0F1529] border border-[#8A5C10]/35 dark:border-[#F5C57B]/35 p-3">
                <div className="flex justify-between text-[10px] font-mono text-[#8A5C10] dark:text-[#F5C57B] mb-1.5 tabular-nums">
                  <span>Hurdle Rate</span>
                  <strong className="text-[#16213A] dark:text-[#E7EBF5]">{hurdleRatePct}%/yr</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={1}
                  value={hurdleRatePct}
                  onChange={(e) => setHurdleRatePct(Number(e.target.value))}
                  aria-label="Break-Even Hurdle Rate Percentage"
                  className="w-full spenta-slider"
                />
              </div>
            </div>
          </div>

          {/* CTA Footer inside Input Card */}
          <div className="pt-4 border-t border-[#E4DFD6] dark:border-[#232B4A] flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-[#5F6576] dark:text-[#8E96B0]">
              Effective CAGR:{' '}
              <strong className="text-[#1C6E46] dark:text-[#6FCB9F]">{effectiveCagrPct}%</strong>
            </span>
            <button
              type="button"
              onClick={() =>
                openContactModal(
                  `ROI Calculator Allocation Inquiry (${formatCurrencyUsd(investmentUsd)} · ${horizonYears}Y @ ${annualGrowthRatePct}% CAGR)`,
                )
              }
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C6E46] dark:text-[#6FCB9F] hover:underline cursor-pointer"
            >
              <span>Lock SAFE Allocation Terms</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Right Column: KPI Summary Strip + Dynamic Recharts Bar & Break-Even Line Overlay Chart */}
        <section
          aria-label="Projected Returns & Break-Even Visualization"
          className="lg:col-span-7 rounded-2xl border border-[#E4DFD6] dark:border-[#232B4A] bg-white dark:bg-[#141A32] p-5 space-y-5 flex flex-col justify-between"
        >
          {/* 4 Live Outcome KPI Cards (including Break-Even Point Milestone) */}
          {terminalPoint && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl p-3.5 bg-[#1F3863] dark:bg-[#0F1529] text-white border border-[#1F3863] dark:border-[#6FCB9F]/40">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#A7E6C6] dark:text-[#6FCB9F]">
                  Total Value ({terminalPoint.fiscalYear})
                </div>
                <div className="font-mono text-xl sm:text-2xl font-extrabold mt-1 tabular-nums">
                  {formatCurrencyUsd(terminalPoint.totalValueUsd, true)}
                </div>
                <div className="text-[11px] font-mono text-[#C6D2EE] dark:text-[#8E96B0] mt-0.5 tabular-nums">
                  Basis: {formatCurrencyUsd(investmentUsd, true)}
                </div>
              </div>

              <div className="rounded-xl p-3.5 bg-[#1C6E46]/[0.07] dark:bg-[#6FCB9F]/[0.09] border border-[#1C6E46]/35 dark:border-[#6FCB9F]/35">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#1C6E46] dark:text-[#6FCB9F]">
                  Projected Net Profit
                </div>
                <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#1C6E46] dark:text-[#6FCB9F] mt-1 tabular-nums">
                  +{formatCurrencyUsd(terminalPoint.projectedGainUsd, true)}
                </div>
                <div className="text-[11px] font-mono text-[#4A5568] dark:text-[#A4ADC6] mt-0.5 tabular-nums">
                  +{terminalPoint.cumulativeRoiPct.toLocaleString()}% Total ROI
                </div>
              </div>

              <div className="rounded-xl p-3.5 bg-[#8A5C10]/[0.07] dark:bg-[#F5C57B]/[0.09] border border-[#8A5C10]/35 dark:border-[#F5C57B]/35">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#8A5C10] dark:text-[#F5C57B]">
                  Break-Even Point
                </div>
                <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#16213A] dark:text-[#E7EBF5] mt-1 tabular-nums">
                  {breakEvenCrossoverPoint && interpolatedBreakEvenYears !== null
                    ? `${interpolatedBreakEvenYears} Yrs`
                    : `>${horizonYears} Yrs`}
                </div>
                <div className="text-[11px] font-mono text-[#8A5C10] dark:text-[#F5C57B] mt-0.5 tabular-nums">
                  {breakEvenCrossoverPoint && interpolatedBreakEvenMonths !== null
                    ? `~${interpolatedBreakEvenMonths} mos (${breakEvenCrossoverPoint.fiscalYear})`
                    : 'Increase CAGR / Horizon'}
                </div>
              </div>

              <div className="rounded-xl p-3.5 bg-[#FAF8F4] dark:bg-[#0F1529] border border-[#E4DFD6] dark:border-[#232B4A]">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#5F6576] dark:text-[#8E96B0]">
                  Return Multiple (MOIC)
                </div>
                <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#16213A] dark:text-[#E7EBF5] mt-1 tabular-nums">
                  {terminalPoint.moic.toFixed(2)}×
                </div>
                <div className="text-[11px] font-mono text-[#5F6576] dark:text-[#8E96B0] mt-0.5 tabular-nums">
                  {terminalPoint.capitalRecoveryPct}% of Hurdle
                </div>
              </div>
            </div>
          )}

          {/* Chart Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-[#E4DFD6] dark:border-[#232B4A]">
            <div className="inline-flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#1C6E46] dark:text-[#6FCB9F]" strokeWidth={1.75} />
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#16213A] dark:text-[#E7EBF5]">
                  Dynamic Return Trajectory &amp; Break-Even Point Overlay ({horizonYears}-Year Horizon)
                </h3>
                <p className="text-[11px] font-mono text-[#5F6576] dark:text-[#8E96B0]">
                  {chartMode === 'stacked'
                    ? 'Bars: Principal + Gain · Secondary Lines: Break-Even Threshold & Recovery %'
                    : chartMode === 'grouped'
                      ? 'Bars: Scenario Bands · Secondary Line: Break-Even Point Trajectory'
                      : 'Bars: MOIC Multiple (×) · Secondary Line: Break-Even Recovery Curve (%)'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Toggle Break-Even Line Overlay */}
              <button
                type="button"
                onClick={() => setShowBreakEvenOverlay((v) => !v)}
                aria-pressed={showBreakEvenOverlay}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  showBreakEvenOverlay
                    ? 'bg-[#8A5C10]/15 dark:bg-[#F5C57B]/18 border-[#8A5C10]/45 dark:border-[#F5C57B]/45 text-[#78350F] dark:text-[#F5C57B]'
                    : 'bg-[#FAF8F4] dark:bg-[#0F1529] border-[#E4DFD6] dark:border-[#232B4A] text-[#5F6576] dark:text-[#8E96B0]'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Break-Even Line Overlay</span>
              </button>

              <div
                role="group"
                aria-label="Bar Chart Display Mode"
                className="inline-flex rounded-lg bg-[#F2EFE9] dark:bg-[#0F1529] p-1 border border-[#E4DFD6] dark:border-[#232B4A]"
              >
                {(
                  [
                    { id: 'stacked', label: 'Principal + Gain' },
                    { id: 'grouped', label: 'Scenario Bands' },
                    { id: 'moic', label: 'MOIC (×)' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChartMode(tab.id)}
                    aria-pressed={chartMode === tab.id}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      chartMode === tab.id
                        ? 'bg-[#1F3863] text-white dark:bg-[#8FA6E8] dark:text-[#0B1020]'
                        : 'text-[#5F6576] dark:text-[#8E96B0] hover:text-[#16213A] dark:hover:text-[#E7EBF5]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Dynamic Recharts ComposedChart (Bar Chart + Secondary Break-Even Line Chart Overlay) */}
          <div className="h-[320px] sm:h-[350px] w-full rounded-xl bg-[#FAF8F4] dark:bg-[#0F1529] border border-[#E4DFD6] dark:border-[#232B4A] p-3.5">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={projectionSeries}
                margin={{ top: 18, right: 16, left: 4, bottom: 6 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#232B4A' : '#E4DFD6'}
                  vertical={false}
                />
                <XAxis
                  dataKey="fiscalYear"
                  tick={{
                    fontSize: 11,
                    fontFamily: 'JetBrains Mono, monospace',
                    fill: isDark ? '#8E96B0' : '#5F6576',
                  }}
                  axisLine={{ stroke: isDark ? '#232B4A' : '#E4DFD6' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tickFormatter={(val) => {
                    const num = Number(val ?? 0);
                    if (chartMode === 'moic') return `${num.toFixed(1)}×`;
                    return formatCurrencyUsd(num, true);
                  }}
                  tick={{
                    fontSize: 11,
                    fontFamily: 'JetBrains Mono, monospace',
                    fill: isDark ? '#8E96B0' : '#5F6576',
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                {showBreakEvenOverlay && (
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tickFormatter={(val) => `${Math.round(Number(val ?? 0))}%`}
                    tick={{
                      fontSize: 11,
                      fontFamily: 'JetBrains Mono, monospace',
                      fill: isDark ? '#F5C57B' : '#B45309',
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                )}
                <Tooltip
                  formatter={(value, name) => {
                    const num = Number(value ?? 0);
                    const label = String(name ?? '');
                    if (label.includes('Recovery') || label.includes('%')) {
                      return [`${num.toFixed(1)}% (100% = Break-Even)`, label];
                    }
                    if (chartMode === 'moic' || label.includes('MOIC')) {
                      return [`${num.toFixed(2)}×`, label];
                    }
                    return [formatCurrencyUsd(num), label];
                  }}
                  labelFormatter={(label) => {
                    const point = projectionSeries.find((p) => p.fiscalYear === String(label));
                    if (!point) return String(label);
                    const beStatus = point.isBreakEvenCrossoverYear
                      ? '★ BREAK-EVEN CROSSOVER REACHED'
                      : point.isPostBreakEven
                        ? `Post-Break-Even (+${formatCurrencyUsd(point.netPositionVsBreakEvenUsd, true)} surplus)`
                        : `Pre-Break-Even (${point.capitalRecoveryPct}% recovered)`;
                    return `${point.yearLabel} · ${beStatus}`;
                  }}
                  contentStyle={{
                    borderRadius: '10px',
                    backgroundColor: isDark ? '#141A32' : '#FFFFFF',
                    border: isDark ? '1px solid #232B4A' : '1px solid #E4DFD6',
                    color: isDark ? '#E7EBF5' : '#16213A',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: isDark ? '#E7EBF5' : '#16213A' }}
                />
                <Legend
                  wrapperStyle={{
                    fontSize: '11px',
                    fontFamily: 'JetBrains Mono, monospace',
                    color: isDark ? '#8E96B0' : '#5F6576',
                  }}
                />

                {/* Horizontal Principal / 1.0x Reference Line */}
                <ReferenceLine
                  yAxisId="left"
                  y={chartMode === 'moic' ? 1 : investmentUsd}
                  stroke={isDark ? '#8FA6E8' : '#1F3863'}
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  label={{
                    value:
                      chartMode === 'moic'
                        ? '1.0× Principal Basis'
                        : `Initial Principal ${formatCurrencyUsd(investmentUsd, true)}`,
                    position: 'insideTopLeft',
                    fill: isDark ? '#8FA6E8' : '#1F3863',
                    fontSize: 10,
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />

                {/* Vertical Break-Even Crossover Reference Line */}
                {showBreakEvenOverlay && breakEvenCrossoverPoint && (
                  <ReferenceLine
                    yAxisId="left"
                    x={breakEvenCrossoverPoint.fiscalYear}
                    stroke={isDark ? '#F5C57B' : '#D97706'}
                    strokeDasharray="3 3"
                    strokeWidth={1.75}
                    label={{
                      value: `Break-Even (${breakEvenCrossoverPoint.fiscalYear})`,
                      position: 'top',
                      fill: isDark ? '#F5C57B' : '#B45309',
                      fontSize: 10,
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                )}

                {chartMode === 'stacked' && (
                  <>
                    <Bar
                      yAxisId="left"
                      dataKey="principalUsd"
                      stackId="a"
                      name="Initial Investment Principal"
                      fill={isDark ? '#3B4A78' : '#1F3863'}
                      radius={[0, 0, 4, 4]}
                      maxBarSize={42}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="projectedGainUsd"
                      stackId="a"
                      name="Projected Compound Gain"
                      fill={isDark ? '#6FCB9F' : '#1C6E46'}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={42}
                    />
                  </>
                )}

                {chartMode === 'grouped' && (
                  <>
                    <Bar
                      yAxisId="left"
                      dataKey="conservativeTotalUsd"
                      name="Conservative Band (0.72× CAGR)"
                      fill={isDark ? '#4B5A87' : '#94A3B8'}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={22}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="totalValueUsd"
                      name={`Target Projection (${annualGrowthRatePct}% CAGR)`}
                      fill={isDark ? '#8FA6E8' : '#1F3863'}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={22}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="upsideTotalUsd"
                      name="Upside Band (1.28× CAGR)"
                      fill={isDark ? '#6FCB9F' : '#1C6E46'}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={22}
                    />
                  </>
                )}

                {chartMode === 'moic' && (
                  <Bar
                    yAxisId="left"
                    dataKey="moic"
                    name="Return Multiple (MOIC ×)"
                    fill={isDark ? '#6FCB9F' : '#1C6E46'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={42}
                  >
                    {projectionSeries.map((entry) => (
                      <Cell
                        key={entry.fiscalYear}
                        fill={
                          entry.yearNumber === horizonYears
                            ? isDark
                              ? '#6FCB9F'
                              : '#1C6E46'
                            : isDark
                              ? '#8FA6E8'
                              : '#1F3863'
                        }
                      />
                    ))}
                  </Bar>
                )}

                {/* Secondary Line Chart Overlay 1: Break-Even Threshold Trajectory ($ USD on left axis when in USD modes) */}
                {showBreakEvenOverlay && chartMode !== 'moic' && (
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="breakEvenThresholdUsd"
                    name={`Break-Even Hurdle Target (${hurdleRatePct}%/yr)`}
                    stroke={isDark ? '#F5C57B' : '#D97706'}
                    strokeWidth={2.5}
                    strokeDasharray="5 3"
                    dot={{
                      r: 3.5,
                      fill: isDark ? '#F5C57B' : '#D97706',
                      strokeWidth: 1.5,
                    }}
                    activeDot={{ r: 5.5 }}
                  />
                )}

                {/* Secondary Line Chart Overlay 2: Break-Even Capital Recovery Curve (% on right axis) */}
                {showBreakEvenOverlay && (
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="capitalRecoveryPct"
                    name="Break-Even Recovery Curve (%)"
                    stroke={isDark ? '#38BDF8' : '#0D9488'}
                    strokeWidth={2.5}
                    dot={(props: {
                      cx?: number;
                      cy?: number;
                      payload?: YearlyRoiBarPoint;
                    }) => {
                      const { cx = 0, cy = 0, payload } = props;
                      if (payload?.isBreakEvenCrossoverYear) {
                        return (
                          <circle
                            key={`dot-${payload.fiscalYear}`}
                            cx={cx}
                            cy={cy}
                            r={6}
                            fill={isDark ? '#F5C57B' : '#D97706'}
                            stroke={isDark ? '#0F1529' : '#FFFFFF'}
                            strokeWidth={2}
                          />
                        );
                      }
                      return (
                        <circle
                          key={`dot-${payload?.fiscalYear ?? cx}`}
                          cx={cx}
                          cy={cy}
                          r={3.5}
                          fill={isDark ? '#38BDF8' : '#0D9488'}
                        />
                      );
                    }}
                    activeDot={{ r: 6 }}
                  />
                )}

                {/* Highlight Break-Even Crossover Dot on the USD Bar/Line Intersection */}
                {showBreakEvenOverlay && breakEvenCrossoverPoint && chartMode !== 'moic' && (
                  <ReferenceDot
                    yAxisId="left"
                    x={breakEvenCrossoverPoint.fiscalYear}
                    y={breakEvenCrossoverPoint.breakEvenThresholdUsd}
                    r={6}
                    fill={isDark ? '#F5C57B' : '#D97706'}
                    stroke={isDark ? '#0F1529' : '#FFFFFF'}
                    strokeWidth={2}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Break-Even Insight Callout Banner */}
          {showBreakEvenOverlay && (
            <div className="rounded-xl border border-[#8A5C10]/30 dark:border-[#F5C57B]/30 bg-[#8A5C10]/[0.06] dark:bg-[#F5C57B]/[0.07] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Crosshair
                  className="w-4 h-4 text-[#8A5C10] dark:text-[#F5C57B] shrink-0"
                  strokeWidth={1.75}
                />
                <span className="text-[#16213A] dark:text-[#E7EBF5]">
                  <strong>Break-Even Insight:</strong>{' '}
                  {breakEvenCrossoverPoint && interpolatedBreakEvenYears !== null ? (
                    <>
                      Your {formatCurrencyUsd(investmentUsd)} allocation crosses the{' '}
                      {hurdleRatePct}%/yr hurdle break-even line at{' '}
                      <strong className="font-mono text-[#8A5C10] dark:text-[#F5C57B]">
                        Year {interpolatedBreakEvenYears} (~{interpolatedBreakEvenMonths} months ·{' '}
                        {breakEvenCrossoverPoint.fiscalYear})
                      </strong>
                      , generating{' '}
                      <strong className="font-mono text-[#1C6E46] dark:text-[#6FCB9F]">
                        +{formatCurrencyUsd(terminalPoint.netPositionVsBreakEvenUsd, true)}
                      </strong>{' '}
                      above break-even by {terminalPoint.fiscalYear}.
                    </>
                  ) : (
                    <>
                      Under a {annualGrowthRatePct}% growth rate and {hurdleRatePct}% hurdle, break-even
                      extends beyond the current {horizonYears}-year window. Increase CAGR or extend
                      horizon to view crossover.
                    </>
                  )}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#8A5C10] dark:text-[#F5C57B] shrink-0 tabular-nums">
                100% Recovery = Break-Even
              </span>
            </div>
          )}

          {/* Chart Legend Footnote */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#5F6576] dark:text-[#8E96B0]">
            <span>
              Compounding Formula:{' '}
              <strong className="text-[#16213A] dark:text-[#E7EBF5]">
                FV = P × (1 + {annualGrowthRatePct}%)^t
              </strong>{' '}
              · Break-Even Hurdle: <strong className="text-[#8A5C10] dark:text-[#F5C57B]">{hurdleRatePct}%/yr</strong>
            </span>
            <button
              type="button"
              onClick={() => setShowScenarioComparison((v) => !v)}
              className="text-[#1C6E46] dark:text-[#6FCB9F] font-semibold hover:underline cursor-pointer"
            >
              {showScenarioComparison ? 'Hide Yearly Breakdown Table' : 'Show Yearly Breakdown Table'}
            </button>
          </div>
        </section>
      </div>

      {/* Year-by-Year Return & Break-Even Schedule Table */}
      {showScenarioComparison && (
        <section
          aria-label="Year-by-Year Projected Return Schedule"
          className="rounded-2xl border border-[#E4DFD6] dark:border-[#232B4A] bg-white dark:bg-[#141A32] p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E4DFD6] dark:border-[#232B4A]">
            <div className="inline-flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#1C6E46] dark:text-[#6FCB9F]" strokeWidth={1.75} />
              <h2 className="text-sm sm:text-base font-extrabold text-[#16213A] dark:text-[#E7EBF5]">
                Year-by-Year Compounding &amp; Break-Even Schedule ({formatCurrencyUsd(investmentUsd)} @{' '}
                {annualGrowthRatePct}% CAGR · {horizonYears}-Year Horizon)
              </h2>
            </div>
            <span className="text-xs font-mono text-[#5F6576] dark:text-[#8E96B0] tabular-nums">
              Implied SAFE Stake: {terminalPoint?.impliedSafeStakePct}% · Break-Even Hurdle: {hurdleRatePct}%/yr
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left font-mono text-xs tabular-nums">
              <thead>
                <tr className="text-[#5F6576] dark:text-[#8E96B0] border-b border-[#E4DFD6] dark:border-[#232B4A]">
                  <th className="py-2.5 pr-3">Horizon Year</th>
                  <th className="py-2.5 px-3 text-right">Principal Basis</th>
                  <th className="py-2.5 px-3 text-right">Break-Even Target</th>
                  <th className="py-2.5 px-3 text-right">Total Projected Value</th>
                  <th className="py-2.5 px-3 text-right">Surplus vs. Break-Even</th>
                  <th className="py-2.5 px-3 text-right">Break-Even Recovery</th>
                  <th className="py-2.5 px-3 text-right">Total ROI %</th>
                  <th className="py-2.5 pl-3 text-right">MOIC</th>
                </tr>
              </thead>
              <tbody>
                {projectionSeries.map((row) => {
                  const isTerminal = row.yearNumber === horizonYears;
                  return (
                    <tr
                      key={row.fiscalYear}
                      className={`border-b border-[#EFEBE3] dark:border-[#1E2642] last:border-0 ${
                        row.isBreakEvenCrossoverYear
                          ? 'bg-[#8A5C10]/[0.08] dark:bg-[#F5C57B]/[0.11] font-bold'
                          : isTerminal
                            ? 'bg-[#1C6E46]/[0.07] dark:bg-[#6FCB9F]/[0.09] font-bold'
                            : ''
                      }`}
                    >
                      <td className="py-2.5 pr-3 text-[#16213A] dark:text-[#E7EBF5]">
                        Year {row.yearNumber}{' '}
                        <span className="text-[#5F6576] dark:text-[#8E96B0] font-normal">
                          ({row.fiscalYear})
                        </span>
                        {row.isBreakEvenCrossoverYear && (
                          <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#8A5C10]/15 dark:bg-[#F5C57B]/20 text-[#8A5C10] dark:text-[#F5C57B]">
                            Break-Even
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#4A5568] dark:text-[#C8D0E4]">
                        {formatCurrencyUsd(row.principalUsd)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#8A5C10] dark:text-[#F5C57B]">
                        {formatCurrencyUsd(row.breakEvenThresholdUsd)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#16213A] dark:text-[#E7EBF5] font-semibold">
                        {formatCurrencyUsd(row.totalValueUsd)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right ${
                          row.netPositionVsBreakEvenUsd >= 0
                            ? 'text-[#1C6E46] dark:text-[#6FCB9F]'
                            : 'text-[#8A5C10] dark:text-[#F5C57B]'
                        }`}
                      >
                        {row.netPositionVsBreakEvenUsd >= 0 ? '+' : ''}
                        {formatCurrencyUsd(row.netPositionVsBreakEvenUsd)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#0D9488] dark:text-sky-400">
                        {row.capitalRecoveryPct}%
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#1C6E46] dark:text-[#6FCB9F]">
                        +{row.cumulativeRoiPct.toLocaleString()}%
                      </td>
                      <td className="py-2.5 pl-3 text-right text-[#1F3863] dark:text-[#8FA6E8] font-bold">
                        {row.moic.toFixed(2)}×
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
