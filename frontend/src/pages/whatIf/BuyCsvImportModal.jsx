

export default function BuyCsvImportModal({
  activeScenarioId,
  hypoBuyCsvText,
  importHypotheticalBuysFromCsv,
  isBusy,
  setHypoBuyCsvModalOpen,
  setHypoBuyCsvText,
  t,
}) {
  return (
    <div
      className="modalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hypo-buy-csv-modal-title"
    >
      <section className="modalCard modalCard--wide whatIfHypoBuyModalCard whatIfHypoBuyModalCard--csv">
        <header className="modalHeader">
          <h2 id="hypo-buy-csv-modal-title">{t('whatif.hypoBuyCsvTitle')}</h2>
          <button
            type="button"
            className="modalCloseBtn"
            aria-label={t('modals.close')}
            onClick={() => setHypoBuyCsvModalOpen(false)}
          >
            ✕
          </button>
        </header>
        <div className="modalBody">
          <p className="whatIfCsvHelp">{t('whatif.hypoBuyCsvHelp')}</p>
          <label className="modalLabel">
            {t('whatif.hypoBuyCsvLabel')}
            <textarea
              className="whatIfCsvTextarea whatIfHypoBuyCsvTextarea"
              value={hypoBuyCsvText}
              onChange={(e) => setHypoBuyCsvText(e.target.value)}
              placeholder={t('whatif.hypoBuyCsvPlaceholder')}
              spellCheck={false}
              rows={8}
              disabled={isBusy}
            />
          </label>
        </div>
        <footer className="modalFooter whatIfHypoBuyModalFooter">
          <button
            type="button"
            className="modalBtn secondary"
            onClick={() => setHypoBuyCsvModalOpen(false)}
          >
            {t('modals.cancel')}
          </button>
          <button
            type="button"
            className="modalBtn secondary"
            onClick={() => setHypoBuyCsvText('')}
            disabled={isBusy || !hypoBuyCsvText.trim()}
          >
            {t('whatif.hypoBuyCsvClear')}
          </button>
          <button
            type="button"
            className="modalBtn"
            onClick={() => {
              if (importHypotheticalBuysFromCsv()) setHypoBuyCsvModalOpen(false);
            }}
            disabled={
              isBusy ||
              !String(hypoBuyCsvText || '').trim() ||
              !activeScenarioId
            }
          >
            {t('whatif.hypoBuyCsvImport')}
          </button>
        </footer>
      </section>
    </div>
  );
}
