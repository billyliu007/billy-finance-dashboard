import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import { postJson } from '../../utils/api.js';

const fmtQty = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 5 });
const fmtPrice = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const fmtMoney = (n) => `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Holdings → + → Import Webull CSV. Upload the Webull "Order Records" CSV, review the filled orders
 * (already-recorded ones are detected), pick a USD cash account and import the selected trades.
 */
export default function WebullImportModal({ cashComponents, onClose, onImported }) {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [failures, setFailures] = useState(() => new Map());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const usdCash = useMemo(
    () => (cashComponents || []).filter((c) => String(c?.currency || '').toUpperCase() === 'USD'),
    [cashComponents],
  );
  const [cashId, setCashId] = useState(usdCash[0] ? String(usdCash[0].id) : '');

  async function onFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setPreview(null);
    setFailures(new Map());
    setBusy(true);
    try {
      const text = await file.text();
      const data = await postJson('/api/portfolio/import/webull/preview', { csv: text });
      setCsv(text);
      setFileName(file.name);
      setPreview(data);
      setSelected(new Set(data.trades.filter((x) => x.status === 'new').map((x) => x.key)));
    } catch (e) {
      setError(e?.message || t('webull.readFailed'));
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  }

  const trades = preview?.trades || [];
  const newTrades = trades.filter((x) => x.status === 'new');
  const counts = {
    new: newTrades.length,
    recorded: trades.filter((x) => x.status === 'recorded').length,
    unsupported: trades.filter((x) => x.status === 'unsupported').length,
  };
  const chosen = newTrades.filter((x) => selected.has(x.key));
  const cashMove = chosen.reduce((acc, x) => acc + (x.side === 'BUY' ? -1 : 1) * x.qty * x.price, 0);

  function toggle(key) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleAll() {
    setSelected(chosen.length === newTrades.length ? new Set() : new Set(newTrades.map((x) => x.key)));
  }

  async function importSelected() {
    if (chosen.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const out = await postJson('/api/portfolio/import/webull', {
        csv,
        keys: chosen.map((x) => x.key),
        cashAccountId: cashId || null,
      });
      if (out.imported > 0) {
        showToast(t('webull.imported', { count: out.imported }), { variant: 'success' });
        onImported?.();
      }
      const failed = new Map(out.results.filter((r) => !r.ok).map((r) => [r.key, r.message]));
      if (failed.size === 0) {
        onClose();
        return;
      }
      // Refresh statuses so imported rows show as recorded; keep failed ones selected with the reason.
      const data = await postJson('/api/portfolio/import/webull/preview', { csv });
      setPreview(data);
      setFailures(failed);
      setSelected(new Set([...failed.keys()].filter((k) => data.trades.some((x) => x.key === k && x.status === 'new'))));
    } catch (e) {
      setError(e?.message || t('webull.importFailed'));
    } finally {
      setBusy(false);
    }
  }

  function statusLabel(x) {
    if (x.status === 'recorded') return t('webull.statusRecorded');
    if (x.status === 'unsupported') {
      return x.unsupportedReason === 'asset_type_mismatch' ? t('webull.statusCrypto') : t('webull.statusUnknown');
    }
    return x.newAsset ? t('webull.statusNewAsset') : t('webull.statusNew');
  }

  return createPortal(
    <div className="modalOverlay" role="dialog" aria-modal="true" aria-labelledby="webull-import-title">
      <section className="modalCard webullImportCard">
        <header className="modalHeader">
          <h2 id="webull-import-title">{t('webull.title')}</h2>
          <button type="button" className="modalCloseBtn" onClick={() => !busy && onClose()} aria-label={t('modals.close')}>
            ✕
          </button>
        </header>
        <div className="modalBody">
          <p className="hintText">{t('webull.howTo')}</p>
          <label className="modalBtn secondary webullFileBtn">
            {busy && !preview ? t('webull.reading') : fileName ? t('webull.chooseAnother') : t('webull.chooseFile')}
            <input type="file" accept=".csv,text/csv" onChange={onFile} disabled={busy} hidden />
          </label>
          {fileName && <span className="webullFileName">{fileName}</span>}

          {preview && (
            <>
              <p className="webullSummary">
                {t('webull.summary', counts)}
                {preview.skipped?.length > 0 ? ` · ${t('webull.skipped', { count: preview.skipped.length })}` : ''}
              </p>
              {trades.length === 0 ? (
                <p className="settingsMuted">{t('webull.noTrades')}</p>
              ) : (
                <>
                  {newTrades.length > 0 && (
                    <label className="webullSelectAll">
                      <input type="checkbox" checked={chosen.length === newTrades.length} onChange={toggleAll} />
                      {t('webull.selectAll')}
                    </label>
                  )}
                  <ul className="webullList">
                    {[...trades].reverse().map((x) => (
                      <li key={x.key} className={`webullItem${x.status !== 'new' ? ' webullRowMuted' : ''}`}>
                        <label className="webullItemMain">
                          <span className="webullCheck">
                            {x.status === 'new' && (
                              <input type="checkbox" checked={selected.has(x.key)} onChange={() => toggle(x.key)} />
                            )}
                          </span>
                          <span className="webullItemText">
                            <span className="webullItemLine">
                              <strong>{x.symbol}</strong>{' '}
                              <span className={x.side === 'BUY' ? 'pos' : 'neg'}>{x.side === 'BUY' ? t('webull.buy') : t('webull.sell')}</span>{' '}
                              {t('webull.sharesAt', { qty: fmtQty(x.qty), price: fmtPrice(x.price) })}
                            </span>
                            <span className="webullItemSub">
                              {x.txDate} · {fmtMoney(x.amount)}
                              {x.isAmountOrder ? <span className="webullTag">{t('webull.amountOrder')}</span> : null}
                            </span>
                            {failures.has(x.key) && <span className="error webullRowError">{failures.get(x.key)}</span>}
                          </span>
                          <span className={`webullStatus webullStatus-${x.status}`}>{statusLabel(x)}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {newTrades.length > 0 && (
                <>
                  <label className="modalLabel">
                    {t('webull.cashAccount')}
                    <select className="modalInput" value={cashId} onChange={(e) => setCashId(e.target.value)}>
                      {usdCash.map((c) => (
                        <option key={c.id} value={c.id}>
                          USD — {c.name}
                          {Number.isFinite(Number(c.balance)) ? ` (${fmtMoney(c.balance)})` : ''}
                        </option>
                      ))}
                      <option value="">{t('exchange.noCash')}</option>
                    </select>
                  </label>
                  {cashId && chosen.length > 0 && (
                    <p className="hintText">
                      {t(cashMove <= 0 ? 'webull.cashOut' : 'webull.cashIn', { amount: fmtMoney(Math.abs(cashMove)) })}
                    </p>
                  )}
                  <p className="hintText">{t('webull.feeNote')}</p>
                </>
              )}
            </>
          )}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
        <footer className="modalFooter">
          <button type="button" className="modalBtn secondary" onClick={onClose} disabled={busy}>
            {t('modals.cancel')}
          </button>
          <button type="button" className="modalBtn" onClick={importSelected} disabled={busy || chosen.length === 0}>
            {busy && preview ? t('webull.importing') : t('webull.importN', { count: chosen.length })}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
