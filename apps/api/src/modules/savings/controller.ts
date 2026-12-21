import { asyncHandler } from "../../utils/asyncHandler";
import { SavingsService } from "./savings.service";
export class SavingsController {
  constructor(private readonly service: SavingsService) {}
  list = asyncHandler(async (req, res) => {
    res.status(200).json(await this.service.list(req.user!.id));
  });
  create = asyncHandler(async (req, res) => {
    res.status(201).json(await this.service.create(req.user!.id, req.body));
  });
  update = asyncHandler(async (req, res) => {
    res
      .status(200)
      .json(await this.service.update(req.user!.id, req.params.id, req.body));
  });
  remove = asyncHandler(async (req, res) => {
    await this.service.remove(req.user!.id, req.params.id);
    res.status(204).end();
  });
  contributions = asyncHandler(async (req, res) => {
    res
      .status(200)
      .json(
        await this.service.contributions(
          req.user!.id,
          req.params.id,
          req.query,
        ),
      );
  });
  contribute = asyncHandler(async (req, res) => {
    res
      .status(201)
      .json(
        await this.service.contribute(req.user!.id, req.params.id, req.body),
      );
  });
  undoContribution = asyncHandler(async (req, res) => {
    res
      .status(200)
      .json(
        await this.service.undoContribution(
          req.user!.id,
          req.params.id,
          req.params.contributionId,
        ),
      );
  });
}
