import { hypoSellAggregateKey, hypotheticalBuyQuoteCurrency, num } from './scenarioHelpers.js';
import { Fragment } from 'react';
import { formatCurrencyValue, formatPercent, formatQty } from '../../utils/formatters.js';

export default function SimulatedSellsTab({
  activeScenarioId,
  aggregatedHypotheticalSellSummary,
  batchRemoveHypotheticalSellsForAggregate,
  expandedHypoSellKeys,
  hideValues,
  hypoSellAddMenuOpen,
  hypoSellMenuWrapRef,
  hypotheticalSellMetricsByIndex,
  hypotheticalSellSubtotalsByCurrency,
  isBusy,
  openHypoLineEdit,
  openHypoSellModalForAggregate,
  removeSellRow,
  sellRows,
  setExpandedHypoSellKeys,
  setHypoSellAddMenuOpen,
  setHypoSellCryptoModalOpen,
  setHypoSellCsvModalOpen,
  setHypoSellStockModalOpen,
  t,
  updateHypotheticalSellComment,
}) {
  return (
    <section className="whatIfSection whatIfSection--hypoSell">
    <header className="whatIfHypoSectionHead">
    <div className="whatIfHypoSectionHeadRow">
    <span className="whatIfHypoBadge whatIfHypoBadge--sell">{t('whatif.hypoSectionBadgeSell')}</span>
    <div className="whatIfHypoAddMenuWrap" ref={hypoSellMenuWrapRef}>
    <button
    type="button"
    className="headerIconBtn whatIfIconBtn whatIfHypoAddMenuTrigger whatIfHypoAddMenuTrigger--sell"
    aria-expanded={hypoSellAddMenuOpen}
    aria-haspopup="menu"
    aria-label={t('whatif.hypoSellAddMenuAria')}
    title={t('whatif.hypoSellAddMenuAria')}
    onClick={() => setHypoSellAddMenuOpen((o) => !o)}
    >
    +
    </button>
    {hypoSellAddMenuOpen && (
    <div className="whatIfHypoAddMenu whatIfHypoAddMenu--sell" role="menu">
    <button
    type="button"
    role="menuitem"
    className="whatIfHypoAddMenuItem"
    onClick={() => {
    setHypoSellAddMenuOpen(false);
    setHypoSellStockModalOpen(true);
    }}
    >
    {t('whatif.hypoSellMenuStock')}
    </button>
    <button
    type="button"
    role="menuitem"
    className="whatIfHypoAddMenuItem"
    onClick={() => {
    setHypoSellAddMenuOpen(false);
    setHypoSellCryptoModalOpen(true);
    }}
    >
    {t('whatif.hypoSellMenuCrypto')}
    </button>
    <button
    type="button"
    role="menuitem"
    className="whatIfHypoAddMenuItem"
    onClick={() => {
    setHypoSellAddMenuOpen(false);
    setHypoSellCsvModalOpen(true);
    }}
    >
    {t('whatif.hypoSellMenuCsv')}
    </button>
    </div>
    )}
    </div>
    </div>
    </header>

    <div className="whatIfHypotheticalAggregateWrap whatIfHypotheticalAggregateWrap--sellCards">
    <div className="whatIfHypoAggregateDesktopTable">
    <div className="profitabilityTableWrap">
    <table className="profitabilityTable whatIfTable whatIfHypoAggDesktopTable whatIfHypoAggDesktopTable--sell">
    <thead>
    <tr>
    <th className="whatIfHypoAggDesktopExpandCol" scope="col" aria-label="expand">
    {' '}
    </th>
    <th scope="col">{t('portfolio.asset')}</th>
    <th scope="col">{t('portfolio.quantity')}</th>
    <th scope="col">{t('modals.historyTableSellPrice')}</th>
    <th scope="col">{t('modals.historyTableSaleAmount')}</th>
    <th scope="col">{t('modals.historyTableRealizedPl')}</th>
    <th scope="col">{t('whatif.hypoAggregateSellLineCountLabel')}</th>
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
    {aggregatedHypotheticalSellSummary.map((row) => {
    const aggKey = `${row.symbol}\0${row.currency}`;
    const isOpen = expandedHypoSellKeys.has(aggKey);
    const lineCount = sellRows.reduce(
    (n, r) => n + (hypoSellAggregateKey(r) === aggKey ? 1 : 0),
    0,
    );
    const plPos = row.totalRealizedPl >= 0;
    return (
    <Fragment key={aggKey}>
    <tr className="whatIfHypoAggParentRow">
    <td data-label="">
    <button
    type="button"
    className="headerIconBtn positionExpandBtn"
    onClick={() =>
    setExpandedHypoSellKeys((prev) => {
    const next = new Set(prev);
    if (next.has(aggKey)) next.delete(aggKey);
    else next.add(aggKey);
    return next;
    })
    }
    disabled={lineCount === 0}
    aria-expanded={isOpen}
    aria-label={t('whatif.toggleHypotheticalSellLines', { symbol: row.symbol })}
    title={
    isOpen
    ? t('whatif.hideHypotheticalSellLines')
    : t('whatif.showHypotheticalSellLines')
    }
    >
    {isOpen ? '▾' : '▸'}
    </button>
    </td>
    <td data-label={t('portfolio.asset')}>{row.symbol}</td>
    <td data-label={t('portfolio.quantity')}>
    {hideValues ? '—' : formatQty(row.totalQty)}
    </td>
    <td data-label={t('modals.historyTableSellPrice')}>
    {hideValues ? '—' : formatCurrencyValue(row.avgSell, row.currency)}
    </td>
    <td data-label={t('modals.historyTableSaleAmount')}>
    {hideValues ? '—' : formatCurrencyValue(row.totalProceeds, row.currency)}
    </td>
    <td
    data-label={t('modals.historyTableRealizedPl')}
    className={plPos ? 'whatIfHypoAggPlPos' : 'whatIfHypoAggPlNeg'}
    >
    <div className="whatIfHypoAggPlCell">
    <span>
    {hideValues ? '—' : formatCurrencyValue(row.totalRealizedPl, row.currency)}
    </span>
    <span className="whatIfHypoAggPlPct">
    {hideValues ? '—' : formatPercent(row.realizedPct)}
    </span>
    </div>
    </td>
    <td data-label={t('whatif.hypoAggregateSellLineCountLabel')}>{lineCount}</td>
    <td
    className="whatIfHypoAggDesktopActionsCol"
    data-label={t('whatif.hypoAggActionsColumn')}
    >
    <div className="whatIfHypoAggActionsCell">
    <button
    type="button"
    className="headerIconBtn whatIfIconBtn whatIfHypoAggAddBtn"
    onClick={() => openHypoSellModalForAggregate(aggKey)}
    disabled={lineCount === 0 || !activeScenarioId || isBusy}
    aria-label={t('whatif.hypoAggQuickAddSellAria', { symbol: row.symbol })}
    title={t('whatif.hypoAggQuickAddSellAria', { symbol: row.symbol })}
    >
    +
    </button>
    <button
    type="button"
    className="headerIconBtn positionActionBtn positionActionBtnDanger"
    onClick={() => batchRemoveHypotheticalSellsForAggregate(aggKey, row.symbol)}
    disabled={lineCount === 0 || isBusy}
    aria-label={t('whatif.batchDeleteHypotheticalSalesAria', { symbol: row.symbol })}
    title={t('whatif.batchDeleteHypotheticalSalesAria', { symbol: row.symbol })}
    >
    ✕
    </button>
    </div>
    </td>
    </tr>
    {isOpen && lineCount > 0 && (
    <tr className="whatIfHypoAggNestedRow">
    <td colSpan={8}>
    <div className="whatIfHypoNestedTableWrap">
    <table className="whatIfHypoNestedLinesTable">
    <thead>
    <tr>
    <th scope="col">{t('whatif.simulatedSellLinesSection')}</th>
    <th scope="col">{t('modals.historyTableQty')}</th>
    <th scope="col">{t('modals.historyTableSellPrice')}</th>
    <th scope="col">{t('modals.historyTableCostPerUnit')}</th>
    <th scope="col">{t('modals.historyTableSaleAmount')}</th>
    <th scope="col">{t('modals.historyTableRealizedPl')}</th>
    <th scope="col">{t('modals.historyTableRealizedReturn')}</th>
    <th scope="col">{t('whatif.hypoLineCommentLabel')}</th>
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
    {sellRows
    .map((r, index) => ({ r, index }))
    .filter(({ r }) => hypoSellAggregateKey(r) === aggKey)
    .map(({ r, index }, i) => {
    const quoteCcy = hypotheticalBuyQuoteCurrency(r);
    const metrics = hypotheticalSellMetricsByIndex[index];
    const proceeds =
     metrics?.proceeds ?? Math.max(0, num(r.qty) * num(r.sellPrice));
    const costPu = metrics?.costPerUnit ?? 0;
    const realizedPl = metrics?.realizedPl ?? 0;
    const realizedPct = metrics?.realizedReturnPct ?? 0;
    const lineNo = i + 1;
    const linePlPos = realizedPl >= 0;
    return (
     <tr key={r.id || `hypo-sell-${aggKey}-${index}`}>
       <td data-label={t('whatif.simulatedSellLinesSection')}>
         {t('whatif.simulatedSellLineLabel', { n: lineNo })}
       </td>
       <td data-label={t('modals.historyTableQty')}>
         {hideValues ? '—' : formatQty(r.qty)}
       </td>
       <td data-label={t('modals.historyTableSellPrice')}>
         {hideValues
           ? '—'
           : formatCurrencyValue(r.sellPrice, quoteCcy)}
       </td>
       <td data-label={t('modals.historyTableCostPerUnit')}>
         {hideValues ? '—' : formatCurrencyValue(costPu, quoteCcy)}
       </td>
       <td data-label={t('modals.historyTableSaleAmount')}>
         {hideValues
           ? '—'
           : formatCurrencyValue(proceeds, quoteCcy)}
       </td>
       <td
         data-label={t('modals.historyTableRealizedPl')}
         className={linePlPos ? 'whatIfHypoAggPlPos' : 'whatIfHypoAggPlNeg'}
       >
         {hideValues ? '—' : formatCurrencyValue(realizedPl, quoteCcy)}
       </td>
       <td
         data-label={t('modals.historyTableRealizedReturn')}
         className={linePlPos ? 'whatIfHypoAggPlPos' : 'whatIfHypoAggPlNeg'}
       >
         {hideValues ? '—' : formatPercent(realizedPct)}
       </td>
       <td data-label={t('whatif.hypoLineCommentLabel')}>
         <textarea
           className="modalInput whatIfHypoLineCommentInput"
           rows={1}
           defaultValue={r.comment || ''}
           key={`${r.id}-${index}-sell-cmt`}
           placeholder={t('whatif.hypoLineCommentPlaceholder')}
           aria-label={t('whatif.hypoLineCommentLabel')}
           onBlur={(e) =>
             updateHypotheticalSellComment(index, e.target.value)
           }
           disabled={isBusy}
         />
       </td>
       <td data-label={t('modals.remove')}>
         <div className="whatIfHypoLineActions">
           <button
             type="button"
             className="headerIconBtn positionActionBtn"
             onClick={() => openHypoLineEdit('sell', index)}
             disabled={isBusy}
             aria-label={t('whatif.hypoLineEditAria', { n: lineNo })}
             title={t('whatif.hypoLineEditAria', { n: lineNo })}
           >
             ✎
           </button>
           <button
             type="button"
             className="headerIconBtn positionActionBtn positionActionBtnDanger"
             onClick={() => removeSellRow(index)}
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
    {aggregatedHypotheticalSellSummary.length === 0 && (
    <tr>
    <td colSpan={8}>{t('whatif.hypotheticalSalesAggregateEmpty')}</td>
    </tr>
    )}
    </tbody>
    </table>
    </div>
    </div>
    <div className="whatIfHypoAggregateMobileCards">
    <div className="positionClassCards whatIfHypoSellParentCards">
    {aggregatedHypotheticalSellSummary.map((row) => {
    const aggKey = `${row.symbol}\0${row.currency}`;
    const isOpen = expandedHypoSellKeys.has(aggKey);
    const lineCount = sellRows.reduce(
    (n, r) => n + (hypoSellAggregateKey(r) === aggKey ? 1 : 0),
    0,
    );
    const plPos = row.totalRealizedPl >= 0;
    return (
    <section
    key={aggKey}
    className="positionDetailCard whatIfHypoSellParentCard"
    >
    <header>
    <div className="positionNameCol">
    <div className="positionMobileTitleRow">
    <button
    type="button"
    className="headerIconBtn positionExpandBtn"
    onClick={() =>
    setExpandedHypoSellKeys((prev) => {
    const next = new Set(prev);
    if (next.has(aggKey)) next.delete(aggKey);
    else next.add(aggKey);
    return next;
    })
    }
    disabled={lineCount === 0}
    aria-expanded={isOpen}
    aria-label={t('whatif.toggleHypotheticalSellLines', { symbol: row.symbol })}
    title={
    isOpen
    ? t('whatif.hideHypotheticalSellLines')
    : t('whatif.showHypotheticalSellLines')
    }
    >
    {isOpen ? '▾' : '▸'}
    </button>
    <h3>{row.symbol}</h3>
    </div>
    <span className="positionMarketMeta">
    {t('whatif.hypoAggregateSellMeta', { count: lineCount })}
    </span>
    </div>
    <div
    className={`positionPnlDock whatIfHypoAggregateDock whatIfHypoAggregateDock--sell${
    plPos ? ' pos' : ' neg'
    }`}
    >
    <strong>
    {hideValues ? '—' : formatCurrencyValue(row.totalRealizedPl, row.currency)}
    </strong>
    <span>{hideValues ? '—' : formatPercent(row.realizedPct)}</span>
    </div>
    </header>
    <div className="positionQuickGrid">
    <div className="positionQuickItem">
    <span>{t('portfolio.quantity')}</span>
    <strong>{hideValues ? '—' : formatQty(row.totalQty)}</strong>
    </div>
    <div className="positionQuickItem">
    <span>{t('modals.historyTableSellPrice')}</span>
    <strong>
    {hideValues ? '—' : formatCurrencyValue(row.avgSell, row.currency)}
    </strong>
    </div>
    <div className="positionQuickItem">
    <span>{t('modals.historyTableSaleAmount')}</span>
    <strong>
    {hideValues ? '—' : formatCurrencyValue(row.totalProceeds, row.currency)}
    </strong>
    </div>
    <div className="positionQuickItem">
    <span>{t('whatif.hypoAggregateSellLineCountLabel')}</span>
    <strong>{lineCount}</strong>
    </div>
    </div>
    <dl className="positionMetaList whatIfHypoParentMetaActions">
    <div className="positionMetaRowWithActions whatIfHypoMetaRowActionsOnly">
    <div className="positionCardActionIcons">
    <button
    type="button"
    className="headerIconBtn whatIfIconBtn whatIfHypoAggAddBtn"
    onClick={() => openHypoSellModalForAggregate(aggKey)}
    disabled={lineCount === 0 || !activeScenarioId || isBusy}
    aria-label={t('whatif.hypoAggQuickAddSellAria', { symbol: row.symbol })}
    title={t('whatif.hypoAggQuickAddSellAria', { symbol: row.symbol })}
    >
    +
    </button>
    <button
    type="button"
    className="headerIconBtn positionActionBtn positionActionBtnDanger"
    onClick={() => batchRemoveHypotheticalSellsForAggregate(aggKey, row.symbol)}
    disabled={lineCount === 0 || isBusy}
    aria-label={t('whatif.batchDeleteHypotheticalSalesAria', { symbol: row.symbol })}
    title={t('whatif.batchDeleteHypotheticalSalesAria', { symbol: row.symbol })}
    >
    ✕
    </button>
    </div>
    </div>
    </dl>
    {isOpen && (
    <div className="positionCardExpandedWrap">
    <div className="positionTxPanel positionTxPanel--mobile whatIfHypoNestedPanel">
    <section className="positionTxSection positionTxSection--sold">
    <div className="positionTxSectionHeader">
    <strong>{t('whatif.simulatedSellLinesSection')}</strong>
    </div>
    <div className="positionTxCards">
    {sellRows
    .map((r, index) => ({ r, index }))
    .filter(({ r }) => hypoSellAggregateKey(r) === aggKey)
    .map(({ r, index }, i) => {
    const quoteCcy = hypotheticalBuyQuoteCurrency(r);
    const metrics = hypotheticalSellMetricsByIndex[index];
    const proceeds =
    metrics?.proceeds ?? Math.max(0, num(r.qty) * num(r.sellPrice));
    const costPu = metrics?.costPerUnit ?? 0;
    const realizedPl = metrics?.realizedPl ?? 0;
    const realizedPct = metrics?.realizedReturnPct ?? 0;
    const lineNo = i + 1;
    return (
    <div
    key={r.id || `hypo-sell-${aggKey}-${index}`}
    className="positionTxCard"
    >
    <div className="positionTxCardTitleRow">
    <strong>{t('whatif.simulatedSellLineLabel', { n: lineNo })}</strong>
    <div className="whatIfHypoLineActions">
    <button
     type="button"
     className="headerIconBtn positionActionBtn"
     onClick={() => openHypoLineEdit('sell', index)}
     disabled={isBusy}
     aria-label={t('whatif.hypoLineEditAria', { n: lineNo })}
     title={t('whatif.hypoLineEditAria', { n: lineNo })}
    >
     ✎
    </button>
    <button
     type="button"
     className="headerIconBtn positionActionBtn positionActionBtnDanger"
     onClick={() => removeSellRow(index)}
     aria-label={t('modals.remove')}
     title={t('modals.remove')}
    >
     ✕
    </button>
    </div>
    </div>
    <div className="positionTxCardGrid">
    <div>
    <span>{t('modals.historyTableQty')}</span>
    <strong>{hideValues ? '—' : formatQty(r.qty)}</strong>
    </div>
    <div>
    <span>{t('modals.historyTableSellPrice')}</span>
    <strong>
     {hideValues
       ? '—'
       : formatCurrencyValue(r.sellPrice, quoteCcy)}
    </strong>
    </div>
    <div>
    <span>{t('modals.historyTableCostPerUnit')}</span>
    <strong>
     {hideValues
       ? '—'
       : formatCurrencyValue(costPu, quoteCcy)}
    </strong>
    </div>
    <div>
    <span>{t('modals.historyTableSaleAmount')}</span>
    <strong>
     {hideValues
       ? '—'
       : formatCurrencyValue(proceeds, quoteCcy)}
    </strong>
    </div>
    <div>
    <span>{t('modals.historyTableRealizedPl')}</span>
    <strong className={realizedPl >= 0 ? 'pos' : 'neg'}>
     {hideValues
       ? '—'
       : formatCurrencyValue(realizedPl, quoteCcy)}
    </strong>
    </div>
    <div>
    <span>{t('modals.historyTableRealizedReturn')}</span>
    <strong className={realizedPl >= 0 ? 'pos' : 'neg'}>
     {hideValues ? '—' : formatPercent(realizedPct)}
    </strong>
    </div>
    </div>
    <label className="modalLabel whatIfHypoLineCommentMobileLabel">
    {t('whatif.hypoLineCommentLabel')}
    <textarea
    className="modalInput whatIfHypoLineCommentInput"
    rows={1}
    defaultValue={r.comment || ''}
    key={`${r.id}-${index}-sell-cmt-m`}
    placeholder={t('whatif.hypoLineCommentPlaceholder')}
    aria-label={t('whatif.hypoLineCommentLabel')}
    onBlur={(e) =>
     updateHypotheticalSellComment(index, e.target.value)
    }
    disabled={isBusy}
    />
    </label>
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
    {aggregatedHypotheticalSellSummary.length === 0 && (
    <p className="positionTxEmpty whatIfHypoAggregateEmpty">{t('whatif.noHypotheticalSales')}</p>
    )}
    </div>
    </div>
    {aggregatedHypotheticalSellSummary.length > 0 &&
    hypotheticalSellSubtotalsByCurrency.map((sub) => (
    <div
    key={`sell-agg-subtotal-${sub.currency}`}
    className="whatIfHypoSubtotalStrip whatIfHypoSubtotalStrip--sell"
    >
    <span className="whatIfHypoSubtotalStripLabel">
    {hypotheticalSellSubtotalsByCurrency.length > 1
    ? `${t('whatif.hypotheticalAggregateSubtotal')} (${sub.currency})`
    : t('whatif.hypotheticalAggregateSubtotal')}
    </span>
    <strong className="whatIfHypoSubtotalStripValue">
    {hideValues ? '—' : formatCurrencyValue(sub.totalProceeds, sub.currency)}
    </strong>
    </div>
    ))}
    </div>
    </section>
  );
}
