import { formatCurrencyValue, formatMoney, formatPercent, formatQty } from '../../utils/formatters.js';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatPriceNumber } from './scenarioHelpers.js';
import ActiveWhatIfWeightBar from './ActiveWhatIfWeightBar.jsx';

export default function AllocationTab({
  baselineCostBasis,
  baselineTotal,
  baselineUnrealized,
  baselineUnrealizedPct,
  costBasisDelta,
  formatWeightBarLabel,
  hasSecondaryTargetPrices,
  hideValues,
  portfolioValueDelta,
  portfolioValueDelta2,
  scenarioCostBasis,
  scenarioTotal,
  scenarioTotal2,
  scenarioUnrealized,
  scenarioUnrealized2,
  scenarioUnrealizedPct,
  scenarioUnrealizedPct2,
  t,
  unrealizedDelta,
  unrealizedDelta2,
  unrealizedDeltaPct,
  unrealizedDeltaPct2,
  weightChartRows,
}) {
  return (
    <section className="whatIfSection">
    <div className="whatIfResultsKpiStack">
    <div
    className={`profitabilitySellDownResult rebalanceKpiRow${
    hasSecondaryTargetPrices ? ' whatIfKpiRow--five' : ''
    }`}
    >
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.baselineUnrealizedPl')}</span>
    <span className={`profitabilityCardValue ${baselineUnrealized >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(baselineUnrealized)}
    </span>
    <small className={`profitabilityCardSub ${baselineUnrealized >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatPercent(baselineUnrealizedPct)}
    </small>
    </div>
    {hasSecondaryTargetPrices ? (
    <>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.scenarioUnrealizedPlTarget1')}</span>
    <span className={`profitabilityCardValue ${scenarioUnrealized >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(scenarioUnrealized)}
    </span>
    <small className={`profitabilityCardSub ${scenarioUnrealized >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatPercent(scenarioUnrealizedPct)}
    </small>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.plDeltaTarget1')}</span>
    <span className={`profitabilityCardValue ${unrealizedDelta >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(unrealizedDelta)}
    </span>
    <small className={`profitabilityCardSub ${unrealizedDeltaPct >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatPercent(unrealizedDeltaPct)}
    </small>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.scenarioUnrealizedPlTarget2')}</span>
    <span className={`profitabilityCardValue ${scenarioUnrealized2 >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(scenarioUnrealized2)}
    </span>
    <small className={`profitabilityCardSub ${scenarioUnrealized2 >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatPercent(scenarioUnrealizedPct2)}
    </small>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.plDeltaTarget2')}</span>
    <span className={`profitabilityCardValue ${unrealizedDelta2 >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(unrealizedDelta2)}
    </span>
    <small className={`profitabilityCardSub ${unrealizedDeltaPct2 >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatPercent(unrealizedDeltaPct2)}
    </small>
    </div>
    </>
    ) : (
    <>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.scenarioUnrealizedPl')}</span>
    <span className={`profitabilityCardValue ${scenarioUnrealized >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(scenarioUnrealized)}
    </span>
    <small className={`profitabilityCardSub ${scenarioUnrealized >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatPercent(scenarioUnrealizedPct)}
    </small>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.plDelta')}</span>
    <span className={`profitabilityCardValue ${unrealizedDelta >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(unrealizedDelta)}
    </span>
    <small className={`profitabilityCardSub ${unrealizedDeltaPct >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatPercent(unrealizedDeltaPct)}
    </small>
    </div>
    </>
    )}
    </div>

    <div
    className={`profitabilitySellDownResult rebalanceKpiRow${
    hasSecondaryTargetPrices ? ' whatIfKpiRow--five' : ''
    }`}
    >
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.baselineValue')}</span>
    <span className="profitabilityCardValue">{hideValues ? '—' : formatMoney(baselineTotal)}</span>
    </div>
    {hasSecondaryTargetPrices ? (
    <>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.scenarioValueTarget1')}</span>
    <span className="profitabilityCardValue">{hideValues ? '—' : formatMoney(scenarioTotal)}</span>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.portfolioValueDeltaTarget1')}</span>
    <span className={`profitabilityCardValue ${portfolioValueDelta >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(portfolioValueDelta)}
    </span>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.scenarioValueTarget2')}</span>
    <span className="profitabilityCardValue">{hideValues ? '—' : formatMoney(scenarioTotal2)}</span>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.portfolioValueDeltaTarget2')}</span>
    <span className={`profitabilityCardValue ${portfolioValueDelta2 >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(portfolioValueDelta2)}
    </span>
    </div>
    </>
    ) : (
    <>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.scenarioValue')}</span>
    <span className="profitabilityCardValue">{hideValues ? '—' : formatMoney(scenarioTotal)}</span>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.portfolioValueDelta')}</span>
    <span className={`profitabilityCardValue ${portfolioValueDelta >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(portfolioValueDelta)}
    </span>
    </div>
    </>
    )}
    </div>

    <div
    className={`profitabilitySellDownResult rebalanceKpiRow${
    hasSecondaryTargetPrices ? ' whatIfKpiRow--five' : ''
    }`}
    >
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.baselineCostBasis')}</span>
    <span className="profitabilityCardValue">{hideValues ? '—' : formatMoney(baselineCostBasis)}</span>
    </div>
    {hasSecondaryTargetPrices ? (
    <>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.scenarioCostBasisTarget1')}</span>
    <span className="profitabilityCardValue">{hideValues ? '—' : formatMoney(scenarioCostBasis)}</span>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.costBasisDeltaTarget1')}</span>
    <span className={`profitabilityCardValue ${costBasisDelta >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(costBasisDelta)}
    </span>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.scenarioCostBasisTarget2')}</span>
    <span className="profitabilityCardValue">{hideValues ? '—' : formatMoney(scenarioCostBasis)}</span>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.costBasisDeltaTarget2')}</span>
    <span className={`profitabilityCardValue ${costBasisDelta >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(costBasisDelta)}
    </span>
    </div>
    </>
    ) : (
    <>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.scenarioCostBasis')}</span>
    <span className="profitabilityCardValue">{hideValues ? '—' : formatMoney(scenarioCostBasis)}</span>
    </div>
    <div className="profitabilityCard">
    <span className="profitabilityCardLabel">{t('whatif.costBasisDelta')}</span>
    <span className={`profitabilityCardValue ${costBasisDelta >= 0 ? 'pos' : 'neg'}`}>
    {hideValues ? '—' : formatMoney(costBasisDelta)}
    </span>
    </div>
    </>
    )}
    </div>
    </div>

    <div className="whatIfWeightCharts">
    {weightChartRows.length === 0 ? (
    <p className="whatIfWeightChartsEmpty">{t('whatif.weightChartsNoData')}</p>
    ) : (
    <div className="whatIfWeightChartCard">
    <h3 className="whatIfWeightChartTitle">{t('whatif.weightChartCombinedTitle')}</h3>
    <div className="whatIfWeightChartArea whatIfWeightChartArea--vertical">
    <div className="whatIfWeightChartPlot">
    <ResponsiveContainer width="100%" height={340}>
    <BarChart
    data={weightChartRows}
    margin={{ top: 28, right: 8, left: 0, bottom: 4 }}
    barCategoryGap="14%"
    barGap={4}
    >
    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
    <XAxis
    dataKey="name"
    tick={{ fill: '#cbd5e1', fontSize: 11 }}
    tickLine={false}
    axisLine={{ stroke: '#475569' }}
    interval={0}
    angle={-28}
    textAnchor="end"
    height={48}
    />
    <YAxis
    type="number"
    domain={[
    0,
    (dataMax) =>
    Number.isFinite(dataMax) ? Math.max(100, dataMax * 1.08) : 100,
    ]}
    tickFormatter={(v) => `${v}%`}
    tick={{ fill: '#94a3b8', fontSize: 11 }}
    width={44}
    />
    <Tooltip
    cursor={{ fill: 'rgba(148, 163, 184, 0.07)' }}
    content={({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const p = payload[0].payload;
    return (
    <div className="whatIfScenarioWeightTooltip">
    <p className="whatIfScenarioWeightTooltipName">{p.name}</p>
    <p className="whatIfScenarioWeightTooltipRow">
    <span>{t('whatif.weightTooltipBaseline')}</span>
    <span>{hideValues ? '—' : formatPercent(p.baselineWeight)}</span>
    </p>
    <p className="whatIfScenarioWeightTooltipRow">
    <span>
    {t(
    hasSecondaryTargetPrices
    ? 'whatif.weightTooltipScenarioTarget1'
    : 'whatif.weightTooltipScenario',
    )}
    </span>
    <span>{hideValues ? '—' : formatPercent(p.scenarioWeight)}</span>
    </p>
    <p className="whatIfScenarioWeightTooltipRow">
    <span>
    {t(
    hasSecondaryTargetPrices
    ? 'whatif.weightDeltaVsBaselineTarget1'
    : 'whatif.weightDeltaVsBaseline',
    )}
    </span>
    <span
    className={
    hideValues
    ? undefined
    : p.deltaVsBaseline >= 0
    ? 'pos'
    : 'neg'
    }
    >
    {hideValues ? '—' : formatPercent(p.deltaVsBaseline)}
    </span>
    </p>
    {hasSecondaryTargetPrices ? (
    <>
    <p className="whatIfScenarioWeightTooltipRow">
    <span>{t('whatif.weightTooltipScenarioTarget2')}</span>
    <span>{hideValues ? '—' : formatPercent(p.scenarioWeight2)}</span>
    </p>
    <p className="whatIfScenarioWeightTooltipRow">
    <span>{t('whatif.weightDeltaVsBaselineTarget2')}</span>
    <span
    className={
    hideValues
    ? undefined
    : p.delta2VsBaseline >= 0
    ? 'pos'
    : 'neg'
    }
    >
    {hideValues ? '—' : formatPercent(p.delta2VsBaseline)}
    </span>
    </p>
    </>
    ) : null}
    <p className="whatIfScenarioWeightTooltipRow whatIfScenarioWeightTooltipRow--divider">
    <span>
    {t(
    hasSecondaryTargetPrices
    ? 'whatif.weightTooltipScenarioTargetPrice1'
    : 'whatif.weightTooltipScenarioTargetPrice',
    )}
    </span>
    <span>
    {hideValues
    ? '—'
    : `${formatPriceNumber(p.scenarioPrice, p.currency)} ${p.currency}`}
    </span>
    </p>
    {hasSecondaryTargetPrices ? (
    <p className="whatIfScenarioWeightTooltipRow">
    <span>{t('whatif.weightTooltipScenarioTargetPrice2')}</span>
    <span>
    {hideValues
    ? '—'
    : `${formatPriceNumber(p.scenarioPrice2, p.currency)} ${p.currency}`}
    </span>
    </p>
    ) : null}
    </div>
    );
    }}
    />
    <Bar
    name={t('whatif.weightLegendBaseline')}
    dataKey="baselineWeight"
    fill="rgba(56, 189, 248, 0.35)"
    radius={[4, 4, 0, 0]}
    isAnimationActive={false}
    activeBar={<ActiveWhatIfWeightBar />}
    >
    <LabelList
    dataKey="baselineWeight"
    position="top"
    fill="#cbd5e1"
    fontSize={10}
    formatter={formatWeightBarLabel}
    />
    </Bar>
    <Bar
    name={
    hasSecondaryTargetPrices
    ? t('whatif.weightLegendScenarioTarget1')
    : t('whatif.weightLegendScenario')
    }
    dataKey="scenarioWeight"
    fill="rgba(94, 234, 212, 0.52)"
    radius={[4, 4, 0, 0]}
    isAnimationActive={false}
    activeBar={<ActiveWhatIfWeightBar />}
    >
    <LabelList
    dataKey="scenarioWeight"
    position="top"
    fill="#e0f2fe"
    fontSize={10}
    formatter={formatWeightBarLabel}
    />
    </Bar>
    {hasSecondaryTargetPrices ? (
    <Bar
    name={t('whatif.weightLegendScenarioTarget2')}
    dataKey="scenarioWeight2"
    fill="rgba(167, 139, 250, 0.55)"
    radius={[4, 4, 0, 0]}
    isAnimationActive={false}
    activeBar={<ActiveWhatIfWeightBar />}
    >
    <LabelList
    dataKey="scenarioWeight2"
    position="top"
    fill="#e9d5ff"
    fontSize={10}
    formatter={formatWeightBarLabel}
    />
    </Bar>
    ) : null}
    </BarChart>
    </ResponsiveContainer>
    </div>
    <div className="whatIfWeightChartLegendFooter">
    <div className="whatIfWeightChartSeriesKeys" aria-label={t('whatif.weightSeriesColorKey')}>
    <span className="whatIfWeightChartSeriesKeyItem">
    <i
    className="whatIfWeightChartSeriesSwatch whatIfWeightChartSeriesSwatch--baseline"
    aria-hidden="true"
    />
    {t('whatif.weightLegendBaseline')}
    </span>
    <span className="whatIfWeightChartSeriesKeyItem">
    <i
    aria-hidden="true"
    className={`whatIfWeightChartSeriesSwatch ${
    hasSecondaryTargetPrices
    ? 'whatIfWeightChartSeriesSwatch--scenario1'
    : 'whatIfWeightChartSeriesSwatch--scenario'
    }`}
    />
    {hasSecondaryTargetPrices
    ? t('whatif.weightLegendScenarioTarget1')
    : t('whatif.weightLegendScenario')}
    </span>
    {hasSecondaryTargetPrices ? (
    <span className="whatIfWeightChartSeriesKeyItem">
    <i
    className="whatIfWeightChartSeriesSwatch whatIfWeightChartSeriesSwatch--scenario2"
    aria-hidden="true"
    />
    {t('whatif.weightLegendScenarioTarget2')}
    </span>
    ) : null}
    </div>
    <p className="whatIfWeightChartAssetLegendCaption">{t('whatif.weightAssetLegendCaption')}</p>
    <div className="whatIfWeightChartAssetLegendScroll">
    <table className="whatIfWeightChartAssetLegendTable">
    <thead>
    <tr>
    <th scope="col">{t('portfolio.asset')}</th>
    <th scope="col" className="whatIfWeightChartAssetLegendTableNum">
    {t('whatif.weightLegendTableBaselineQty')}
    </th>
    <th scope="col" className="whatIfWeightChartAssetLegendTableNum">
    {t('whatif.weightLegendTableBaselineAvg')}
    </th>
    <th scope="col" className="whatIfWeightChartAssetLegendTableNum">
    {t('whatif.weightLegendTableScenarioQty')}
    </th>
    <th scope="col" className="whatIfWeightChartAssetLegendTableNum">
    {t('whatif.weightLegendTableScenarioAvg')}
    </th>
    </tr>
    </thead>
    <tbody>
    {weightChartRows.map((r) => (
    <tr key={r.name}>
    <th scope="row">{r.name}</th>
    <td className="whatIfWeightChartAssetLegendTableNum">
    {hideValues ? '—' : formatQty(r.baselineQty)}
    </td>
    <td className="whatIfWeightChartAssetLegendTableNum">
    {hideValues || !(r.baselineQty > 1e-12)
    ? '—'
    : formatCurrencyValue(r.baselineAvgCost, r.currency)}
    </td>
    <td className="whatIfWeightChartAssetLegendTableNum">
    {hideValues ? '—' : formatQty(r.scenarioQty)}
    </td>
    <td className="whatIfWeightChartAssetLegendTableNum">
    {hideValues || !(r.scenarioQty > 1e-12)
    ? '—'
    : formatCurrencyValue(r.scenarioAvgCost, r.currency)}
    </td>
    </tr>
    ))}
    </tbody>
    </table>
    </div>
    </div>
    </div>
    </div>
    )}
    </div>
    </section>
  );
}
