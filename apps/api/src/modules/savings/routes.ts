import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { SavingsController } from "./controller";
export function routes(c: SavingsController) {
  const r = Router();
  r.get("/savings-goals", auth, c.list);
  r.post("/savings-goals", auth, c.create);
  r.patch("/savings-goals/:id", auth, c.update);
  r.delete("/savings-goals/:id", auth, c.remove);
  r.get("/savings-goals/:id/contributions", auth, c.contributions);
  r.post("/savings-goals/:id/contributions", auth, c.contribute);
  r.delete(
    "/savings-goals/:id/contributions/:contributionId",
    auth,
    c.undoContribution,
  );
  return r;
}
