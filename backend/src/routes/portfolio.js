import { Router } from 'express';
import { asyncHandler } from '../lib/asyncHandler.js';
import {
  rethrowAsBadRequest,
  rethrowAsCreateConflict,
  rethrowAsNotFound404,
  rethrowAsNotFoundOr400,
  rethrowAsUpdateNotFound,
} from '../lib/mapRouteErrors.js';
import {
  createCryptoPositionFromCoinbaseProduct,
  createStockPositionFromSymbol,
  updatePosition,
  deletePosition,
  listPositionTransactions,
  createPositionTransaction,
  deletePositionTransaction,
  createRecurringBuy,
  updateRecurringBuy,
  listHistoricalSaleTransactions,
  importHistoricalSaleTransactions,
  clearHistoricalSaleTransactions,
  getHistoricalSaleCount,
  archivePosition,
  listPositionArchives,
  restorePositionArchive,
} from '../repositories/financeRepository.js';
import { parseRecurringBuyInput } from '../lib/recurringBuy.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { createBrokerImportService } from '../services/brokerImportService.js';

const router = Router();
router.use(requireAuth);
const brokerImports = createBrokerImportService();

// --- Broker CSV import (Webull) ----------------------------------------------------------------

router.post(
  '/import/webull/preview',
  asyncHandler(async (req, res) => {
    return res.json(await brokerImports.preview(req.auth.user.userId, req.body?.csv));
  }),
);

router.post(
  '/import/webull',
  asyncHandler(async (req, res) => {
    const { csv, keys, cashAccountId } = req.body || {};
    return res.json(await brokerImports.importTrades(req.auth.user.userId, { csv, keys, cashAccountId }));
  }),
);

// --- Archived rounds ---------------------------------------------------------------------------

router.get(
  '/archives',
  asyncHandler(async (req, res) => {
    return res.json({ archives: await listPositionArchives(req.auth.user.userId) });
  }),
);

router.post(
  '/positions/:symbol/archive',
  asyncHandler(async (req, res) => {
    try {
      const result = await archivePosition(req.auth.user.userId, req.params.symbol);
      return res.status(201).json({ ok: true, archive: result });
    } catch (error) {
      rethrowAsNotFoundOr400(error);
    }
  }),
);

router.post(
  '/archives/:id/restore',
  asyncHandler(async (req, res) => {
    try {
      return res.json(await restorePositionArchive(req.auth.user.userId, req.params.id));
    } catch (error) {
      rethrowAsNotFoundOr400(error);
    }
  }),
);

router.post(
  '/positions/crypto',
  asyncHandler(async (req, res) => {
    try {
      const productId = String(req.body?.productId || '').trim();
      const qty = Number(req.body?.qty);
      const avgCostPerUnit = Number(req.body?.avgCostPerUnit);
      const result = await createCryptoPositionFromCoinbaseProduct({
        userId: req.auth.user.userId,
        productId,
        qty,
        avgCostPerUnit,
      });
      return res.status(201).json({ ok: true, ...result });
    } catch (error) {
      rethrowAsCreateConflict(error);
    }
  }),
);

router.post(
  '/positions/stock',
  asyncHandler(async (req, res) => {
    try {
      const symbol = String(req.body?.symbol || '').trim().toUpperCase();
      const qty = Number(req.body?.qty);
      const avgCostPerUnit = Number(req.body?.avgCostPerUnit);
      const result = await createStockPositionFromSymbol({
        userId: req.auth.user.userId,
        symbol,
        qty,
        avgCostPerUnit,
      });
      return res.status(201).json({ ok: true, ...result });
    } catch (error) {
      rethrowAsCreateConflict(error);
    }
  }),
);

router.patch(
  '/positions/:symbol',
  asyncHandler(async (req, res) => {
    try {
      const symbol = String(req.params?.symbol || '').trim().toUpperCase();
      const qty = Number(req.body?.qty);
      const avgCostPerUnit = Number(req.body?.avgCostPerUnit);
      const result = await updatePosition({
        userId: req.auth.user.userId,
        symbol,
        qty,
        avgCostPerUnit,
      });
      return res.status(200).json({ ok: true, ...result });
    } catch (error) {
      rethrowAsUpdateNotFound(error);
    }
  }),
);

router.delete(
  '/positions/:symbol',
  asyncHandler(async (req, res) => {
    try {
      const symbol = String(req.params?.symbol || '').trim().toUpperCase();
      const result = await deletePosition(req.auth.user.userId, symbol);
      return res.status(200).json({ ok: true, ...result });
    } catch (error) {
      rethrowAsNotFound404(error);
    }
  }),
);

