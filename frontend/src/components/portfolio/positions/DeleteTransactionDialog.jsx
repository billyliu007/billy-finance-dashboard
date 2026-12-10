

export default function DeleteTransactionDialog({
  deleteTxConfirm,
  handleDeleteTxConfirmed,
  setDeleteTxConfirm,
  t,
}) {
  return (
    <div className="modalOverlay" role="presentation" onMouseDown={() => setDeleteTxConfirm(null)}>
      <div className="modalCard" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modalHeader">
          <h2>{deleteTxConfirm?.txType === 'SELL' ? 'Delete sale?' : 'Delete purchase?'}</h2>
          <button type="button" className="modalCloseBtn" onClick={() => setDeleteTxConfirm(null)}>
            Close
          </button>
        </div>
        <div className="modalBody">
          <p className="modalHint">This cannot be undone.</p>
          <label className="modalLabelInlineCheck portfolioDeleteTxCashToggle">
            <input
              type="checkbox"
              checked={Boolean(deleteTxConfirm.adjustCash)}
              disabled={!deleteTxConfirm.hasCashLink}
              onChange={(e) =>
                setDeleteTxConfirm((prev) => (prev ? { ...prev, adjustCash: e.target.checked } : prev))
              }
            />
            <span>Adjust cash account (reverse original deduction/credit)</span>
          </label>
          {!deleteTxConfirm.hasCashLink ? (
            <p className="modalHint">
              {deleteTxConfirm.isRecurring
                ? t('recurring.deleteHint')
                : 'Legacy transaction: no linked cash account. Cash won’t be adjusted.'}
            </p>
          ) : null}
        </div>
        <div className="modalFooter">
          <button type="button" className="modalBtn secondary" onClick={() => setDeleteTxConfirm(null)}>
            Cancel
          </button>
          <button
            type="button"
            className="modalBtn danger"
            onClick={async () => {
              const sym = deleteTxConfirm.symbol;
              const id = deleteTxConfirm.txId;
              const adjustCash = Boolean(deleteTxConfirm.adjustCash);
              setDeleteTxConfirm(null);
              await handleDeleteTxConfirmed(sym, id, adjustCash);
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
