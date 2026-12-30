import { ApiError } from '../lib/ApiError.js';
import { findBenCowenSummary, listBenCowenVideos } from '../repositories/benCowenRepository.js';

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
/** Postgres: undefined_table, invalid_schema_name, insufficient_privilege. */
const LEDGER_UNAVAILABLE_CODES = new Set(['42P01', '3F000', '42501']);

/** The ledger is synced from outside, so a local or fresh database may not have it. */
async function readLedger(task) {
  try {
    return await task();
  } catch (error) {
    if (LEDGER_UNAVAILABLE_CODES.has(error?.code)) {
      throw new ApiError('The Ben Cowen ledger is not available in this database.', 503);
    }
    throw error;
  }
}

/** "NO — apathy supports existing thesis" → "apathy supports existing thesis" */
export function extractPivotReason(pivotText) {
  return String(pivotText || '')
    .replace(/^\s*(YES|NO|UNVERIFIED)\b[\s—–:-]*/i, '')
    .trim();
}

/** Drops Markdown bold and a leading "⚠️ PIVOT:" marker, which repeats `pivotStatus`. */
export function cleanStance(stance) {
  return String(stance || '')
    .replaceAll('**', '')
    .replace(/^\W*(EXPLICIT )?PIVOT:\s*/, '');
}

export async function resolveBenCowenLedger({ listVideos = listBenCowenVideos } = {}) {
  const rows = await readLedger(() => listVideos());
  return {
    videos: rows.map(({ pivotText, ...video }) => ({
      ...video,
      stance: cleanStance(video.stance),
      pivotReason: extractPivotReason(pivotText),
    })),
  };
}

export async function resolveBenCowenSummary(videoId, { findSummary = findBenCowenSummary } = {}) {
  if (!VIDEO_ID_PATTERN.test(String(videoId || ''))) {
    throw new ApiError('Invalid video id.', 400);
  }
  const summary = await readLedger(() => findSummary(videoId));
  if (!summary) {
    throw new ApiError('Video not found.', 404);
  }
  return summary;
}
