import { mongoUserAccess } from "../../core/users";
import { mongoTransactions } from "../../core/transactions";
import { routes } from "./routes";
import { systemClock } from "../../core/clock";
import { ledgerReader } from "../ledger";
import { ReportService } from "./report.service";
import { ReportsController } from "./controller";
export function createReportsRouter() {
  return routes(
    new ReportsController(
      new ReportService(
        ledgerReader,
        mongoUserAccess,
        mongoTransactions,
        systemClock,
      ),
    ),
  );
}
