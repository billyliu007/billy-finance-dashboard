import { query } from '../db/client.js';

/*
 * Read-only access to `ben_cowen.videos`. That schema is owned and written by an external sync job
 * (not by this app's migrations), so never write to it here. Rows are soft-deleted via `removed_at`.
 */

/** Ledger rows, newest first. Summaries are left out to keep the list light. */
export async function listBenCowenVideos() {
  const result = await query(
    `SELECT video_id AS "videoId",
            video_date::text AS "videoDate",
            title,
            url,
            stance,
            pivot_status AS "pivotStatus",
            pivot_text AS "pivotText"
     FROM ben_cowen.videos
     WHERE removed_at IS NULL
     ORDER BY video_date DESC, ledger_order DESC`,
  );
  return result.rows;
}

/** Summaries of one video; null if unknown or removed. */
export async function findBenCowenSummary(videoId) {
  const result = await query(
    `SELECT video_id AS "videoId",
            summary_en AS "summaryEn",
            summary_zh AS "summaryZh"
     FROM ben_cowen.videos
     WHERE video_id = $1 AND removed_at IS NULL`,
    [videoId],
  );
  return result.rows[0] || null;
}
