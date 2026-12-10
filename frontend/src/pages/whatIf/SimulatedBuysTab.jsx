import { formatCurrencyValue, formatQty } from '../../utils/formatters.js';
import { hypoBuyAggregateKey, hypotheticalBuyQuoteCurrency, num } from './scenarioHelpers.js';
import { Fragment } from 'react';

export default function SimulatedBuysTab({
  activeScenarioId,
  aggregatedHypotheticalBuys,
  batchRemoveHypotheticalBuysForAggregate,
  buyRows,
  expandedHypoBuyKeys,
  hideValues,
  hypoBuyAddMenuOpen,
  hypoBuyMenuWrapRef,
  hypoPurchaseFunding,
  hypotheticalAggregateCostSubtotals,
  isBusy,
  openHypoBuyModalForAggregate,
  openHypoLineEdit,
  removeBuyRow,
  setExpandedHypoBuyKeys,
  setHypoBuyAddMenuOpen,
  setHypoBuyCryptoModalOpen,
  setHypoBuyCsvModalOpen,
  setHypoBuyStockModalOpen,
  t,
  toggleBuyRowFilled,
  updateHypotheticalBuyComment,
}) {
  return (
    <section className="whatIfSection whatIfSection--hypoBuy">
    {hypoPurchaseFunding && (
    <div
    className={`whatIfHypoFundingCallout${hypoPurchaseFunding.covered ? ' whatIfHypoFundingCallout--covered' : ' whatIfHypoFundingCallout--short'}`}
    >
    <h3 className="whatIfHypoFundingTitle">{t('whatif.hypoFundingTitle')}</h3>
    <div className="whatIfHypoFundingTableWrap">
    <table className="whatIfHypoFundingTable">
    <thead>
    <tr>
    <th scope="col">{t('whatif.hypoFundingColQuote')}</th>
    <th scope="col">{t('whatif.hypoFundingCash')}</th>
    <th scope="col">{t('whatif.hypoFundingProceeds')}</th>
    <th scope="col">{t('whatif.hypoFundingRequired')}</th>
    <th scope="col">{t('whatif.hypoFundingAvailable')}</th>
    <th scope="col">{t('whatif.hypoFundingBalance')}</th>
    </tr>
    </thead>
    <tbody>
    {hypoPurchaseFunding.rows.map((r) => (
    <tr key={r.bucket}>
    <td data-label={t('whatif.hypoFundingColQuote')}>{r.bucket}</td>
    <td data-label={t('whatif.hypoFundingCash')}>
    {hideValues ? '—' : formatCurrencyValue(r.cash, r.bucket)}
    </td>
    <td data-label={t('whatif.hypoFundingProceeds')}>
    {hideValues ? '—' : formatCurrencyValue(r.proceeds, r.bucket)}
    </td>
    <td data-label={t('whatif.hypoFundingRequired')}>
    {hideValues ? '—' : formatCurrencyValue(r.required, r.bucket)}
    </td>
    <td data-label={t('whatif.hypoFundingAvailable')}>
    {hideValues ? '—' : formatCurrencyValue(r.available, r.bucket)}
    </td>
    <td
    data-label={t('whatif.hypoFundingBalance')}
    className={
    r.required > 1e-9
    ? r.balance >= -1e-6
    ? 'whatIfHypoFundingBalance--ok'
    : 'whatIfHypoFundingBalance--short'
    : ''
    }
    >
    {hideValues
    ? '—'
    : r.required > 1e-9
    ? formatCurrencyValue(r.balance, r.bucket)
    : '—'}
    </td>
    </tr>
    ))}
    </tbody>
    </table>
    </div>
    <p className="whatIfHypoFundingVerdict" role="status">
    {hypoPurchaseFunding.covered
    ? t('whatif.hypoFundingCovered')
    : t('whatif.hypoFundingShortLead')}
    {!hypoPurchaseFunding.covered && !hideValues && hypoPurchaseFunding.shortBuckets.length > 0 ? (
    <span className="whatIfHypoFundingShortList">
    {' '}
    {hypoPurchaseFunding.shortBuckets.map(({ bucket, shortfall }, i) => (
    <span key={bucket}>
    {i > 0 ? t('whatif.hypoFundingShortSep') : ''}
    {t('whatif.hypoFundingShortPart', {
    amount: formatCurrencyValue(shortfall, bucket),
    })}
    </span>
    ))}
    </span>
    ) : null}
    </p>
    </div>
    )}
    <header className="whatIfHypoSectionHead">
    <div className="whatIfHypoSectionHeadRow">
    <span className="whatIfHypoBadge whatIfHypoBadge--buy">{t('whatif.hypoSectionBadgeBuy')}</span>
    <div className="whatIfHypoAddMenuWrap" ref={hypoBuyMenuWrapRef}>
    <button
    type="button"
    className="headerIconBtn whatIfIconBtn whatIfHypoAddMenuTrigger"
    aria-expanded={hypoBuyAddMenuOpen}
    aria-haspopup="menu"
    aria-label={t('whatif.hypoBuyAddMenuAria')}
    title={t('whatif.hypoBuyAddMenuAria')}
    onClick={() => setHypoBuyAddMenuOpen((o) => !o)}
    >
    +
    </button>
    {hypoBuyAddMenuOpen && (
    <div className="whatIfHypoAddMenu" role="menu">
    <button
    type="button"
    role="menuitem"
    className="whatIfHypoAddMenuItem"
    onClick={() => {
    setHypoBuyAddMenuOpen(false);
    setHypoBuyStockModalOpen(true);
    }}
    >
    {t('whatif.hypoBuyMenuStock')}
    </button>
    <button
    type="button"
    role="menuitem"
    className="whatIfHypoAddMenuItem"
    onClick={() => {
    setHypoBuyAddMenuOpen(false);
    setHypoBuyCryptoModalOpen(true);
    }}
    >
    {t('whatif.hypoBuyMenuCrypto')}
    </button>
    <button
    type="button"
    role="menuitem"
    className="whatIfHypoAddMenuItem"
    onClick={() => {
    setHypoBuyAddMenuOpen(false);
    setHypoBuyCsvModalOpen(true);
    }}
    >
    {t('whatif.hypoBuyMenuCsv')}
    </button>
    </div>
    )}
    </div>
    </div>
    </header>

    <div className="whatIfHypotheticalAggregateWrap whatIfHypotheticalAggregateWrap--buyCards">
    <div className="whatIfHypoAggregateDesktopTable">
    <div className="profitabilityTableWrap">
    <table className="profitabilityTable whatIfTable whatIfHypoAggDesktopTable whatIfHypoAggDesktopTable--buy">
    <thead>
    <tr>
    <th className="whatIfHypoAggDesktopExpandCol" scope="col" aria-label="expand">
    {' '}
    </th>
    <th scope="col">{t('portfolio.asset')}</th>
    <th scope="col">{t('portfolio.quantity')}</th>
    <th scope="col">{t('portfolio.totalCostBasis')}</th>
    <th scope="col">{t('portfolio.avgCostPerUnit')}</th>
    <th scope="col">{t('whatif.hypoAggregateLineCountLabel')}</th>
    <th
    className="whatIfHypoAggDesktopActionsCol"
    scope="col"
    aria-label={t('whatif.hypoAggActionsColumn')}
    >
    {' '}
    </th>
    </tr>
    </thead>
    <tbody>
    {aggregatedHypotheticalBuys.map((row) => {
    const aggKey = `${row.symbol}\0${row.currency}`;
    const isOpen = expandedHypoBuyKeys.has(aggKey);
    const lineCount = buyRows.reduce(
    (n, r) => n + (hypoBuyAggregateKey(r) === aggKey ? 1 : 0),
    0,
    );
    return (
    <Fragment key={aggKey}>
    <tr className="whatIfHypoAggParentRow">
    <td data-label="">
    <button
    type="button"
    className="headerIconBtn positionExpandBtn"
    onClick={() =>
    setExpandedHypoBuyKeys((prev) => {
    const next = new Set(prev);
    if (next.has(aggKey)) next.delete(aggKey);
    else next.add(aggKey);
    return next;
    })
    }
    disabled={lineCount === 0}
    aria-expanded={isOpen}
    aria-label={t('whatif.toggleHypotheticalBuyLines', { symbol: row.symbol })}
    title={
    isOpen
    ? t('whatif.hideHypotheticalBuyLines')
    : t('whatif.showHypotheticalBuyLines')
    }
    >
    {isOpen ? '▾' : '▸'}
    </button>
    </td>
    <td data-label={t('portfolio.asset')}>{row.symbol}</td>
    <td data-label={t('portfolio.quantity')}>
    {hideValues ? '—' : formatQty(row.totalQty)}
    </td>
    <td data-label={t('portfolio.totalCostBasis')}>
    {hideValues ? '—' : formatCurrencyValue(row.totalCost, row.currency)}
    </td>
    <td data-label={t('portfolio.avgCostPerUnit')}>
    {hideValues ? '—' : formatCurrencyValue(row.avgCost, row.currency)}
    </td>
    <td data-label={t('whatif.hypoAggregateLineCountLabel')}>{lineCount}</td>
    <td
    className="whatIfHypoAggDesktopActionsCol"
    data-label={t('whatif.hypoAggActionsColumn')}
    >
    <div className="whatIfHypoAggActionsCell">
    <button
    type="button"
    className="headerIconBtn whatIfIconBtn whatIfHypoAggAddBtn"
    onClick={() => openHypoBuyModalForAggregate(aggKey)}
    disabled={lineCount === 0 || !activeScenarioId || isBusy}
    aria-label={t('whatif.hypoAggQuickAddBuyAria', { symbol: row.symbol })}
    title={t('whatif.hypoAggQuickAddBuyAria', { symbol: row.symbol })}
    >
    +
    </button>
    <button
    type="button"
    className="headerIconBtn positionActionBtn positionActionBtnDanger"
    onClick={() => batchRemoveHypotheticalBuysForAggregate(aggKey, row.symbol)}
    disabled={lineCount === 0 || isBusy}
    aria-label={t('whatif.batchDeleteHypotheticalBuysAria', { symbol: row.symbol })}
    title={t('whatif.batchDeleteHypotheticalBuysAria', { symbol: row.symbol })}
    >
    ✕
    </button>
    </div>
    </td>
    </tr>
    {isOpen && lineCount > 0 && (
    <tr className="whatIfHypoAggNestedRow">
    <td colSpan={7}>
    <div className="whatIfHypoNestedTableWrap">
    <table className="whatIfHypoNestedLinesTable">
    <thead>
    <tr>
    <th scope="col">{t('whatif.simulatedBuyLinesSection')}</th>
    <th scope="col">{t('portfolio.quantity')}</th>
    <th scope="col">{t('modals.avgCostPerUnit')}</th>
    <th scope="col">{t('portfolio.totalCostBasis')}</th>
    <th scope="col">{t('whatif.hypoLineCommentLabel')}</th>
    <th scope="col">Filled</th>
    <th
    className="whatIfHypoNestedLinesTableActionsCol"
    scope="col"
    aria-label={t('modals.remove')}
    >
    {' '}
    </th>
    </tr>
    </thead>
    <tbody>
    {buyRows
    .map((r, index) => ({ r, index }))
    .filter(({ r }) => hypoBuyAggregateKey(r) === aggKey)
    .map(({ r, index }, i) => {
    const quoteCcy = hypotheticalBuyQuoteCurrency(r);
    const lineCost = num(r.qty) * num(r.buyPrice);
    const lineNo = i + 1;
    return (
      <tr key={r.id || `hypo-buy-${aggKey}-${index}`} style={r.filled ? { opacity: 0.45 } : undefined}>
        <td data-label={t('whatif.simulatedBuyLinesSection')}>
          {t('whatif.simulatedBuyLineLabel', { n: lineNo })}
        </td>
        <td data-label={t('portfolio.quantity')}>
          {hideValues ? '—' : formatQty(r.qty)}
        </td>
        <td data-label={t('modals.avgCostPerUnit')}>
          {hideValues
            ? '—'
            : formatCurrencyValue(r.buyPrice, quoteCcy)}
        </td>
        <td data-label={t('portfolio.totalCostBasis')}>
          {hideValues
            ? '—'
            : formatCurrencyValue(lineCost, quoteCcy)}
        </td>
        <td data-label={t('whatif.hypoLineCommentLabel')}>
          <textarea
            className="modalInput whatIfHypoLineCommentInput"
            rows={1}
            defaultValue={r.comment || ''}
            key={`${r.id}-${index}-buy-cmt`}
            placeholder={t('whatif.hypoLineCommentPlaceholder')}
            aria-label={t('whatif.hypoLineCommentLabel')}
            onBlur={(e) =>
              updateHypotheticalBuyComment(index, e.target.value)
            }
            disabled={isBusy}
          />
        </td>
        <td data-label="Filled" style={{ textAlign: 'center' }}>
          <input
            type="checkbox"
            checked={Boolean(r.filled)}
            onChange={() => toggleBuyRowFilled(index)}
            disabled={isBusy}
            aria-label="Mark as filled"
            title="Filled — exclude from scenario calculation"
          />
        </td>
        <td data-label={t('modals.remove')}>
          <div className="whatIfHypoLineActions">
            <button
              type="button"
              className="headerIconBtn positionActionBtn"
              onClick={() => openHypoLineEdit('buy', index)}
              disabled={isBusy}
              aria-label={t('whatif.hypoLineEditAria', { n: lineNo })}
              title={t('whatif.hypoLineEditAria', { n: lineNo })}
            >
              ✎
            </button>
            <button
              type="button"
              className="headerIconBtn positionActionBtn positionActionBtnDanger"
              onClick={() => removeBuyRow(index)}
              aria-label={t('modals.remove')}
              title={t('modals.remove')}
            >
              ✕
            </button>
          </div>
        </td>
      </tr>
    );
    })}
    </tbody>
    </table>
    </div>
    </td>
    </tr>
    )}
    </Fragment>
    );
    })}
    {aggregatedHypotheticalBuys.length === 0 && (
    <tr>
    <td colSpan={7}>{t('whatif.hypotheticalAggregateEmpty')}</td>
    </tr>
    )}
    </tbody>
    </table>
    </div>
    </div>
    <div className="whatIfHypoAggregateMobileCards">
    <div className="positionClassCards whatIfHypoBuyParentCards">
    {aggregatedHypotheticalBuys.map((row) => {
    const aggKey = `${row.symbol}\0${row.currency}`;
    const isOpen = expandedHypoBuyKeys.has(aggKey);
    const lineCount = buyRows.reduce(
    (n, r) => n + (hypoBuyAggregateKey(r) === aggKey ? 1 : 0),
    0,
    );
    return (
    <section
    key={aggKey}
    className="positionDetailCard whatIfHypoBuyParentCard"
    >
    <header>
    <div className="positionNameCol">
    <div className="positionMobileTitleRow">
    <button
    type="button"
    className="headerIconBtn positionExpandBtn"
    onClick={() =>
    setExpandedHypoBuyKeys((prev) => {
    const next = new Set(prev);
    if (next.has(aggKey)) next.delete(aggKey);
    else next.add(aggKey);
    return next;
    })
    }
    disabled={lineCount === 0}
    aria-expanded={isOpen}
    aria-label={t('whatif.toggleHypotheticalBuyLines', { symbol: row.symbol })}
    title={
    isOpen
    ? t('whatif.hideHypotheticalBuyLines')
    : t('whatif.showHypotheticalBuyLines')
    }
    >
    {isOpen ? '▾' : '▸'}
    </button>
    <h3>{row.symbol}</h3>
    </div>
    <span className="positionMarketMeta">
    {t('whatif.hypoAggregateBuyMeta', { count: lineCount })}
    </span>
    </div>
    <div className="positionPnlDock whatIfHypoAggregateDock">
    <strong>
    {hideValues ? '—' : formatCurrencyValue(row.totalCost, row.currency)}
    </strong>
    <span>{hideValues ? '—' : formatQty(row.totalQty)}</span>
    </div>
    </header>
    <div className="positionQuickGrid">
    <div className="positionQuickItem">
    <span>{t('portfolio.totalCostBasis')}</span>
    <strong>
    {hideValues ? '—' : formatCurrencyValue(row.totalCost, row.currency)}
    </strong>
    </div>
    <div className="positionQuickItem">
    <span>{t('portfolio.avgCostPerUnit')}</span>
    <strong>
    {hideValues ? '—' : formatCurrencyValue(row.avgCost, row.currency)}
    </strong>
    </div>
    <div className="positionQuickItem">
    <span>{t('portfolio.quantity')}</span>
    <strong>{hideValues ? '—' : formatQty(row.totalQty)}</strong>
    </div>
    <div className="positionQuickItem">
    <span>{t('whatif.hypoAggregateLineCountLabel')}</span>
    <strong>{lineCount}</strong>
    </div>
    </div>
    <dl className="positionMetaList whatIfHypoParentMetaActions">
    <div className="positionMetaRowWithActions whatIfHypoMetaRowActionsOnly">
    <div className="positionCardActionIcons">
    <button
    type="button"
    className="headerIconBtn whatIfIconBtn whatIfHypoAggAddBtn"
    onClick={() => openHypoBuyModalForAggregate(aggKey)}
    disabled={lineCount === 0 || !activeScenarioId || isBusy}
    aria-label={t('whatif.hypoAggQuickAddBuyAria', { symbol: row.symbol })}
    title={t('whatif.hypoAggQuickAddBuyAria', { symbol: row.symbol })}
    >
    +
    </button>
    <button
    type="button"
    className="headerIconBtn positionActionBtn positionActionBtnDanger"
    onClick={() => batchRemoveHypotheticalBuysForAggregate(aggKey, row.symbol)}
    disabled={lineCount === 0 || isBusy}
    aria-label={t('whatif.batchDeleteHypotheticalBuysAria', { symbol: row.symbol })}
    title={t('whatif.batchDeleteHypotheticalBuysAria', { symbol: row.symbol })}
    >
    ✕
    </button>
    </div>
    </div>
    </dl>
    {isOpen && (
    <div className="positionCardExpandedWrap">
    <div className="positionTxPanel positionTxPanel--mobile whatIfHypoNestedPanel">
    <section className="positionTxSection positionTxSection--purchases">
    <div className="positionTxSectionHeader">
    <strong>{t('whatif.simulatedBuyLinesSection')}</strong>
    </div>
    <div className="positionTxCards">
    {buyRows
    .map((r, index) => ({ r, index }))
    .filter(({ r }) => hypoBuyAggregateKey(r) === aggKey)
    .map(({ r, index }, i) => {
    const quoteCcy = hypotheticalBuyQuoteCurrency(r);
    const lineCost = num(r.qty) * num(r.buyPrice);
    const lineNo = i + 1;
    return (
    <div
    key={r.id || `hypo-buy-${aggKey}-${index}`}
    className="positionTxCard"
    style={r.filled ? { opacity: 0.45 } : undefined}
    >
    <div className="positionTxCardTitleRow">
    <strong>{t('whatif.simulatedBuyLineLabel', { n: lineNo })}</strong>
    <div className="whatIfHypoLineActions">
    <button
      type="button"
      className="headerIconBtn positionActionBtn"
      onClick={() => openHypoLineEdit('buy', index)}
      disabled={isBusy}
      aria-label={t('whatif.hypoLineEditAria', { n: lineNo })}
      title={t('whatif.hypoLineEditAria', { n: lineNo })}
    >
      ✎
    </button>
    <button
      type="button"
      className="headerIconBtn positionActionBtn positionActionBtnDanger"
      onClick={() => removeBuyRow(index)}
      aria-label={t('modals.remove')}
      title={t('modals.remove')}
    >
      ✕
    </button>
    </div>
    </div>
    <div className="positionTxCardGrid">
    <div>
    <span>{t('portfolio.quantity')}</span>
    <strong>{hideValues ? '—' : formatQty(r.qty)}</strong>
    </div>
    <div>
    <span>{t('modals.avgCostPerUnit')}</span>
    <strong>
      {hideValues
        ? '—'
        : formatCurrencyValue(r.buyPrice, quoteCcy)}
    </strong>
    </div>
    <div>
    <span>{t('portfolio.totalCostBasis')}</span>
    <strong>
      {hideValues
        ? '—'
        : formatCurrencyValue(lineCost, quoteCcy)}
    </strong>
    </div>
    </div>
    <label className="modalLabel whatIfHypoLineCommentMobileLabel">
    {t('whatif.hypoLineCommentLabel')}
    <textarea
    className="modalInput whatIfHypoLineCommentInput"
    rows={1}
    defaultValue={r.comment || ''}
    key={`${r.id}-${index}-buy-cmt-m`}
    placeholder={t('whatif.hypoLineCommentPlaceholder')}
    aria-label={t('whatif.hypoLineCommentLabel')}
    onBlur={(e) =>
      updateHypotheticalBuyComment(index, e.target.value)
    }
    disabled={isBusy}
    />
    </label>
    <div className="privacyToggle" style={{ marginTop: 6 }}>
    <input
    type="checkbox"
    id={`filled-m-${r.id}-${index}`}
    checked={Boolean(r.filled)}
    onChange={() => toggleBuyRowFilled(index)}
    disabled={isBusy}
    />
    <label htmlFor={`filled-m-${r.id}-${index}`}>
    Filled (exclude from scenario)
    </label>
    </div>
    </div>
    );
    })}
    </div>
    </section>
    </div>
    </div>
    )}
    </section>
    );
    })}
    {aggregatedHypotheticalBuys.length === 0 && (
    <p className="positionTxEmpty whatIfHypoAggregateEmpty">{t('whatif.noHypotheticalBuys')}</p>
    )}
    </div>
    </div>
    {aggregatedHypotheticalBuys.length > 0 &&
    hypotheticalAggregateCostSubtotals.map(([currency, totalCost]) => (
    <div
    key={`hypo-agg-subtotal-${currency}`}
    className="whatIfHypoSubtotalStrip whatIfHypoSubtotalStrip--buy"
    >
    <span className="whatIfHypoSubtotalStripLabel">
    {hypotheticalAggregateCostSubtotals.length > 1
    ? `${t('whatif.hypotheticalAggregateSubtotal')} (${currency})`
    : t('whatif.hypotheticalAggregateSubtotal')}
    </span>
    <strong className="whatIfHypoSubtotalStripValue">
    {hideValues ? '—' : formatCurrencyValue(totalCost, currency)}
    </strong>
    </div>
    ))}
    </div>
    </section>
  );
}
