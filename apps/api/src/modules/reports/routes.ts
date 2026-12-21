import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { ReportsController } from "./controller";
export function routes(c: ReportsController) {
  const r = Router();
  r.get("/reports/overview", auth, c.overview);
  return r;
}
