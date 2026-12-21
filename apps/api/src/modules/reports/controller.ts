import { asyncHandler } from "../../utils/asyncHandler";
import { ReportService } from "./report.service";
export class ReportsController {
  constructor(private readonly service: ReportService) {}
  overview = asyncHandler(async (req, res) => {
    res.status(200).json(await this.service.overview(req.user!.id, req.query));
  });
}
