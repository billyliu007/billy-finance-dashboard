import { Router } from 'express';
import { asyncHandler } from '../lib/asyncHandler.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { resolveBenCowenLedger, resolveBenCowenSummary } from '../services/benCowenService.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/videos',
  asyncHandler(async (req, res) => res.json(await resolveBenCowenLedger())),
);

router.get(
  '/videos/:videoId/summary',
  asyncHandler(async (req, res) => res.json(await resolveBenCowenSummary(req.params.videoId))),
);

export default router;
