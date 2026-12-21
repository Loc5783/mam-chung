import { asyncHandler } from "../../utils/asyncHandler";
import { CategoryService } from "./category.service";
export class LedgerController {
  constructor(private readonly categories: CategoryService) {}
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
}
