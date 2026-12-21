import { asyncHandler } from "../../utils/asyncHandler";
import { CategoryService } from "./category.service";
import { LedgerService } from "./ledger.service";
export class LedgerController {
  constructor(
    private readonly categories: CategoryService,
    private readonly ledger: LedgerService,
  ) {}
  listCategories = asyncHandler(async (req, res) => {
    res.status(200).json(await this.categories.list(req.user!.id));
  });
  createCategory = asyncHandler(async (req, res) => {
    res.status(201).json(await this.categories.create(req.user!.id, req.body));
  });
  updateCategory = asyncHandler(async (req, res) => {
    res
      .status(200)
      .json(
        await this.categories.update(req.user!.id, req.params.id, req.body),
      );
  });
  removeCategory = asyncHandler(async (req, res) => {
    await this.categories.remove(req.user!.id, req.params.id, req.body);
    res.status(204).end();
  });
  entries = asyncHandler(async (req, res) => {
    res.status(200).json(await this.ledger.list(req.user!.id, req.query));
  });
  create = asyncHandler(async (req, res) => {
    res.status(201).json(await this.ledger.create(req.user!.id, req.body));
  });
  update = asyncHandler(async (req, res) => {
    res
      .status(200)
      .json(await this.ledger.update(req.user!.id, req.params.id, req.body));
  });
  remove = asyncHandler(async (req, res) => {
    await this.ledger.remove(req.user!.id, req.params.id);
    res.status(204).end();
  });
  summary = asyncHandler(async (req, res) => {
    res.status(200).json(await this.ledger.summary(req.user!.id, req.query));
  });
}
