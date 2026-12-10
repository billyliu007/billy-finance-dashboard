import { formatCurrencyValue, formatPercent } from '../../utils/formatters.js';

export default function ScenarioSummaryStrip({
  adjustScenarioCashForHypotheticals,
  baseCurrency,
  baselineNetWorth,
  hasSecondaryTargetPrices,
  hideValues,
  netWorthDelta,
  netWorthDelta2,
  netWorthDeltaPct,
  netWorthDeltaPct2,
  scenarioNetWorth,
  scenarioNetWorth2,
  setAdjustScenarioCashForHypotheticals,
  t,
}) {
  return (
    <section className="whatIfScenarioSummaryStrip" aria-label={t('whatif.resultsTitle')}>
      <div
        className={`profitabilitySellDownResult rebalanceKpiRow${
          hasSecondaryTargetPrices ? ' whatIfKpiRow--five' : ''
        }`}
      >
        <div className="profitabilityCard">
          <span className="profitabilityCardLabel">{t('whatif.baselineNetWorth')}</span>
          <span className="profitabilityCardValue">
            {hideValues ? '—' : formatCurrencyValue(baselineNetWorth, baseCurrency)}
          </span>
        </div>
        {hasSecondaryTargetPrices ? (
          <>
            <div className="profitabilityCard">
              <span className="profitabilityCardLabel">{t('whatif.scenarioNetWorthTarget1')}</span>
              <span className="profitabilityCardValue">
                {hideValues ? '—' : formatCurrencyValue(scenarioNetWorth, baseCurrency)}
              </span>
            </div>
            <div className="profitabilityCard">
              <span className="profitabilityCardLabel">{t('whatif.netWorthDeltaTarget1')}</span>
              <span className={`profitabilityCardValue ${netWorthDelta >= 0 ? 'pos' : 'neg'}`}>
                {hideValues ? '—' : formatCurrencyValue(netWorthDelta, baseCurrency)}
              </span>
              <small className={`profitabilityCardSub ${netWorthDeltaPct >= 0 ? 'pos' : 'neg'}`}>
                {hideValues ? '—' : formatPercent(netWorthDeltaPct)}
              </small>
            </div>
            <div className="profitabilityCard">
              <span className="profitabilityCardLabel">{t('whatif.scenarioNetWorthTarget2')}</span>
              <span className="profitabilityCardValue">
                {hideValues ? '—' : formatCurrencyValue(scenarioNetWorth2, baseCurrency)}
              </span>
            </div>
            <div className="profitabilityCard">
              <span className="profitabilityCardLabel">{t('whatif.netWorthDeltaTarget2')}</span>
              <span className={`profitabilityCardValue ${netWorthDelta2 >= 0 ? 'pos' : 'neg'}`}>
                {hideValues ? '—' : formatCurrencyValue(netWorthDelta2, baseCurrency)}
              </span>
              <small className={`profitabilityCardSub ${netWorthDeltaPct2 >= 0 ? 'pos' : 'neg'}`}>
                {hideValues ? '—' : formatPercent(netWorthDeltaPct2)}
              </small>
            </div>
          </>
        ) : (
          <>
            <div className="profitabilityCard">
              <span className="profitabilityCardLabel">{t('whatif.scenarioNetWorth')}</span>
              <span className="profitabilityCardValue">
                {hideValues ? '—' : formatCurrencyValue(scenarioNetWorth, baseCurrency)}
              </span>
            </div>
            <div className="profitabilityCard">
              <span className="profitabilityCardLabel">{t('whatif.netWorthDelta')}</span>
              <span className={`profitabilityCardValue ${netWorthDelta >= 0 ? 'pos' : 'neg'}`}>
                {hideValues ? '—' : formatCurrencyValue(netWorthDelta, baseCurrency)}
              </span>
              <small className={`profitabilityCardSub ${netWorthDeltaPct >= 0 ? 'pos' : 'neg'}`}>
                {hideValues ? '—' : formatPercent(netWorthDeltaPct)}
              </small>
            </div>
          </>
        )}
      </div>
      <div className="whatIfSummaryCashToggle">
        <label className="whatIfToggleRow">
          <input
            type="checkbox"
            className="whatIfToggleInput"
            checked={adjustScenarioCashForHypotheticals}
            onChange={(e) => setAdjustScenarioCashForHypotheticals(e.target.checked)}
          />
          <span className="whatIfToggleSwitch" aria-hidden="true" />
          <span className="whatIfToggleText">{t('whatif.netWorthAdjustHypotheticalCash')}</span>
        </label>
      </div>
    </section>
  );
}
