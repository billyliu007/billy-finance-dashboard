import { normalizeText, sanitizeDecimalInput } from '../../utils/strings.js';
import { marketPriceDefaultStringForSymbol, num } from './scenarioHelpers.js';
import { formatQty } from '../../utils/formatters.js';

export default function StockSellModal({
  addStockHypotheticalSellToList,
  handleStockSellPctChange,
  handleStockSellQtyChange,
  hideValues,
  hypotheticalBuyQtyForSymbol,
  hypotheticalSellQtyCommittedForSymbol,
  livePortfolioQtyForSymbol,
  portfolioTableRows,
  resetStockSellForm,
  sellFormAvailableQtyForSymbol,
  setHypoSellStockModalOpen,
  setStockSellForm,
  stockSellForm,
  stockSellHoldingsOptions,
  stockSellQtyRef,
  t,
}) {
  return (
    <div
      className="modalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hypo-sell-stock-modal-title"
    >
      <section className="modalCard whatIfHypoSellModalCard">
        <header className="modalHeader">
          <h2 id="hypo-sell-stock-modal-title">{t('whatif.hypoSellModalStockTitle')}</h2>
          <button
            type="button"
            className="modalCloseBtn"
            aria-label={t('modals.close')}
            onClick={() => setHypoSellStockModalOpen(false)}
          >
            ✕
          </button>
        </header>
        <div className="modalBody">
          <label className="modalLabel">
            {t('modals.asset')}
            <select
              className="modalSelect"
              value={(() => {
                const sym = normalizeText(stockSellForm.selectedSymbol).toUpperCase();
                if (!sym) return '';
                return stockSellHoldingsOptions.some(
                  (r) => String(r.symbol || '').toUpperCase() === sym,
                )
                  ? sym
                  : '';
              })()}
              onChange={(e) => {
                const sym = normalizeText(e.target.value).toUpperCase();
                if (!sym) {
                  setStockSellForm((prev) => ({
                    ...prev,
                    selectedSymbol: '',
                    qty: '',
                    sellPrice: '',
                    sellPct: 0,
                    comment: '',
                  }));
                  return;
                }
                const priceStr = marketPriceDefaultStringForSymbol(portfolioTableRows, sym);
                setStockSellForm((prev) => ({
                  ...prev,
                  selectedSymbol: sym,
                  sellPct: 0,
                  qty: '',
                  sellPrice: priceStr,
                  comment: '',
                }));
              }}
            >
              <option value="">{t('whatif.sellSelectHoldingPlaceholder')}</option>
              {stockSellHoldingsOptions.map((row) => {
                const sym = String(row.symbol || '').toUpperCase();
                const labelName = row.name && String(row.name) !== sym ? String(row.name) : '';
                return (
                  <option key={sym} value={sym}>
                    {labelName ? `${sym} — ${labelName}` : sym} ({formatQty(num(row.qty))})
                  </option>
                );
              })}
            </select>
          </label>
          {stockSellHoldingsOptions.length === 0 ? (
            <p className="modalHint">{t('whatif.sellNoHoldingsWithQty')}</p>
          ) : null}
          {normalizeText(stockSellForm.selectedSymbol) ? (
            <p className="modalHint">
              {t('whatif.holdingQtyForSalesHint', {
                qty: formatQty(livePortfolioQtyForSymbol(stockSellForm.selectedSymbol)),
              })}
            </p>
          ) : null}
          <div className="modalGrid">
            <label className="modalLabel">
              {t('modals.quantity')}
              {(() => {
                const sym = normalizeText(stockSellForm.selectedSymbol).toUpperCase();
                if (!sym) return null;
                const holding = livePortfolioQtyForSymbol(sym);
                const buys = hypotheticalBuyQtyForSymbol(sym);
                const sells = hypotheticalSellQtyCommittedForSymbol(sym);
                return (
                  <span className="modalHint" style={{ marginTop: 4 }}>
                    {hideValues
                      ? '(Holding: — + Simulated buy: — - Simulated sell: —)'
                      : `(Holding: ${formatQty(holding)} + Simulated buy: ${formatQty(buys)} - Simulated sell: ${formatQty(sells)})`}
                  </span>
                );
              })()}
              <input
                ref={stockSellQtyRef}
                className="modalInput"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={stockSellForm.qty}
                onChange={handleStockSellQtyChange}
                disabled={!(sellFormAvailableQtyForSymbol(stockSellForm.selectedSymbol) > 0)}
                placeholder={
                  (() => {
                    const avail = sellFormAvailableQtyForSymbol(stockSellForm.selectedSymbol);
                    if (!(avail > 0)) return '0';
                    return `≤ ${formatQty(avail)}`;
                  })()
                }
              />
            </label>
            <label className="modalLabel">
              {t('modals.sellPct')}
              <input
                type="range"
                min="0"
                max="100"
                step="0.1"
                value={stockSellForm.sellPct}
                onChange={handleStockSellPctChange}
                className="modalRange"
                disabled={!(sellFormAvailableQtyForSymbol(stockSellForm.selectedSymbol) > 0)}
              />
              <div className="modalRangeMeta">
                <strong>
                  {Number.isFinite(stockSellForm.sellPct)
                    ? `${Number(stockSellForm.sellPct).toFixed(1)}%`
                    : '0.0%'}
                </strong>
                <span>
                  {t('modals.qtyShort')} {stockSellForm.qty || '0'}
                </span>
              </div>
            </label>
            <label className="modalLabel whatIfHypoSellModalGridFull">
              {t('whatif.sellPricePerUnit')}
              <input
                className="modalInput"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={stockSellForm.sellPrice}
                onChange={(e) =>
                  setStockSellForm((prev) => ({
                    ...prev,
                    sellPrice: sanitizeDecimalInput(e.target.value, { allowNegative: false }),
                  }))
                }
              />
            </label>
          </div>
          <label className="modalLabel">
            {t('whatif.hypoModalCommentOptional')}
            <textarea
              className="modalInput whatIfHypoLineCommentInput"
              rows={1}
              value={stockSellForm.comment}
              onChange={(e) =>
                setStockSellForm((prev) => ({ ...prev, comment: e.target.value }))
              }
              placeholder={t('whatif.hypoLineCommentPlaceholder')}
            />
          </label>
        </div>
        <footer className="modalFooter whatIfHypoBuyModalFooter">
          <button
            type="button"
            className="modalBtn secondary"
            onClick={() => setHypoSellStockModalOpen(false)}
          >
            {t('modals.cancel')}
          </button>
          <button
            type="button"
            className="modalBtn secondary"
            onClick={() => {
              resetStockSellForm();
            }}
          >
            {t('whatif.hypoBuyModalClearForm')}
          </button>
          <button
            type="button"
            className="modalBtn"
            onClick={() => {
              if (addStockHypotheticalSellToList()) setHypoSellStockModalOpen(false);
            }}
          >
            {t('whatif.addHypotheticalSellToList')}
          </button>
        </footer>
      </section>
    </div>
  );
}
