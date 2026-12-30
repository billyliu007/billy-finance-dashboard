import { Fragment, useMemo, useState } from 'react';
import VideoReader from '../components/viewpoints/VideoReader.jsx';
import VideoTimeline from '../components/viewpoints/VideoTimeline.jsx';
import useDateFormat from '../components/viewpoints/useDateFormat.js';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import useApiData from '../hooks/useApiData.js';
import { buildTimeline, capitalize, daysBetween, findMatches, localDateOnly } from '../utils/viewpoints.js';

const REFRESH_MS = 10 * 60 * 1000;
const FIRST_ROWS = 12;
const MORE_ROWS = 24;

function LastChange({ videos, timeline, onOpen }) {
  const { t } = useLanguage();
  const format = useDateFormat();
  const index = timeline.lastTurningPoint;
  if (index == null) return <p className="vpNoChange">{t('viewpoints.noneRecorded')}</p>;

  const video = videos[index];
  const days = daysBetween(video.videoDate, timeline.end);
  let since = t('viewpoints.videosSince', { count: index });
  if (index === 0) since = t('viewpoints.isNewest');
  if (index === 1) since = t('viewpoints.oneVideoSince');

  return (
    <div className="vpSince">
      <p className="vpCount">
        <span className="vpCountNumber">{days}</span>
        <span className="vpCountUnit">{t(days === 1 ? 'viewpoints.dayUnit' : 'viewpoints.daysUnit')}</span>
      </p>
      <div className="vpTurn">
        <p className="vpMeta"><b>{format.day(video.videoDate)}</b> · {since}</p>
        <h3 lang="en">{video.title}</h3>
        <p lang="en">{capitalize(video.pivotReason)}</p>
        <button type="button" className="vpLink" onClick={() => onOpen(index)}>{t('viewpoints.readChange')}</button>
      </div>
    </div>
  );
}

function LeadStory({ videos, onOpen }) {
  const { t } = useLanguage();
  const format = useDateFormat();
  const [newest, ...rest] = videos;
  const previous = rest.slice(0, 4);

  return (
    <section className="vpLead">
      <div>
        <p className="vpMeta"><b>{t('viewpoints.newest')}</b> · {format.day(newest.videoDate)}</p>
        <h2 lang="en">{newest.title}</h2>
        <p className="vpLeadStance" lang="en">{newest.stance}</p>
        <button type="button" className="vpLink" onClick={() => onOpen(0)}>{t('viewpoints.readSummary')}</button>
      </div>
      {previous.length > 0 && (
        <div className="vpPrevious">
          <h3>{t('viewpoints.beforeThat')}</h3>
          {previous.map((video, i) => (
            <button key={video.videoId} type="button" onClick={() => onOpen(i + 1)}>
              <time dateTime={video.videoDate}>{format.day(video.videoDate)}</time>
              <span lang="en">{video.title}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function VideoList({ videos, matches, onOpen }) {
  const { t } = useLanguage();
  const format = useDateFormat();
  const [visibleCount, setVisibleCount] = useState(FIRST_ROWS);
  if (matches.length === 0) return <p className="vpEmpty">{t('viewpoints.noMatches')}</p>;

  const rows = matches.slice(0, visibleCount);
  return (
    <>
      {rows.map((index, i) => {
        const video = videos[index];
        const month = video.videoDate.slice(0, 7);
        const startsMonth = i === 0 || videos[rows[i - 1]].videoDate.slice(0, 7) !== month;
        const isPivot = video.pivotStatus === 'YES';
        return (
          <Fragment key={video.videoId}>
            {startsMonth && <h3 className="vpMonth">{format.monthYear(video.videoDate)}</h3>}
            <button type="button" className={`vpRow${isPivot ? ' vpRow--pivot' : ''}`} onClick={() => onOpen(index)}>
              <time dateTime={video.videoDate}>{format.day(video.videoDate)}</time>
              <span className="vpRowText">
                <span className="vpRowTitle" lang="en">{video.title}</span>
                <span className="vpRowStance">
                  {isPivot && <strong className="vpChanged">{t('viewpoints.changedHisMind')} </strong>}
                  <span lang="en">{video.stance}</span>
                </span>
              </span>
            </button>
          </Fragment>
        );
      })}
      {matches.length > visibleCount && (
        <button type="button" className="vpLink vpMore" onClick={() => setVisibleCount((n) => n + MORE_ROWS)}>
          {t('viewpoints.showMore')}
        </button>
      )}
    </>
  );
}

function Viewpoints({ videos }) {
  const { t } = useLanguage();
  const format = useDateFormat();
  const [search, setSearch] = useState('');
  const [pivotsOnly, setPivotsOnly] = useState(false);
  const [openVideoId, setOpenVideoId] = useState(null);

  const today = localDateOnly();
  const timeline = useMemo(() => buildTimeline(videos, today), [videos, today]);
  const matches = useMemo(() => findMatches(videos, search, pivotsOnly), [videos, search, pivotsOnly]);
  const isFiltered = pivotsOnly || search.trim() !== '';
  const highlighted = useMemo(() => (isFiltered ? new Set(matches) : null), [isFiltered, matches]);
  const openIndex = videos.findIndex((video) => video.videoId === openVideoId);
  const open = (index) => setOpenVideoId(videos[index].videoId);

  return (
    <>
      <section aria-labelledby="vp-analyst">
        <div className="vpAnalyst">
          <h2 id="vp-analyst">Ben Cowen</h2>
          <p>{t('viewpoints.span', { count: videos.length, date: format.fullDay(timeline.start) })}</p>
        </div>
        <LastChange videos={videos} timeline={timeline} onOpen={open} />
        <VideoTimeline videos={videos} timeline={timeline} matches={highlighted} onOpen={open} />
      </section>

      <LeadStory videos={videos} onOpen={open} />

      <section aria-labelledby="vp-all">
        <div className="vpListHead">
          <h2 id="vp-all">{t('viewpoints.allVideos')}</h2>
          <div className="vpFilters">
            <input
              type="search"
              value={search}
              placeholder={t('viewpoints.search')}
              aria-label={t('viewpoints.search')}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button
              type="button"
              className="vpToggle"
              aria-pressed={pivotsOnly}
              onClick={() => setPivotsOnly((on) => !on)}
            >
              {t('viewpoints.changesOfMind')}
            </button>
            <span className="vpMeta" role="status">
              {t(matches.length === 1 ? 'viewpoints.oneVideo' : 'viewpoints.videos', { count: matches.length })}
            </span>
          </div>
        </div>
        <VideoList key={`${search}|${pivotsOnly}`} videos={videos} matches={matches} onOpen={open} />
      </section>

      {openIndex >= 0 && (
        <VideoReader videos={videos} index={openIndex} onNavigate={open} onClose={() => setOpenVideoId(null)} />
      )}
    </>
  );
}

export default function ViewpointsPage() {
  const { t } = useLanguage();
  const { data, isLoading, error } = useApiData('/api/ben-cowen/videos', { refreshMs: REFRESH_MS });
  const videos = data?.videos;

  return (
    <section className="contentWrap vpPage">
      <header className="pageHeader">
        <h1>{t('viewpoints.title')}</h1>
      </header>
      {isLoading && !videos && <p>{t('app.loading')}</p>}
      {/* A failed background refresh keeps the videos already on screen. */}
      {!isLoading && error && !videos && <p className="error">{error}</p>}
      {videos?.length === 0 && <p>{t('viewpoints.empty')}</p>}
      {videos?.length > 0 && <Viewpoints videos={videos} />}
    </section>
  );
}
