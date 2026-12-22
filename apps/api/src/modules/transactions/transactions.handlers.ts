import { requireAllowedOrigin } from "@/middleware/allowed-origin.middleware.js";
import { createMovement, deleteMovement, settleMovement, updateMovement } from "../ledger/ledger.service.js";
import express from "express";
import { makeHandler } from "@/middleware/make-handler.js";
import { runProtected } from "@/runtime/run-request.js";
import { getTransactionById, getTransactions, setTransactionCategory } from "./transactions.service.js";

export function createTransactionRouter(run = runProtected) {
  const router = express.Router();
  router.post("/", requireAllowedOrigin, makeHandler(run)((req) => createMovement(req.body)));
  router.put("/:transactionId/splits", requireAllowedOrigin, makeHandler(run)((req) => settleMovement(req.params.transactionId, req.body)));
  router.put("/:transactionId", requireAllowedOrigin, makeHandler(run)((req) => updateMovement(req.params.transactionId, req.body)));
  router.delete("/:transactionId", requireAllowedOrigin, makeHandler(run)((req) => deleteMovement(req.params.transactionId)));
  router.get("/", makeHandler(run)((req) => getTransactions(req.query)));
  router.patch("/:transactionId/category", requireAllowedOrigin, makeHandler(run)((req) => setTransactionCategory(req.params.transactionId, req.body)));
  router.get("/:transactionId", makeHandler(run)((req) => getTransactionById(req.params.transactionId)));
  return router;
}

export const transactionRouter = createTransactionRouter();
