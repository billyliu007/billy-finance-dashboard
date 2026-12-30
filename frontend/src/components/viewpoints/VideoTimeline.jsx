import { memo, useRef, useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { nearestMark } from '../../utils/viewpoints.js';
import useDateFormat from './useDateFormat.js';

/** One mark per video. Kept apart from the selection so moving along the timeline stays cheap. */
const Marks = memo(function Marks({ videos, timeline, matches }) {
  return videos.map((video, index) => {
    const { left, level } = timeline.marks[index];
    const isRecent = timeline.lastTurningPoint == null || index <= timeline.lastTurningPoint;
    const classes = ['vpMark'];
    if (video.pivotStatus === 'YES') classes.push('vpMark--pivot');
    else if (isRecent) classes.push('vpMark--recent');
    if (matches && !matches.has(index)) classes.push('vpMark--dim');
    return <i key={video.videoId} className={classes.join(' ')} style={{ left: `${left}%`, '--level': level }} />;
  });
});

/**
 * All videos on one line, split by changes of mind. Pointer, touch and arrow keys move through them;
 * the selected video shows underneath.
 * @param {{ videos: object[], timeline: object, matches: Set<number> | null, onOpen: (index: number) => void }} props
 */
export default function VideoTimeline({ videos, timeline, matches, onOpen }) {
  const { t } = useLanguage();
  const format = useDateFormat();
  const [selectedId, setSelectedId] = useState(null);
  const isDragging = useRef(false);

  const oldest = videos.length - 1;
  const found = videos.findIndex((video) => video.videoId === selectedId);
  const selected = found >= 0 ? found : timeline.lastTurningPoint ?? 0;
  const video = videos[selected];
  const select = (index) => setSelectedId(videos[index].videoId);

  function selectAt(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const step = parseFloat(getComputedStyle(event.currentTarget.parentElement.querySelector('.vpMark')).height) + 3;
    const left = ((event.clientX - box.left) / box.width) * 100;
    select(nearestMark(timeline.marks, left, (box.bottom - event.clientY) / step - 0.5));
  }

  return (
    <>
      <div className="vpChart" style={{ '--levels': timeline.levels, '--days': timeline.totalDays }}>
        {timeline.stretches.map((stretch) => (
          <div
            key={stretch.from + stretch.afterTurningPoint}
            className={`vpStretch${stretch.afterTurningPoint ? ' vpStretch--after' : ''}`}
            style={{ left: `${stretch.left}%`, width: `${stretch.width}%` }}
          >
            <span>
              <b>{t(stretch.days === 1 ? 'viewpoints.oneDay' : 'viewpoints.days', { count: stretch.days })}</b>
              {stretch.isCurrent
                ? t('viewpoints.soFar')
                : t('viewpoints.range', { from: format.day(stretch.from), to: format.day(stretch.to) })}
            </span>
          </div>
        ))}
        <Marks videos={videos} timeline={timeline} matches={matches} />
        <div className="vpNeedle" style={{ left: `${timeline.marks[selected].left}%` }} />
        <input
          type="range"
          min={0}
          max={oldest}
          value={oldest - selected}
          aria-label={t('viewpoints.timelineLabel')}
          aria-valuetext={`${format.fullDay(video.videoDate)}: ${video.title}`}
          onChange={(e) => select(oldest - Number(e.target.value))}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse' || isDragging.current) selectAt(e);
          }}
          onPointerDown={(e) => {
            // Replaces the native thumb drag, which would jump by video count instead of by date.
            e.preventDefault();
            isDragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.focus({ preventScroll: true });
            selectAt(e);
          }}
          onPointerUp={() => { isDragging.current = false; }}
          onPointerCancel={() => { isDragging.current = false; }}
        />
        {timeline.turningPoints.map((index) => (
          <button
            key={videos[index].videoId}
            type="button"
            className={`vpPivot${index === selected ? ' active' : ''}`}
            style={{ left: `${timeline.marks[index].left}%` }}
            aria-label={t('viewpoints.changedOn', { date: format.fullDay(videos[index].videoDate) })}
            onClick={() => select(index)}
          />
        ))}
      </div>
      <div className="vpAxis" aria-hidden="true">
        {timeline.months.map((month) => (
          <span key={month.date} style={{ '--x': `${month.left}%` }}>{format.month(month.date)}</span>
        ))}
      </div>

      <div className="vpReadout">
        <time dateTime={video.videoDate}>{format.day(video.videoDate)}</time>
        <div className="vpReadoutText">
          <h3 lang="en">{video.title}</h3>
          <p>
            {video.pivotStatus === 'YES' && <strong className="vpChanged">{t('viewpoints.changedHisMind')} </strong>}
            <span lang="en">{video.stance}</span>
          </p>
        </div>
        <div className="vpActions">
          <button type="button" className="vpLink" disabled={selected === oldest} onClick={() => select(selected + 1)}>
            {t('viewpoints.earlier')}
          </button>
          <button type="button" className="vpLink" disabled={selected === 0} onClick={() => select(selected - 1)}>
            {t('viewpoints.later')}
          </button>
          <button type="button" className="vpLink" onClick={() => onOpen(selected)}>{t('viewpoints.read')}</button>
        </div>
      </div>
    </>
  );
}
