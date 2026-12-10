import { normalizeText, sanitizeDecimalInput } from '../../utils/strings.js';
import { marketPriceDefaultStringForSymbol, num } from './scenarioHelpers.js';
import { formatQty } from '../../utils/formatters.js';

export default function CryptoSellModal({
  addCryptoHypotheticalSellToList,
  cryptoSellForm,
  cryptoSellHoldingsOptions,
  cryptoSellQtyRef,
  handleCryptoSellPctChange,
  handleCryptoSellQtyChange,
  hideValues,
  hypotheticalBuyQtyForSymbol,
  hypotheticalSellQtyCommittedForSymbol,
  livePortfolioQtyForSymbol,
  portfolioTableRows,
  resetCryptoSellForm,
  sellFormAvailableQtyForSymbol,
  setCryptoSellForm,
  setHypoSellCryptoModalOpen,
  t,
}) {
  return (
    <div
      className="modalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hypo-sell-crypto-modal-title"
    >
      <section className="modalCard whatIfHypoSellModalCard">
        <header className="modalHeader">
          <h2 id="hypo-sell-crypto-modal-title">{t('whatif.hypoSellModalCryptoTitle')}</h2>
          <button
            type="button"
            className="modalCloseBtn"
            aria-label={t('modals.close')}
            onClick={() => setHypoSellCryptoModalOpen(false)}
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
                const sym = normalizeText(cryptoSellForm.selectedSymbol).toUpperCase();
                if (!sym) return '';
                return cryptoSellHoldingsOptions.some(
                  (r) => String(r.symbol || '').toUpperCase() === sym,
                )
                  ? sym
                  : '';
              })()}
              onChange={(e) => {
                const sym = normalizeText(e.target.value).toUpperCase();
                if (!sym) {
                  setCryptoSellForm((prev) => ({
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
                setCryptoSellForm((prev) => ({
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
              {cryptoSellHoldingsOptions.map((row) => {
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
          {cryptoSellHoldingsOptions.length === 0 ? (
            <p className="modalHint">{t('whatif.sellNoHoldingsWithQty')}</p>
          ) : null}
          {normalizeText(cryptoSellForm.selectedSymbol) ? (
            <p className="modalHint">
              {t('whatif.holdingQtyForSalesHint', {
                qty: formatQty(livePortfolioQtyForSymbol(cryptoSellForm.selectedSymbol)),
              })}
            </p>
          ) : null}
          <div className="modalGrid">
            <label className="modalLabel">
              {t('modals.quantity')}
              {(() => {
                const sym = normalizeText(cryptoSellForm.selectedSymbol).toUpperCase();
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
                ref={cryptoSellQtyRef}
                className="modalInput"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={cryptoSellForm.qty}
                onChange={handleCryptoSellQtyChange}
                disabled={!(sellFormAvailableQtyForSymbol(cryptoSellForm.selectedSymbol) > 0)}
                placeholder={
                  (() => {
                    const avail = sellFormAvailableQtyForSymbol(cryptoSellForm.selectedSymbol);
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
                value={cryptoSellForm.sellPct}
                onChange={handleCryptoSellPctChange}
                className="modalRange"
                disabled={!(sellFormAvailableQtyForSymbol(cryptoSellForm.selectedSymbol) > 0)}
              />
              <div className="modalRangeMeta">
                <strong>
                  {Number.isFinite(cryptoSellForm.sellPct)
                    ? `${Number(cryptoSellForm.sellPct).toFixed(1)}%`
                    : '0.0%'}
                </strong>
                <span>
                  {t('modals.qtyShort')} {cryptoSellForm.qty || '0'}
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
                value={cryptoSellForm.sellPrice}
                onChange={(e) =>
                  setCryptoSellForm((prev) => ({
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
              value={cryptoSellForm.comment}
              onChange={(e) =>
                setCryptoSellForm((prev) => ({ ...prev, comment: e.target.value }))
              }
              placeholder={t('whatif.hypoLineCommentPlaceholder')}
            />
          </label>
        </div>
        <footer className="modalFooter whatIfHypoBuyModalFooter">
          <button
            type="button"
            className="modalBtn secondary"
            onClick={() => setHypoSellCryptoModalOpen(false)}
          >
            {t('modals.cancel')}
          </button>
          <button
            type="button"
            className="modalBtn secondary"
            onClick={() => {
              resetCryptoSellForm();
            }}
          >
            {t('whatif.hypoBuyModalClearForm')}
          </button>
          <button
            type="button"
            className="modalBtn"
            onClick={() => {
              if (addCryptoHypotheticalSellToList()) setHypoSellCryptoModalOpen(false);
            }}
          >
            {t('whatif.addHypotheticalSellToList')}
          </button>
        </footer>
      </section>
    </div>
  );
}
