import { useEffect, useRef, useState } from 'react';
import MarkdownText from '../MarkdownText.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import useApiData from '../../hooks/useApiData.js';
import { capitalize } from '../../utils/viewpoints.js';
import useDateFormat from './useDateFormat.js';

const PIVOT_LABELS = {
  YES: 'viewpoints.changedHisMind',
  NO: 'viewpoints.noChange',
  UNVERIFIED: 'viewpoints.unverified',
};

function Article({ video, summaryLanguage }) {
  const { t } = useLanguage();
  const format = useDateFormat();
  const { data, isLoading, error } = useApiData(`/api/ben-cowen/videos/${video.videoId}/summary`);
  const summary = summaryLanguage === 'zh' ? data?.summaryZh : data?.summaryEn;

  return (
    <div className="vpArticle">
      <p className="vpMeta"><b>Ben Cowen</b> · {format.fullDay(video.videoDate)}</p>
      <h2 id="vp-reader-title" lang="en">{video.title}</h2>
      <p className={`vpArticleStance${video.pivotStatus === 'YES' ? ' vpArticleStance--pivot' : ''}`} lang="en">
        {video.stance}
      </p>
      <p className="vpMeta">
        {t(PIVOT_LABELS[video.pivotStatus] ?? PIVOT_LABELS.UNVERIFIED)} <span lang="en">{capitalize(video.pivotReason)}</span>
      </p>
      {isLoading && <p>{t('app.loading')}</p>}
      {!isLoading && error && <p className="error">{error}</p>}
      {!isLoading && !error && (
        summary
          ? <div lang={summaryLanguage}><MarkdownText source={summary} /></div>
          : <p>{t('viewpoints.noSummary')}</p>
      )}
      <a className="vpLink" href={video.url} target="_blank" rel="noopener noreferrer">{t('viewpoints.watch')}</a>
    </div>
  );
}

/** Side sheet with the full summary. Mount it to open; `onClose` runs after Close, Escape or a click outside. */
export default function VideoReader({ videos, index, onNavigate, onClose }) {
  const { language, t } = useLanguage();
  const [summaryLanguage, setSummaryLanguage] = useState(language);
  const dialogRef = useRef(null);
  const video = videos[index];

  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  const close = () => dialogRef.current.close();

  return (
    <dialog
      ref={dialogRef}
      className="vpReader"
      aria-labelledby="vp-reader-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) close();
      }}
    >
      <div className="vpReaderSheet">
        <div className="vpReaderTools">
          <div role="group" aria-label={t('viewpoints.summaryLanguage')}>
            {[['en', 'English'], ['zh', '中文']].map(([code, label]) => (
              <button
                key={code}
                type="button"
                lang={code}
                className="vpToggle"
                aria-pressed={summaryLanguage === code}
                onClick={() => setSummaryLanguage(code)}
              >
                {label}
              </button>
            ))}
          </div>
          <div>
            <button type="button" className="vpToggle" disabled={index === 0} onClick={() => onNavigate(index - 1)}>
              {t('viewpoints.newer')}
            </button>
            <button
              type="button"
              className="vpToggle"
              disabled={index === videos.length - 1}
              onClick={() => onNavigate(index + 1)}
            >
              {t('viewpoints.older')}
            </button>
            <button type="button" className="vpToggle" onClick={close}>{t('viewpoints.close')}</button>
          </div>
        </div>
        <Article key={video.videoId} video={video} summaryLanguage={summaryLanguage} />
      </div>
    </dialog>
  );
}