router.get(
  '/positions/:symbol/transactions',
  asyncHandler(async (req, res) => {
    try {
      const symbol = String(req.params?.symbol || '').trim().toUpperCase();
      const rows = await listPositionTransactions(req.auth.user.userId, symbol);
      return res.json({ transactions: rows });
    } catch (error) {
      rethrowAsBadRequest(error);
    }
  }),
);

router.post(
  '/positions/:symbol/transactions',
  asyncHandler(async (req, res) => {
    try {
      const symbol = String(req.params?.symbol || '').trim().toUpperCase();
      const txDate = String(req.body?.txDate || '').trim();
      const qty = Number(req.body?.qty);
      const avgCostPerUnit = Number(req.body?.avgCostPerUnit);
      const feeFlat = req.body?.feeFlatTotal == null ? req.body?.feeFlat : req.body?.feeFlatTotal;
      const feePerUnit = req.body?.feePerUnit == null ? null : Number(req.body?.feePerUnit); // legacy
      const feeFlatTotal = feeFlat == null ? null : Number(feeFlat);
      const type = req.body?.type ?? 'BUY';
      const costBasisPerUnit = req.body?.costBasisPerUnit ?? null;
      const notes = req.body?.notes ?? null;
      const deductCashId = req.body?.deductCashId ?? null;
      const creditCashId = req.body?.creditCashId ?? null;
      await createPositionTransaction({
        userId: req.auth.user.userId,
        symbol,
        txDate,
        qty,
        avgCostPerUnit,
        type,
        costBasisPerUnit,
        feeFlatTotal,
        feePerUnit,
        notes,
        deductCashId,
        creditCashId,
      });
      return res.status(201).json({ ok: true });
    } catch (error) {
      rethrowAsBadRequest(error);
    }
  }),
);

// Recurring buys: one editable BUY row per plan, holding its running totals.
router.post(
  '/positions/:symbol/recurring-buys',
  asyncHandler(async (req, res) => {
    try {
      const buy = parseRecurringBuyInput(req.body);
      const result = await createRecurringBuy({ userId: req.auth.user.userId, symbol: req.params.symbol, buy });
      return res.status(201).json({ ok: true, ...result });
    } catch (error) {
      rethrowAsNotFoundOr400(error);
    }
  }),
);

router.patch(
  '/recurring-buys/:id',
  asyncHandler(async (req, res) => {
    try {
      const buy = parseRecurringBuyInput(req.body);
      const result = await updateRecurringBuy({ userId: req.auth.user.userId, transactionId: req.params.id, buy });
      return res.json({ ok: true, ...result });
    } catch (error) {
      rethrowAsNotFoundOr400(error);
    }
  }),
);

router.get(
  '/positions/:symbol/sales-history',
  asyncHandler(async (req, res) => {
    try {
      const symbol = String(req.params?.symbol || '').trim().toUpperCase();
      const rows = await listHistoricalSaleTransactions(req.auth.user.userId, symbol);
      return res.json({ history: rows });
    } catch (error) {
      rethrowAsBadRequest(error);
    }
  }),
);

router.post(
  '/positions/:symbol/sales-history/import',
  asyncHandler(async (req, res) => {
    try {
      const symbol = String(req.params?.symbol || '').trim().toUpperCase();
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      const result = await importHistoricalSaleTransactions({ userId: req.auth.user.userId, symbol, rows });
      return res.status(201).json(result);
    } catch (error) {
      rethrowAsBadRequest(error);
    }
  }),
);

router.delete(
  '/positions/:symbol/sales-history',
  asyncHandler(async (req, res) => {
    try {
      const symbol = String(req.params?.symbol || '').trim().toUpperCase();
      const result = await clearHistoricalSaleTransactions({ userId: req.auth.user.userId, symbol });
      return res.status(200).json(result);
    } catch (error) {
      rethrowAsBadRequest(error);
    }
  }),
);

router.get(
  '/positions/:symbol/sales-history/count',
  asyncHandler(async (req, res) => {
    try {
      const symbol = String(req.params?.symbol || '').trim().toUpperCase();
      const count = await getHistoricalSaleCount(req.auth.user.userId, symbol);
      return res.json({ count });
    } catch (error) {
      rethrowAsBadRequest(error);
    }
  }),
);

router.delete(
  '/transactions/:id',
  asyncHandler(async (req, res) => {
    try {
      const transactionId = String(req.params?.id || '').trim();
      const adjustCash =
        String(req.query?.adjustCash || '').trim() === '1' ||
        String(req.query?.adjustCash || '').trim().toLowerCase() === 'true';
      const result = await deletePositionTransaction({ userId: req.auth.user.userId, transactionId, adjustCash });
      return res.status(200).json(result);
    } catch (error) {
      rethrowAsNotFoundOr400(error);
    }
  }),
);

export default router;
