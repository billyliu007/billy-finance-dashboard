import { normalizeText, sanitizeDecimalInput } from '../../utils/strings.js';

export default function CryptoBuyModal({
  addCryptoHypotheticalBuyToList,
  cryptoForm,
  cryptoHypotheticalQtyRef,
  cryptoProducts,
  isLoadingCryptoProducts,
  resetCryptoHypotheticalForm,
  setCryptoForm,
  setHypoBuyCryptoModalOpen,
  t,
}) {
  return (
    <div
      className="modalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hypo-buy-crypto-modal-title"
    >
      <section className="modalCard whatIfHypoBuyModalCard whatIfHypoBuyModalCard--crypto">
        <header className="modalHeader">
          <h2 id="hypo-buy-crypto-modal-title">{t('modals.addCryptoPosition')}</h2>
          <button
            type="button"
            className="modalCloseBtn"
            aria-label={t('modals.close')}
            onClick={() => setHypoBuyCryptoModalOpen(false)}
          >
            ✕
          </button>
        </header>
        <div className="modalBody">
          <label className="modalLabel">
            {t('modals.asset')}
            <input
              className="modalInput"
              value={cryptoForm.query}
              onChange={(e) => {
                const nextQuery = e.target.value;
                setCryptoForm((prev) => ({ ...prev, query: nextQuery, selectedProductId: '' }));
              }}
              placeholder={t('modals.placeholderCrypto')}
            />
          </label>
          {!cryptoForm.selectedProductId && normalizeText(cryptoForm.query) && (
            <div className="modalProductList">
              {isLoadingCryptoProducts && <p className="modalHint">{t('modals.loadingProducts')}</p>}
              {!isLoadingCryptoProducts && cryptoProducts.length === 0 && (
                <p className="modalHint">{t('modals.noMatchingCrypto')}</p>
              )}
              {!isLoadingCryptoProducts && cryptoProducts.length > 0 && (
                <ul>
                  {cryptoProducts.map((item) => (
                    <li key={item.productId}>
                      <button
                        type="button"
                        className="modalProductItem"
                        onClick={() =>
                          setCryptoForm((prev) => ({
                            ...prev,
                            selectedProductId: item.productId,
                            query: item.productId,
                          }))
                        }
                      >
                        <span className="modalProductMain">
                          {item.baseCurrency}/{item.quoteCurrency}
                        </span>
                        <span className="modalProductSub">{item.productId}</span>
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
                ref={cryptoHypotheticalQtyRef}
                className="modalInput"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={cryptoForm.qty}
                disabled={!cryptoForm.selectedProductId}
                aria-disabled={!cryptoForm.selectedProductId}
                onChange={(e) =>
                  setCryptoForm((prev) => ({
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
                value={cryptoForm.buyPrice}
                disabled={!cryptoForm.selectedProductId}
                aria-disabled={!cryptoForm.selectedProductId}
                onChange={(e) =>
                  setCryptoForm((prev) => ({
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
              value={cryptoForm.comment}
              onChange={(e) =>
                setCryptoForm((prev) => ({ ...prev, comment: e.target.value }))
              }
              placeholder={t('whatif.hypoLineCommentPlaceholder')}
            />
          </label>
        </div>
        <footer className="modalFooter whatIfHypoBuyModalFooter">
          <button
            type="button"
            className="modalBtn secondary"
            onClick={() => setHypoBuyCryptoModalOpen(false)}
          >
            {t('modals.cancel')}
          </button>
          <button
            type="button"
            className="modalBtn secondary"
            onClick={() => {
              resetCryptoHypotheticalForm();
            }}
          >
            {t('whatif.hypoBuyModalClearForm')}
          </button>
          <button
            type="button"
            className="modalBtn"
            onClick={() => {
              if (addCryptoHypotheticalBuyToList()) setHypoBuyCryptoModalOpen(false);
            }}
          >
            {t('whatif.addHypotheticalBuyToList')}
          </button>
        </footer>
        <p className="modalDisclaimer">{t('modals.disclaimerCrypto')}</p>
      </section>
    </div>
  );
}
