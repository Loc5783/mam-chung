import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { LedgerController } from "./controller";
export function routes(c: LedgerController) {
  const r = Router();
  r.get("/ledger/categories", auth, c.listCategories);
  r.post("/ledger/categories", auth, c.createCategory);
  r.patch("/ledger/categories/:id", auth, c.updateCategory);
  r.delete("/ledger/categories/:id", auth, c.removeCategory);
  r.get("/ledger/entries", auth, c.entries);
  r.post("/ledger/entries", auth, c.create);
  r.patch("/ledger/entries/:id", auth, c.update);
  r.delete("/ledger/entries/:id", auth, c.remove);
  r.get("/ledger/summary", auth, c.summary);
  return r;
}
