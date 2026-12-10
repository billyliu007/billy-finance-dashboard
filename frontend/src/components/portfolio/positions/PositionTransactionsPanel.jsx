import { formatMaybeHidden, formatMoney, formatPercent, formatQty } from '../../../utils/formatters.js';

export default function PositionTransactionsPanel({
  formatAvgCost,
  formatPrice,
  hideValues,
  historyCountFor,
  item,
  onDeletePosition,
  onEditPosition,
  openRecordPurchase,
  openRecordSale,
  openSalesHistory,
  renderRecurringEdit,
  requestDeleteTx,
  setRecurringBuy,
  splitTxForItem,
  t,
  txErrorBySymbol,
  txLoadingBySymbol,
}) {
  return (
    <div className="positionTxPanel positionTxPanel--mobile">
      <section className="positionTxSection positionTxSection--base">
        <div className="positionTxSectionHeader">
          <strong>{t('portfolio.initialHolding')}</strong>
        </div>
        {(() => {
          const baseQty = Number(item.baseQty ?? 0);
          const baseAvg = Number(item.baseAvgCost ?? 0);
          const baseCost = Number(item.baseCost ?? baseQty * baseAvg) || 0;
          const price = Number(item.currentPrice ?? 0);
          const marketValue = baseQty * price;
          const pnl = marketValue - baseCost;
          const pnlPct = baseCost === 0 ? 0 : (pnl / baseCost) * 100;
          return (
            <div className="positionTxCards">
              <div className="positionTxCard">
                <div className="positionTxCardGrid">
                  <div>
                    <span>{t('portfolio.quantity')}</span>
                    <strong>{formatMaybeHidden(hideValues, formatQty, baseQty)}</strong>
                  </div>
                  <div>
                    <span>{t('portfolio.avgCostPerUnit')}</span>
                    <strong>{formatAvgCost(item, baseAvg)}</strong>
                  </div>
                  <div>
                    <span>{t('portfolio.costBasis')}</span>
                    <strong>{formatMaybeHidden(hideValues, formatMoney, baseCost)}</strong>
                  </div>
                  <div>
                    <span>{t('portfolio.marketValue')}</span>
                    <strong>{formatPrice(item, marketValue)}</strong>
                  </div>
                  <div>
                    <span>{t('portfolio.unrealizedGainLoss')}</span>
                    <strong className={pnl >= 0 ? 'pos' : 'neg'}>{formatMaybeHidden(hideValues, formatMoney, pnl)}</strong>
                  </div>
                  <div>
                    <span>{t('portfolio.unrealizedReturn')}</span>
                    <strong className={pnl >= 0 ? 'pos' : 'neg'}>{hideValues ? 'Hidden' : formatPercent(pnlPct)}</strong>
                  </div>
                </div>
                <div className="positionTxCardActions">
                  {onEditPosition && (
                    <button
                      type="button"
                      className="headerIconBtn positionActionBtn"
                      onClick={() =>
                        onEditPosition({
                          ...item,
                          qty: Number(item.baseQty ?? 0),
                          purchasePrice: Number(item.baseAvgCost ?? 0),
                        })
                      }
                      aria-label={`${t('portfolio.edit')} ${item.name}`}
                      title={t('portfolio.edit')}
                    >
                      ✎
                    </button>
                  )}
                  {onDeletePosition && (
                    <button
                      type="button"
                      className="headerIconBtn positionActionBtn positionActionBtnDanger"
                      onClick={() => onDeletePosition(item)}
                      aria-label={`${t('portfolio.delete')} ${item.name}`}
                      title={t('portfolio.delete')}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </section>

      <section className="positionTxSection positionTxSection--purchases">
        <div className="positionTxSectionHeader">
          <strong>{t('portfolio.purchases')}</strong>
          <span className="positionInlineActions">
            <button
              type="button"
              className="headerIconBtn positionActionBtn"
              onClick={() => setRecurringBuy({ position: item, transaction: null })}
              aria-label={t('recurring.add')}
              title={t('recurring.add')}
            >
              ↻
            </button>
            <button
              type="button"
              className="headerIconBtn positionActionBtn"
              onClick={() => openRecordPurchase(item)}
              aria-label="Add New Transaction"
              title="Add New Transaction"
            >
              +
            </button>
          </span>
        </div>
        {txLoadingBySymbol.get(String(item.symbol || item.key).toUpperCase()) && <p>{t('app.loading')}</p>}
        {txErrorBySymbol.get(String(item.symbol || item.key).toUpperCase()) && (
          <p className="error">{txErrorBySymbol.get(String(item.symbol || item.key).toUpperCase())}</p>
        )}
        {!txLoadingBySymbol.get(String(item.symbol || item.key).toUpperCase()) && (
          <div className="positionTxCards">
            {(() => {
              const { buys } = splitTxForItem(item);
              return buys.length === 0 ? (
              <p className="positionTxEmpty">{t('portfolio.noPurchasesYet')}</p>
              ) : (
              buys.map((tx) => {
                const qty = Number(tx.qty) || 0;
                const avgCost = Number(tx.avgCostPerUnit) || 0;
                const cost = qty * avgCost;
                const price = Number(item.currentPrice ?? 0);
                const marketValue = qty * price;
                const pnl = marketValue - cost;
                const pnlPct = cost === 0 ? 0 : (pnl / cost) * 100;
                return (
                  <div key={tx.id} className="positionTxCard">
                    <div className="positionTxCardTitleRow">
                      <strong>
                        {tx.txDate}
                        {tx.isRecurring && <span className="recurringName">↻ {tx.notes}</span>}
                      </strong>
                      <span className="positionInlineActions">
                      {renderRecurringEdit(item, tx)}
                      <button
                        type="button"
                        className="headerIconBtn positionActionBtn positionActionBtnDanger"
                        onClick={() => requestDeleteTx(item.symbol || item.key, tx.id, tx.type, tx)}
                        aria-label="Delete purchase"
                        title="Delete"
                      >
                        ✕
                      </button>
                      </span>
                    </div>
                    <div className="positionTxCardGrid">
                      <div>
                        <span>{t('portfolio.quantity')}</span>
                        <strong>{formatMaybeHidden(hideValues, formatQty, qty)}</strong>
                      </div>
                      <div>
                        <span>{t('portfolio.avgCostPerUnit')}</span>
                        <strong>{formatAvgCost(item, avgCost)}</strong>
                      </div>
                      <div>
                        <span>{t('portfolio.costBasis')}</span>
                        <strong>{formatMaybeHidden(hideValues, formatMoney, cost)}</strong>
                      </div>
                      <div>
                        <span>{t('portfolio.marketValue')}</span>
                        <strong>{formatPrice(item, marketValue)}</strong>
                      </div>
                      <div>
                        <span>{t('portfolio.unrealizedGainLoss')}</span>
                        <strong className={pnl >= 0 ? 'pos' : 'neg'}>{formatMaybeHidden(hideValues, formatMoney, pnl)}</strong>
                      </div>
                      <div>
                        <span>{t('portfolio.unrealizedReturn')}</span>
                        <strong className={pnl >= 0 ? 'pos' : 'neg'}>{hideValues ? 'Hidden' : formatPercent(pnlPct)}</strong>
                      </div>
                    </div>
                  </div>
                );
              })
              );
            })()}
          </div>
        )}
      </section>

      <section className="positionTxSection positionTxSection--sold">
        <div className="positionTxSectionHeader">
          <strong>
            {t('portfolio.sold')}
            {historyCountFor(item) > 0 && (
              <span className="positionTxHint" title={t('portfolio.realizedPlIncludesImportedHistoryTitle')}>
                + {t('portfolio.history')}
              </span>
            )}
          </strong>
          <button
            type="button"
            className="headerIconBtn positionActionBtn"
            onClick={() => openSalesHistory(item)}
            aria-label={t('portfolio.showSoldHistory')}
            title={t('portfolio.showSoldHistory')}
            style={{ marginLeft: 'auto' }}
          >
            <span className="positionTxIconWithBadge">
              ☰
              {historyCountFor(item) > 0 && <span className="positionTxBadge">{historyCountFor(item)}</span>}
            </span>
          </button>
          <button
            type="button"
            className="headerIconBtn positionActionBtn"
            onClick={() => openRecordSale(item)}
            aria-label={t('portfolio.addSale')}
            title={t('portfolio.addSale')}
          >
            +
          </button>
        </div>
        {txLoadingBySymbol.get(String(item.symbol || item.key).toUpperCase()) && <p>{t('app.loading')}</p>}
        {txErrorBySymbol.get(String(item.symbol || item.key).toUpperCase()) && (
          <p className="error">{txErrorBySymbol.get(String(item.symbol || item.key).toUpperCase())}</p>
        )}
        {!txLoadingBySymbol.get(String(item.symbol || item.key).toUpperCase()) && (
          <div className="positionTxCards">
            {(() => {
              const { sells } = splitTxForItem(item);
              return sells.length === 0 ? (
                <p className="positionTxEmpty">{t('portfolio.noSalesYet')}</p>
              ) : (
                sells.map((tx) => {
                  const qty = Number(tx.qty) || 0;
                  const sellPrice = Number(tx.avgCostPerUnit) || 0;
                  const feeFlat = Number(tx.feeFlat) || 0;
                  const proceeds = qty * sellPrice - feeFlat;
                  const basisPerUnit = Number(tx.costBasisPerUnit) || 0;
                  const costSold = qty * basisPerUnit;
                  const realized = proceeds - costSold;
                  const realizedPct = costSold === 0 ? 0 : (realized / costSold) * 100;
                  return (
                    <div key={tx.id} className="positionTxCard">
                      <div className="positionTxCardTitleRow">
                        <strong>{tx.txDate}</strong>
                        <button
                          type="button"
                          className="headerIconBtn positionActionBtn positionActionBtnDanger"
                          onClick={() => requestDeleteTx(item.symbol || item.key, tx.id, tx.type, tx)}
                          aria-label="Delete sale"
                          title="Delete"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="positionTxCardGrid">
                        <div>
                          <span>{t('portfolio.quantity')}</span>
                          <strong>{formatMaybeHidden(hideValues, formatQty, qty)}</strong>
                        </div>
                        <div>
                          <span>{t('modals.historyTableSellPrice')}</span>
                          <strong>{formatAvgCost(item, sellPrice)}</strong>
                        </div>
                        <div>
                          <span>{t('modals.historyTableCostPerUnit')}</span>
                          <strong>{formatAvgCost(item, basisPerUnit)}</strong>
                        </div>
                        <div>
                          <span>{t('modals.historyTableSaleAmount')}</span>
                          <strong>{formatMaybeHidden(hideValues, formatMoney, proceeds)}</strong>
                        </div>
                        <div>
                          <span>{t('modals.historyTableRealizedPl')}</span>
                          <strong className={realized >= 0 ? 'pos' : 'neg'}>{formatMaybeHidden(hideValues, formatMoney, realized)}</strong>
                        </div>
                        <div>
                          <span>{t('modals.historyTableRealizedReturn')}</span>
                          <strong className={realized >= 0 ? 'pos' : 'neg'}>{hideValues ? 'Hidden' : formatPercent(realizedPct)}</strong>
                        </div>
                      </div>
                    </div>
                  );
                })
              );
            })()}
          </div>
        )}
      </section>
    </div>
  );
}
