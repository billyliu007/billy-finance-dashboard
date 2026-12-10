import { formatPriceNumber, num, targetSimulationCurrencyPrefix } from './scenarioHelpers.js';

export default function TargetPricesTab({
  activeScenarioId,
  cancelTargetPriceEdits,
  handleExitColumnToggle,
  handleTargetPriceFieldKeyDown,
  handleWorstColumnToggle,
  hasUnsavedTargetPrices,
  hideValues,
  isBusy,
  resultRows,
  saveTargetPricesNow,
  setTargetPrice2PctBySymbol,
  setTargetPricePctBySymbol,
  t,
  targetExitColumnEnabled,
  targetPrice2PctBySymbol,
  targetPricePctBySymbol,
  targetPrices,
  targetSaveUiActive,
  targetWorstColumnEnabled,
  unsavedTargetSymbolSet,
  updateTargetPrice,
  updateTargetPrice2,
  updateTargetPrice2Pct,
  updateTargetPricePct,
}) {
  return (
    <section className="whatIfSection whatIfSection--targetPrice">
    <header className="whatIfHypoSectionHead">
    <div className="whatIfHypoSectionHeadRow">
    <h2 className="whatIfHypoBadge whatIfHypoBadge--target">{t('whatif.featureATitle')}</h2>
    </div>
    </header>
    <div className="whatIfHypotheticalAggregateWrap whatIfHypotheticalAggregateWrap--targetPriceCards">
    <div className="whatIfTargetPriceDesktopTable profitabilityTableWrap">
    <table className="profitabilityTable whatIfTable whatIfTableTarget">
    <thead>
    <tr>
    <th>{t('portfolio.asset')}</th>
    <th>{t('whatif.currentPrice')}</th>
    <th>{t('whatif.targetDeltaVsCurrentPct')}</th>
    <th className="whatIfTargetThToggle">
    <label className="whatIfTargetThToggleLabel">
    <input
    type="checkbox"
    className="whatIfTargetColumnToggle"
    checked={targetWorstColumnEnabled}
    onChange={(e) => void handleWorstColumnToggle(e.target.checked)}
    disabled={isBusy || !activeScenarioId}
    aria-label={t('whatif.targetColumnWorstAria')}
    />
    <span>{t('whatif.targetPrice')}</span>
    </label>
    </th>
    <th>{t('whatif.targetDeltaVsCurrentPct2')}</th>
    <th className="whatIfTargetThToggle">
    <label className="whatIfTargetThToggleLabel">
    <input
    type="checkbox"
    className="whatIfTargetColumnToggle"
    checked={targetExitColumnEnabled}
    onChange={(e) => void handleExitColumnToggle(e.target.checked)}
    disabled={isBusy || !activeScenarioId}
    aria-label={t('whatif.targetColumnExitAria')}
    />
    <span>{t('whatif.targetPrice2')}</span>
    </label>
    </th>
    </tr>
    </thead>
    <tbody>
    {resultRows.map((row) => {
    const targetRow = targetPrices.find(
    (x) => String(x.symbol).toUpperCase() === String(row.symbol).toUpperCase(),
    );
    const targetCurrency = targetRow?.currency || row.currency || 'USD';
    const symU = String(row.symbol || '').toUpperCase();
    const rowTargetDirty = unsavedTargetSymbolSet.has(symU);
    const targetPriceInputClass = `profitabilityInput${rowTargetDirty ? ' whatIfTargetInput--unsaved' : ''}`;
    const rowInlineSaveActive = rowTargetDirty && !isBusy;
    const pricePrefix = targetSimulationCurrencyPrefix(targetCurrency);
    return (
    <tr key={row.symbol}>
    <td data-label={t('portfolio.asset')}>{row.symbol}</td>
    <td data-label={t('whatif.currentPrice')}>
    {hideValues
    ? '—'
    : `${pricePrefix}${formatPriceNumber(row.baselinePrice, targetCurrency)}`}
    </td>
    <td data-label={t('whatif.targetDeltaVsCurrentPct')}>
    <input
    type="number"
    step="0.1"
    className="profitabilityInput"
    value={targetPricePctBySymbol[row.symbol] ?? ''}
    onChange={(e) =>
    updateTargetPricePct(
    row.symbol,
    e.target.value,
    row.baselinePrice,
    targetCurrency,
    )
    }
    onKeyDown={handleTargetPriceFieldKeyDown}
    placeholder="0.0"
    disabled={!targetWorstColumnEnabled || num(row.baselinePrice) <= 0}
    />
    </td>
    <td data-label={t('whatif.targetPrice')}>
    <span className="rebalanceTargetWrap whatIfTargetPriceFieldRow">
    {!hideValues && (
    <span
    className="whatIfPricePrefix whatIfTargetPriceInputPrefix"
    aria-hidden="true"
    >
    {pricePrefix}
    </span>
    )}
    <input
    type="number"
    min="0"
    step="0.0001"
    className={targetPriceInputClass}
    value={targetRow?.targetPrice ?? ''}
    onChange={(e) => {
    const nextVal = e.target.value;
    updateTargetPrice(row.symbol, nextVal, targetCurrency);
    const baseline = num(row.baselinePrice);
    const nextNum = num(nextVal);
    setTargetPricePctBySymbol((prev) => ({
    ...prev,
    [row.symbol]:
    baseline > 0 && nextVal !== ''
    ? (((nextNum - baseline) / baseline) * 100).toFixed(2)
    : '',
    }));
    }}
    onKeyDown={handleTargetPriceFieldKeyDown}
    disabled={!targetWorstColumnEnabled}
    />
    <button
    type="button"
    className={`headerIconBtn whatIfIconBtn${rowInlineSaveActive ? ' whatIfTargetPriceSaveBtn--pending' : ''}`}
    disabled={!hasUnsavedTargetPrices || isBusy}
    aria-label={t('whatif.saveTargetPricesMobileAria')}
    title={t('whatif.saveTargetPricesMobileAria')}
    onClick={() => void saveTargetPricesNow()}
    >
    ✓
    </button>
    </span>
    </td>
    <td data-label={t('whatif.targetDeltaVsCurrentPct2')}>
    <input
    type="number"
    step="0.1"
    className="profitabilityInput"
    value={targetPrice2PctBySymbol[row.symbol] ?? ''}
    onChange={(e) =>
    updateTargetPrice2Pct(
    row.symbol,
    e.target.value,
    row.baselinePrice,
    targetCurrency,
    )
    }
    onKeyDown={handleTargetPriceFieldKeyDown}
    placeholder="0.0"
    disabled={!targetExitColumnEnabled || num(row.baselinePrice) <= 0}
    />
    </td>
    <td data-label={t('whatif.targetPrice2')}>
    <span className="rebalanceTargetWrap whatIfTargetPriceFieldRow">
    {!hideValues && (
    <span
    className="whatIfPricePrefix whatIfTargetPriceInputPrefix"
    aria-hidden="true"
    >
    {pricePrefix}
    </span>
    )}
    <input
    type="number"
    min="0"
    step="0.0001"
    className={targetPriceInputClass}
    value={targetRow?.targetPrice2 ?? ''}
    onChange={(e) => {
    const nextVal = e.target.value;
    updateTargetPrice2(row.symbol, nextVal, targetCurrency);
    const baseline = num(row.baselinePrice);
    const nextNum = num(nextVal);
    setTargetPrice2PctBySymbol((prev) => ({
    ...prev,
    [row.symbol]:
    baseline > 0 && nextVal !== ''
    ? (((nextNum - baseline) / baseline) * 100).toFixed(2)
    : '',
    }));
    }}
    onKeyDown={handleTargetPriceFieldKeyDown}
    disabled={!targetExitColumnEnabled}
    />
    </span>
    </td>
    </tr>
    );
    })}
    </tbody>
    </table>
    </div>
    <div className="whatIfTargetPriceMobileCards">
    <div
    className="whatIfTargetColumnTogglesMobile"
    role="group"
    aria-label={t('whatif.targetColumnTogglesGroupAria')}
    >
    <label className="whatIfTargetColumnToggleMobileLabel">
    <input
    type="checkbox"
    className="whatIfTargetColumnToggle"
    checked={targetWorstColumnEnabled}
    onChange={(e) => void handleWorstColumnToggle(e.target.checked)}
    disabled={isBusy || !activeScenarioId}
    />
    <span>{t('whatif.targetPrice')}</span>
    </label>
    <label className="whatIfTargetColumnToggleMobileLabel">
    <input
    type="checkbox"
    className="whatIfTargetColumnToggle"
    checked={targetExitColumnEnabled}
    onChange={(e) => void handleExitColumnToggle(e.target.checked)}
    disabled={isBusy || !activeScenarioId}
    />
    <span>{t('whatif.targetPrice2')}</span>
    </label>
    </div>
    <div className="positionClassCards whatIfTargetPriceCards">
    {resultRows.map((row) => {
    const targetRow = targetPrices.find((x) => String(x.symbol).toUpperCase() === String(row.symbol).toUpperCase());
    const targetCurrency = targetRow?.currency || row.currency || 'USD';
    const symU = String(row.symbol || '').toUpperCase();
    const rowTargetDirty = unsavedTargetSymbolSet.has(symU);
    const targetPriceInputClass = `profitabilityInput${rowTargetDirty ? ' whatIfTargetInput--unsaved' : ''}`;
    const rowInlineSaveActive = rowTargetDirty && !isBusy;
    const pricePrefix = targetSimulationCurrencyPrefix(targetCurrency);
    const targetPriceDisplay =
    targetRow?.targetPrice !== '' && targetRow?.targetPrice != null
    ? `${pricePrefix}${formatPriceNumber(num(targetRow.targetPrice), targetCurrency)}`
    : null;
    const targetPrice2Display =
    targetRow?.targetPrice2 !== '' && targetRow?.targetPrice2 != null
    ? `${pricePrefix}${formatPriceNumber(num(targetRow.targetPrice2), targetCurrency)}`
    : null;
    return (
    <section
    key={row.symbol}
    className={`positionDetailCard whatIfTargetPriceCard${rowTargetDirty ? ' whatIfTargetPriceCard--unsaved' : ''}`}
    >
    <header>
    <div className="positionNameCol">
    <div className="positionMobileTitleRow">
    <h3>{row.symbol}</h3>
    </div>
    <span className="positionMarketMeta whatIfTargetPriceHeaderPrice">
    {hideValues
    ? '—'
    : `${pricePrefix}${formatPriceNumber(row.baselinePrice, targetCurrency)}`}
    </span>
    </div>
    <div className="whatIfTargetPriceHeaderTargets">
    <div className="positionPnlDock whatIfTargetPriceDock">
    <strong>
    {hideValues ? '—' : targetPriceDisplay ?? '—'}
    </strong>
    <span>{t('whatif.targetPrice')}</span>
    </div>
    <div className="positionPnlDock whatIfTargetPriceDock whatIfTargetPriceDock--secondary">
    <strong>
    {hideValues ? '—' : targetPrice2Display ?? '—'}
    </strong>
    <span>{t('whatif.targetPrice2')}</span>
    </div>
    </div>
    </header>
    <div className="positionQuickGrid whatIfTargetPriceQuickGrid">
    <div className="positionQuickItem">
    <span>{t('whatif.targetDeltaVsCurrentPct')}</span>
    <input
    type="number"
    step="0.1"
    className="profitabilityInput whatIfTargetPricePctInput"
    value={targetPricePctBySymbol[row.symbol] ?? ''}
    onChange={(e) =>
    updateTargetPricePct(
    row.symbol,
    e.target.value,
    row.baselinePrice,
    targetCurrency,
    )
    }
    onKeyDown={handleTargetPriceFieldKeyDown}
    placeholder="0.0"
    disabled={!targetWorstColumnEnabled || num(row.baselinePrice) <= 0}
    />
    </div>
    <div className="positionQuickItem whatIfTargetPriceTargetBlock">
    <span>{t('whatif.targetPrice')}</span>
    <span className="rebalanceTargetWrap whatIfTargetPriceFieldRow">
    {!hideValues && (
    <span
    className="whatIfPricePrefix whatIfTargetPriceInputPrefix"
    aria-hidden="true"
    >
    {pricePrefix}
    </span>
    )}
    <input
    type="number"
    min="0"
    step="0.0001"
    className={targetPriceInputClass}
    value={targetRow?.targetPrice ?? ''}
    onChange={(e) => {
    const nextVal = e.target.value;
    updateTargetPrice(row.symbol, nextVal, targetCurrency);
    const baseline = num(row.baselinePrice);
    const nextNum = num(nextVal);
    setTargetPricePctBySymbol((prev) => ({
    ...prev,
    [row.symbol]:
    baseline > 0 && nextVal !== ''
    ? (((nextNum - baseline) / baseline) * 100).toFixed(2)
    : '',
    }));
    }}
    onKeyDown={handleTargetPriceFieldKeyDown}
    disabled={!targetWorstColumnEnabled}
    />
    </span>
    </div>
    <div className="positionQuickItem">
    <span>{t('whatif.targetDeltaVsCurrentPct2')}</span>
    <input
    type="number"
    step="0.1"
    className="profitabilityInput whatIfTargetPricePctInput"
    value={targetPrice2PctBySymbol[row.symbol] ?? ''}
    onChange={(e) =>
    updateTargetPrice2Pct(
    row.symbol,
    e.target.value,
    row.baselinePrice,
    targetCurrency,
    )
    }
    onKeyDown={handleTargetPriceFieldKeyDown}
    placeholder="0.0"
    disabled={!targetExitColumnEnabled || num(row.baselinePrice) <= 0}
    />
    </div>
    <div className="positionQuickItem whatIfTargetPriceTargetBlock">
    <span>{t('whatif.targetPrice2')}</span>
    <span className="rebalanceTargetWrap whatIfTargetPriceFieldRow">
    {!hideValues && (
    <span
    className="whatIfPricePrefix whatIfTargetPriceInputPrefix"
    aria-hidden="true"
    >
    {pricePrefix}
    </span>
    )}
    <input
    type="number"
    min="0"
    step="0.0001"
    className={targetPriceInputClass}
    value={targetRow?.targetPrice2 ?? ''}
    onChange={(e) => {
    const nextVal = e.target.value;
    updateTargetPrice2(row.symbol, nextVal, targetCurrency);
    const baseline = num(row.baselinePrice);
    const nextNum = num(nextVal);
    setTargetPrice2PctBySymbol((prev) => ({
    ...prev,
    [row.symbol]:
    baseline > 0 && nextVal !== ''
    ? (((nextNum - baseline) / baseline) * 100).toFixed(2)
    : '',
    }));
    }}
    onKeyDown={handleTargetPriceFieldKeyDown}
    disabled={!targetExitColumnEnabled}
    />
    </span>
    </div>
    </div>
    <div className="whatIfTargetPriceMobileSaveRow">
    <button
    type="button"
    className={`headerIconBtn whatIfIconBtn whatIfTargetPriceMobileSaveBtn${rowInlineSaveActive ? ' whatIfTargetPriceSaveBtn--pending' : ''}`}
    disabled={!hasUnsavedTargetPrices || isBusy}
    aria-label={t('whatif.saveTargetPricesMobileAria')}
    title={t('whatif.saveTargetPricesMobileAria')}
    onClick={() => void saveTargetPricesNow()}
    >
    ✓
    </button>
    </div>
    </section>
    );
    })}
    </div>
    </div>
    </div>
    <div className={`whatIfTargetToolbar${targetSaveUiActive ? ' whatIfTargetToolbar--unsaved' : ''}`}>
    <div className="whatIfTargetToolbarActions">
    {targetSaveUiActive && (
    <button
    type="button"
    className="whatIfTargetCancelBtn"
    disabled={isBusy}
    onClick={() => cancelTargetPriceEdits()}
    >
    {t('modals.cancel')}
    </button>
    )}
    <button
    type="button"
    className={`whatIfStickySaveBtn${targetSaveUiActive ? ' whatIfStickySaveBtn--unsaved' : ''}`}
    disabled={!hasUnsavedTargetPrices || isBusy}
    onClick={() => void saveTargetPricesNow()}
    >
    {t('whatif.applyTargetPrices')}
    </button>
    </div>
    </div>
    </section>
  );
}
