import express from "express";
import { requireAllowedOrigin } from "@/middleware/allowed-origin.middleware.js";
import { makeHandler } from "@/middleware/make-handler.js";
import { runProtected } from "@/runtime/run-request.js";
import type { SourceKind } from "@finex/shared/ledger/ledger.schema.js";
import { accrueSource, createPlanMovements, deletePlanMovements, deleteSource, listSources, savePlan, saveSource, sourceHistory } from "./ledger.service.js";
export function createSourceRouter(kind: SourceKind, run = runProtected) {
  const router = express.Router();
  router.get("/", makeHandler(run)((req) => listSources(kind, undefined, req.query)));
  router.get("/:id", makeHandler(run)((req) => listSources(kind, req.params.id, req.query)));
  router.get("/:id/history", makeHandler(run)((req) => sourceHistory(kind, req.params.id)));
  router.post("/", requireAllowedOrigin, makeHandler(run)((req) => saveSource(kind, req.body)));
  router.patch("/:id", requireAllowedOrigin, makeHandler(run)((req) => saveSource(kind, req.body, req.params.id)));
  router.delete("/:id", requireAllowedOrigin, makeHandler(run)((req) => deleteSource(kind, req.params.id)));
  router.post("/:id/accrue", requireAllowedOrigin, makeHandler(run)((req) => accrueSource(kind, req.params.id, req.body ?? {})));
  if (kind === "income") {
    router.put("/:id/plan", requireAllowedOrigin, makeHandler(run)((req) => savePlan(req.params.id, req.body)));
    router.post("/:id/plan/movements", requireAllowedOrigin, makeHandler(run)((req) => createPlanMovements(req.params.id)));
    router.delete("/:id/plan/movements", requireAllowedOrigin, makeHandler(run)((req) => deletePlanMovements(req.params.id)));
  }
  return router;
}
