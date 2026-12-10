import { normalizeText, sanitizeDecimalInput } from '../../utils/strings.js';

export default function StockBuyModal({
  addStockHypotheticalBuyToList,
  isLoadingStockSymbols,
  resetStockHypotheticalForm,
  setHypoBuyStockModalOpen,
  setStockForm,
  stockForm,
  stockHypotheticalQtyRef,
  stockSymbols,
  stockSymbolsSorted,
  t,
}) {
  return (
    <div
      className="modalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hypo-buy-stock-modal-title"
    >
      <section className="modalCard whatIfHypoBuyModalCard whatIfHypoBuyModalCard--stock">
        <header className="modalHeader">
          <h2 id="hypo-buy-stock-modal-title">{t('modals.addStockPosition')}</h2>
          <button
            type="button"
            className="modalCloseBtn"
            aria-label={t('modals.close')}
            onClick={() => setHypoBuyStockModalOpen(false)}
          >
            ✕
          </button>
        </header>
        <div className="modalBody">
          <label className="modalLabel">
            {t('modals.asset')}
            <input
              className="modalInput"
              value={stockForm.query}
              onChange={(e) => {
                const nextQuery = e.target.value;
                setStockForm((prev) => ({ ...prev, query: nextQuery, selectedSymbol: '' }));
              }}
              placeholder={t('modals.placeholderStock')}
            />
          </label>
          {!stockForm.selectedSymbol && normalizeText(stockForm.query) && (
            <div className="modalProductList">
              {isLoadingStockSymbols && <p className="modalHint">{t('modals.loadingSymbols')}</p>}
              {!isLoadingStockSymbols && stockSymbols.length === 0 && (
                <p className="modalHint">{t('modals.noMatchingStock')}</p>
              )}
              {!isLoadingStockSymbols && stockSymbols.length > 0 && (
                <ul>
                  {stockSymbolsSorted.map((item) => (
                    <li key={item.symbol}>
                      <button
                        type="button"
                        className="modalProductItem"
                        onClick={() =>
                          setStockForm((prev) => ({
                            ...prev,
                            selectedSymbol: item.symbol,
                            query: item.symbol,
                          }))
                        }
                      >
                        <span className="modalProductMain">{item.symbol}</span>
                        {item.securityName && (
                          <span className="modalProductSub">{item.securityName}</span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="modalGrid">
            <label className="modalLabel">
              {t('modals.quantity')}
              <input
                ref={stockHypotheticalQtyRef}
                className="modalInput"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={stockForm.qty}
                disabled={!stockForm.selectedSymbol}
                aria-disabled={!stockForm.selectedSymbol}
                onChange={(e) =>
                  setStockForm((prev) => ({
                    ...prev,
                    qty: sanitizeDecimalInput(e.target.value, { allowNegative: false }),
                  }))
                }
              />
            </label>
            <label className="modalLabel">
              {t('modals.avgCostPerUnit')}
              <input
                className="modalInput"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={stockForm.buyPrice}
                disabled={!stockForm.selectedSymbol}
                aria-disabled={!stockForm.selectedSymbol}
                onChange={(e) =>
                  setStockForm((prev) => ({
                    ...prev,
                    buyPrice: sanitizeDecimalInput(e.target.value, { allowNegative: false }),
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
              value={stockForm.comment}
              onChange={(e) =>
                setStockForm((prev) => ({ ...prev, comment: e.target.value }))
              }
              placeholder={t('whatif.hypoLineCommentPlaceholder')}
            />
          </label>
        </div>
        <footer className="modalFooter whatIfHypoBuyModalFooter">
          <button
            type="button"
            className="modalBtn secondary"
            onClick={() => setHypoBuyStockModalOpen(false)}
          >
            {t('modals.cancel')}
          </button>
          <button
            type="button"
            className="modalBtn secondary"
            onClick={() => {
              resetStockHypotheticalForm();
            }}
          >
            {t('whatif.hypoBuyModalClearForm')}
          </button>
          <button
            type="button"
            className="modalBtn"
            onClick={() => {
              if (addStockHypotheticalBuyToList()) setHypoBuyStockModalOpen(false);
            }}
          >
            {t('whatif.addHypotheticalBuyToList')}
          </button>
        </footer>
        <p className="modalDisclaimer">{t('modals.disclaimerStock')}</p>
      </section>
    </div>
  );
}
