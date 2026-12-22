import { requireAllowedOrigin } from "@/middleware/allowed-origin.middleware.js";
import { makeHandler } from "@/middleware/make-handler.js";
import { runProtected } from "@/runtime/run-request.js";
import express from "express";
import {
  createAccount,
  deleteAccount,
  getAccountById,
  getHistoryBalance,
  getUserAccounts,
  updateAccount,
} from "./accounts.service.js";

export function createAccountRouter(run = runProtected) {
  const router = express.Router();
  router.get(
    "/",
    makeHandler(run)(() => getUserAccounts()),
  );
  router.get(
    "/balance-history",
    makeHandler(run)((req) => getHistoryBalance(req.query)),
  );
  router.get(
    "/:accountId",
    makeHandler(run)((req) => getAccountById(req.params.accountId)),
  );
  router.post(
    "/",
    requireAllowedOrigin,
    makeHandler(run)((req) => createAccount(req.body)),
  );
  router.patch(
    "/:accountId",
    requireAllowedOrigin,
    makeHandler(run)((req) => updateAccount(req.params.accountId, req.body)),
  );
  router.delete(
    "/:accountId",
    requireAllowedOrigin,
    makeHandler(run)((req) => deleteAccount(req.params.accountId)),
  );
  return router;
}
export const accountRouter = createAccountRouter();
