import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { LedgerController } from "./controller";
export function routes(c: LedgerController) {
  const r = Router();
  r.get("/ledger/categories", auth, c.listCategories);
  r.post("/ledger/categories", auth, c.createCategory);
  r.patch("/ledger/categories/:id", auth, c.updateCategory);
  r.delete("/ledger/categories/:id", auth, c.removeCategory);
  return r;
}
