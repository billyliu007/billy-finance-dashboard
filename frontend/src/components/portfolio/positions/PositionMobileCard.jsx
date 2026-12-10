import { formatMaybeHidden, formatMoney, formatPercent, formatPercentUnsigned, formatQty } from '../../../utils/formatters.js';

export default function PositionMobileCard({
  expanded,
  formatAvgCost,
  formatPrice,
  hideValues,
  item,
  onDeletePosition,
  renderArchiveBtn,
  renderExpandedPanel,
  t,
  toggleExpanded,
}) {
  return (
    <section className="positionDetailCard">
      <header>
        <div className="positionNameCol">
          <div className="positionMobileTitleRow">
            <button
              type="button"
              className="headerIconBtn positionExpandBtn"
              onClick={() => toggleExpanded(item)}
              aria-label="Toggle purchases"
              title={expanded.has(String(item.symbol || item.key).toUpperCase()) ? 'Hide purchases' : 'Show purchases'}
            >
              {expanded.has(String(item.symbol || item.key).toUpperCase()) ? '▾' : '▸'}
            </button>
          <h3>{item.name}</h3>
          </div>
          <span className="positionMarketMeta">
            {item.currency || 'USD'} · Mkt {formatPrice(item, item.currentPrice)}
          </span>
        </div>
        <div className={`positionPnlDock ${item.pnl >= 0 ? 'pos' : 'neg'}`}>
          <strong>{formatMaybeHidden(hideValues, formatMoney, item.pnl)}</strong>
          <span>{formatMaybeHidden(hideValues, formatPercent, item.pnlPct)}</span>
        </div>
      </header>
      <div className="positionQuickGrid">
        <div className="positionQuickItem">
          <span>{t('portfolio.marketValue')}</span>
          <strong>{formatPrice(item, item.currentValue)}</strong>
        </div>
        <div className="positionQuickItem">
          <span>{t('portfolio.costBasis')}</span>
          <strong>{formatMaybeHidden(hideValues, formatMoney, item.totalPurchaseCost)}</strong>
        </div>
        <div className="positionQuickItem">
          <span>{t('portfolio.quantity')}</span>
          <strong>{formatMaybeHidden(hideValues, formatQty, item.qty)}</strong>
        </div>
        <div className="positionQuickItem">
          <span>{t('portfolio.avgCostPerUnit')}</span>
          <strong>{formatAvgCost(item, item.purchasePrice)}</strong>
        </div>
      </div>
      <dl className="positionMetaList">
        <div className="positionMetaRowWithActions">
          <div>
            <dt>{t('portfolio.portfolioWeight')}</dt>
            <dd>{formatPercentUnsigned(item.weightPct)}</dd>
          </div>
          {onDeletePosition && (
            <div className="positionCardActionIcons">
              {renderArchiveBtn(item)}
              <button
                type="button"
                className="headerIconBtn positionActionBtn positionActionBtnDanger"
                onClick={() => onDeletePosition(item)}
                aria-label={`Delete ${item.name}`}
                title="Delete"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      </dl>
      {expanded.has(String(item.symbol || item.key).toUpperCase()) && (
        <div className="positionCardExpandedWrap">
          {renderExpandedPanel(item)}
        </div>
      )}
    </section>
  );
}
