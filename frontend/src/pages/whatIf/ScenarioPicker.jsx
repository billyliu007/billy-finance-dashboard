

export default function ScenarioPicker({
  activeScenarioId,
  duplicateScenarioName,
  handleActivateScenario,
  handleCreateScenario,
  handleDeleteScenario,
  handleDuplicateScenario,
  handleRenameScenario,
  isAddingScenario,
  isBusy,
  isDuplicatingScenario,
  isLoading,
  isRenamingScenario,
  newScenarioName,
  openDuplicateScenario,
  openRenameScenario,
  renameScenarioName,
  scenarios,
  setDuplicateScenarioName,
  setError,
  setIsAddingScenario,
  setIsDuplicatingScenario,
  setIsRenamingScenario,
  setNewScenarioName,
  setRenameScenarioName,
  t,
}) {
  return (
    <div className="whatIfScenarioShell">
      <header className="whatIfScenarioShellHead">
        <div className="whatIfScenarioShellTitleRow">
          <h2 className="whatIfScenarioPageTitle" id="whatif-scenarios-heading">
            {t('whatif.scenarios')}
          </h2>
        </div>
        {scenarios.length === 0 && !isLoading && (
          <p className="whatIfScenarioZeroHint">{t('whatif.scenarioZeroHint')}</p>
        )}
      </header>

      <div className="whatIfScenarioControls">
        {!isAddingScenario && (
          <div className="whatIfScenarioSelectBlock">
            <label className="whatIfScenarioPicker">
              <span className="whatIfScenarioPickerLabel">{t('whatif.activeScenarioLabel')}</span>
              <div className="whatIfScenarioSelectInner">
                <select
                  id="whatif-scenario-select"
                  className="profitabilitySelect whatIfScenarioSelect"
                  value={activeScenarioId}
                  onChange={(e) => handleActivateScenario(e.target.value)}
                  disabled={isBusy}
                >
                  <option value="">{t('whatif.selectScenario')}</option>
                  {scenarios.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </div>
            </label>
          </div>
        )}

        <div
          className="whatIfScenarioNameActions"
          role="toolbar"
          aria-label={t('whatif.scenarioToolbarAria')}
        >
          {isAddingScenario ? (
            <>
              <input
                className="profitabilityInput whatIfScenarioInlineInput"
                value={newScenarioName}
                onChange={(e) => setNewScenarioName(e.target.value)}
                placeholder={t('whatif.newScenarioPlaceholder')}
                maxLength={120}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateScenario();
                  if (e.key === 'Escape') {
                    setIsAddingScenario(false);
                    setNewScenarioName('');
                  }
                }}
              />
              <button
                type="button"
                className="whatIfScenarioToolBtn whatIfScenarioToolBtn--confirm headerIconBtn whatIfIconBtn"
                onClick={handleCreateScenario}
                disabled={isBusy || !String(newScenarioName || '').trim()}
                aria-label={t('modals.save')}
                title={t('modals.save')}
              >
                ✓
              </button>
              <button
                type="button"
                className="whatIfScenarioToolBtn headerIconBtn whatIfIconBtn"
                onClick={() => {
                  setIsAddingScenario(false);
                  setNewScenarioName('');
                }}
                disabled={isBusy}
                aria-label={t('modals.cancel')}
                title={t('modals.cancel')}
              >
                ×
              </button>
            </>
          ) : isRenamingScenario ? (
            <>
              <input
                className="profitabilityInput whatIfScenarioDupNameInput whatIfScenarioInlineInput"
                value={renameScenarioName}
                onChange={(e) => setRenameScenarioName(e.target.value)}
                placeholder={t('whatif.renameScenarioPlaceholder')}
                maxLength={120}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRenameScenario();
                  if (e.key === 'Escape') {
                    setIsRenamingScenario(false);
                    setRenameScenarioName('');
                    setError('');
                  }
                }}
              />
              <button
                type="button"
                className="whatIfScenarioToolBtn whatIfScenarioToolBtn--confirm headerIconBtn whatIfIconBtn"
                onClick={handleRenameScenario}
                disabled={isBusy || !String(renameScenarioName || '').trim()}
                aria-label={t('modals.save')}
                title={t('modals.save')}
              >
                ✓
              </button>
              <button
                type="button"
                className="whatIfScenarioToolBtn headerIconBtn whatIfIconBtn"
                onClick={() => {
                  setIsRenamingScenario(false);
                  setRenameScenarioName('');
                  setError('');
                }}
                disabled={isBusy}
                aria-label={t('modals.cancel')}
                title={t('modals.cancel')}
              >
                ×
              </button>
            </>
          ) : isDuplicatingScenario ? (
            <>
              <input
                className="profitabilityInput whatIfScenarioDupNameInput whatIfScenarioInlineInput"
                value={duplicateScenarioName}
                onChange={(e) => setDuplicateScenarioName(e.target.value)}
                placeholder={t('whatif.duplicateScenarioPlaceholder')}
                maxLength={120}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleDuplicateScenario();
                  if (e.key === 'Escape') {
                    setIsDuplicatingScenario(false);
                    setDuplicateScenarioName('');
                  }
                }}
              />
              <button
                type="button"
                className="whatIfScenarioToolBtn whatIfScenarioToolBtn--confirm headerIconBtn whatIfIconBtn"
                onClick={handleDuplicateScenario}
                disabled={isBusy || !String(duplicateScenarioName || '').trim()}
                aria-label={t('modals.save')}
                title={t('modals.save')}
              >
                ✓
              </button>
              <button
                type="button"
                className="whatIfScenarioToolBtn headerIconBtn whatIfIconBtn"
                onClick={() => {
                  setIsDuplicatingScenario(false);
                  setDuplicateScenarioName('');
                }}
                disabled={isBusy}
                aria-label={t('modals.cancel')}
                title={t('modals.cancel')}
              >
                ×
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="whatIfScenarioToolBtn whatIfScenarioToolBtn--accent headerIconBtn whatIfIconBtn"
                onClick={() => {
                  setIsDuplicatingScenario(false);
                  setDuplicateScenarioName('');
                  setIsRenamingScenario(false);
                  setRenameScenarioName('');
                  setIsAddingScenario(true);
                }}
                disabled={isBusy}
                aria-label={t('whatif.createScenario')}
                title={t('whatif.createScenario')}
              >
                +
              </button>
              <button
                type="button"
                className="whatIfScenarioToolBtn headerIconBtn whatIfIconBtn"
                onClick={openDuplicateScenario}
                disabled={!activeScenarioId || isBusy}
                aria-label={t('whatif.duplicateScenario')}
                title={t('whatif.duplicateScenario')}
              >
                <svg
                  className="whatIfDupIcon"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <rect x="9" y="9" width="11" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
                  <rect x="4" y="4" width="11" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
                </svg>
              </button>
              <button
                type="button"
                className="whatIfScenarioToolBtn headerIconBtn whatIfIconBtn"
                onClick={openRenameScenario}
                disabled={!activeScenarioId || isBusy}
                aria-label={t('whatif.renameScenario')}
                title={t('whatif.renameScenario')}
              >
                <svg
                  className="whatIfRenameIcon"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M12 20h8M4 13l9-9 3 3-9 9H4v-3z"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </>
          )}
          {!isAddingScenario && !isRenamingScenario && !isDuplicatingScenario && (
            <button
              type="button"
              className="whatIfScenarioToolBtn whatIfScenarioToolBtn--danger headerIconBtn whatIfIconBtn positionActionBtnDanger"
              onClick={handleDeleteScenario}
              disabled={!activeScenarioId || isBusy}
              aria-label={t('whatif.deleteScenario')}
              title={t('whatif.deleteScenario')}
            >
              <svg
                className="whatIfScenarioTrashIcon"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14zM10 11v6M14 11v6"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
