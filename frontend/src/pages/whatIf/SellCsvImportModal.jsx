

export default function SellCsvImportModal({
  activeScenarioId,
  hypoSellCsvText,
  importHypotheticalSellsFromCsv,
  isBusy,
  setHypoSellCsvModalOpen,
  setHypoSellCsvText,
  t,
}) {
  return (
    <div
      className="modalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hypo-sell-csv-modal-title"
    >
      <section className="modalCard modalCard--wide whatIfHypoBuyModalCard whatIfHypoBuyModalCard--csv">
        <header className="modalHeader">
          <h2 id="hypo-sell-csv-modal-title">{t('whatif.hypoSellCsvTitle')}</h2>
          <button
            type="button"
            className="modalCloseBtn"
            aria-label={t('modals.close')}
            onClick={() => setHypoSellCsvModalOpen(false)}
          >
            ✕
          </button>
        </header>
        <div className="modalBody">
          <p className="whatIfCsvHelp">{t('whatif.hypoSellCsvHelp')}</p>
          <label className="modalLabel">
            {t('whatif.hypoSellCsvLabel')}
            <textarea
              className="whatIfCsvTextarea whatIfHypoBuyCsvTextarea"
              value={hypoSellCsvText}
              onChange={(e) => setHypoSellCsvText(e.target.value)}
              placeholder={t('whatif.hypoSellCsvPlaceholder')}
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
            onClick={() => setHypoSellCsvModalOpen(false)}
          >
            {t('modals.cancel')}
          </button>
          <button
            type="button"
            className="modalBtn secondary"
            onClick={() => setHypoSellCsvText('')}
            disabled={isBusy || !hypoSellCsvText.trim()}
          >
            {t('whatif.hypoBuyCsvClear')}
          </button>
          <button
            type="button"
            className="modalBtn"
            onClick={() => {
              if (importHypotheticalSellsFromCsv()) setHypoSellCsvModalOpen(false);
            }}
            disabled={
              isBusy ||
              !String(hypoSellCsvText || '').trim() ||
              !activeScenarioId
            }
          >
            {t('whatif.hypoSellCsvImport')}
          </button>
        </footer>
      </section>
    </div>
  );
}
