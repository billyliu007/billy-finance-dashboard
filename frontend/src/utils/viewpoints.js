/**
 * Timeline model for the Viewpoints page. Everything is derived from the stored rows
 * (newest first, dates as YYYY-MM-DD), so a new row with a pivot adds a turning point by itself.
 */

const DAY_MS = 86400000;
const dayNumber = (date) => Date.parse(`${date}T00:00:00Z`) / DAY_MS;

export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export function daysBetween(from, to) {
  return dayNumber(to) - dayNumber(from);
}

/** The viewer's calendar date as YYYY-MM-DD. */
export function localDateOnly(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * @param {{ videoDate: string, pivotStatus: string }[]} videos newest first, at least one
 * @param {string} today YYYY-MM-DD
 */
export function buildTimeline(videos, today) {
  const newest = videos[0].videoDate;
  const start = videos[videos.length - 1].videoDate;
  const end = today > newest ? today : newest;
  const totalDays = daysBetween(start, end) + 1;
  const percent = (date) => (daysBetween(start, date) / totalDays) * 100;

  const turningPoints = [];
  videos.forEach((video, index) => {
    if (video.pivotStatus === 'YES') turningPoints.push(index);
  });

  // Same-day videos stack upwards, oldest at the bottom.
  const perDay = new Map();
  const marks = new Array(videos.length);
  for (let index = videos.length - 1; index >= 0; index -= 1) {
    const { videoDate } = videos[index];
    const level = perDay.get(videoDate) ?? 0;
    perDay.set(videoDate, level + 1);
    marks[index] = { left: percent(videoDate), level };
  }

  // Stretches between turning points, oldest first; the last one is still running.
  const bounds = [start, ...turningPoints.map((i) => videos[i].videoDate).reverse()];
  const stretches = bounds.map((from, i) => {
    const to = bounds[i + 1] ?? end;
    return {
      from,
      to,
      days: daysBetween(from, to),
      isCurrent: i === bounds.length - 1,
      afterTurningPoint: i > 0,
      left: percent(from),
      width: i === bounds.length - 1 ? 100 - percent(from) : percent(to) - percent(from),
    };
  });

  const months = [];
  const [year, month] = start.split('-').map(Number);
  for (let i = 0; ; i += 1) {
    const date = new Date(Date.UTC(year, month + i, 1)).toISOString().slice(0, 10);
    if (date > end) break;
    months.push({ date, left: percent(date) });
  }

  return {
    start,
    end,
    totalDays,
    levels: Math.max(...perDay.values()),
    marks,
    turningPoints,
    stretches,
    months,
    /** Index of the last change of mind, or null when none is recorded. */
    lastTurningPoint: turningPoints[0] ?? null,
  };
}

/**
 * Index of the mark nearest to a pointer: closest date first, then the closest stacked level.
 * @param {{ left: number, level: number }[]} marks
 */
export function nearestMark(marks, left, level) {
  let best = 0;
  for (let i = 1; i < marks.length; i += 1) {
    const gap = Math.abs(marks[i].left - left) - Math.abs(marks[best].left - left);
    const sameDate = Math.abs(gap) < 1e-9;
    if (sameDate ? Math.abs(marks[i].level - level) < Math.abs(marks[best].level - level) : gap < 0) best = i;
  }
  return best;
}

/** Indexes of videos that contain every search word (title, stance, pivot reason or date). */
export function findMatches(videos, search, pivotsOnly) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = [];
  videos.forEach((video, index) => {
    if (pivotsOnly && video.pivotStatus !== 'YES') return;
    const text = `${video.videoDate} ${video.title} ${video.stance} ${video.pivotReason}`.toLowerCase();
    if (words.every((word) => text.includes(word))) matches.push(index);
  });
  return matches;
}
