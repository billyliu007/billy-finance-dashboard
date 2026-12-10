import { formatCurrencyValue, formatQty } from '../../utils/formatters.js';
import { sanitizeDecimalInput } from '../../utils/strings.js';
import { num } from './scenarioHelpers.js';

export default function LineEditModal({
  findHypoLineEditIndex,
  hideValues,
  hypoLineEdit,
  isBusy,
  saveHypoLineEdit,
  sellFormAvailableQtyForSymbol,
  sellRows,
  setHypoLineEdit,
  t,
}) {
  return (
    <div
      className="modalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hypo-line-edit-modal-title"
    >
      <section className="modalCard whatIfHypoBuyModalCard">
        <header className="modalHeader">
          <h2 id="hypo-line-edit-modal-title">
            {t(hypoLineEdit.kind === 'sell' ? 'whatif.hypoSellLineEditTitle' : 'whatif.hypoBuyLineEditTitle', {
              symbol: hypoLineEdit.symbol,
            })}
          </h2>
          <button
            type="button"
            className="modalCloseBtn"
            aria-label={t('modals.close')}
            onClick={() => setHypoLineEdit(null)}
          >
            ✕
          </button>
        </header>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveHypoLineEdit();
          }}
        >
          <div className="modalBody">
            <label className="modalLabel">
              {t('modals.asset')}
              <input
                className="modalInput"
                value={`${hypoLineEdit.symbol} (${hypoLineEdit.quoteCcy})`}
                readOnly
                disabled
              />
            </label>
            {hypoLineEdit.kind === 'sell' && !hideValues ? (
              <p className="modalHint">
                {t('whatif.hypoLineEditSellAvailableHint', {
                  qty: formatQty(
                    sellFormAvailableQtyForSymbol(
                      hypoLineEdit.symbol,
                      sellRows[findHypoLineEditIndex(sellRows, hypoLineEdit)]?.id ?? hypoLineEdit.id,
                    ),
                  ),
                })}
              </p>
            ) : null}
            <div className="modalGrid">
              <label className="modalLabel">
                {t('modals.quantity')}
                <input
                  className="modalInput"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  autoFocus
                  value={hypoLineEdit.qty}
                  onChange={(e) =>
                    setHypoLineEdit((prev) => ({
                      ...prev,
                      qty: sanitizeDecimalInput(e.target.value, { allowNegative: false }),
                      error: '',
                    }))
                  }
                />
              </label>
              <label className="modalLabel">
                {hypoLineEdit.kind === 'sell' ? t('whatif.sellPricePerUnit') : t('modals.avgCostPerUnit')}
                <input
                  className="modalInput"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={hypoLineEdit.price}
                  onChange={(e) =>
                    setHypoLineEdit((prev) => ({
                      ...prev,
                      price: sanitizeDecimalInput(e.target.value, { allowNegative: false }),
                      error: '',
                    }))
                  }
                />
              </label>
            </div>
            {(() => {
              const total = num(hypoLineEdit.qty) * num(hypoLineEdit.price);
              return (
                <p className="modalHint">
                  {hypoLineEdit.kind === 'sell'
                    ? t('modals.historyTableSaleAmount')
                    : t('portfolio.totalCostBasis')}
                  : {hideValues ? '—' : formatCurrencyValue(total, hypoLineEdit.quoteCcy)}
                </p>
              );
            })()}
            <label className="modalLabel">
              {t('whatif.hypoModalCommentOptional')}
              <textarea
                className="modalInput whatIfHypoLineCommentInput"
                rows={2}
                value={hypoLineEdit.comment}
                onChange={(e) => setHypoLineEdit((prev) => ({ ...prev, comment: e.target.value }))}
                placeholder={t('whatif.hypoLineCommentPlaceholder')}
              />
            </label>
            {hypoLineEdit.error ? (
              <p className="error" role="alert">
                {hypoLineEdit.error}
              </p>
            ) : null}
          </div>
          <footer className="modalFooter whatIfHypoBuyModalFooter">
            <button type="button" className="modalBtn secondary" onClick={() => setHypoLineEdit(null)}>
              {t('modals.cancel')}
            </button>
            <button type="submit" className="modalBtn" disabled={isBusy}>
              {t('whatif.hypoLineEditSave')}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
