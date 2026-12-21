import { UserAccess } from "../../core/users";
import { TransactionRunner } from "../../core/transactions";
import { AppError } from "../../utils/AppError";
import { objectId } from "../../core/schemas";
import * as schema from "./schemas";
import { Category, CategoryRepository, CategoryData } from "./types";
export function requireCategory(items: Category[], id: string) {
  const c = items.find((item) => item.id === id);
  if (!c) throw new AppError(404, "NOT_FOUND", "Không tìm thấy danh mục.");
  return c;
}
function editable(items: Category[], id: string) {
  const c = requireCategory(items, id);
  if (c.isSystem)
    throw new AppError(
      403,
      "SYSTEM_CATEGORY",
      "Không thể thay đổi danh mục mặc định.",
    );
  return c;
}
function unique(items: Category[], data: CategoryData, id?: string) {
  const key = (name: string) => name.normalize("NFKC").toLowerCase();
  if (
    items.some(
      (c) =>
        c.id !== id && c.type === data.type && key(c.name) === key(data.name),
    )
  )
    throw new AppError(409, "CATEGORY_EXISTS", "Danh mục đã tồn tại.");
}
export class CategoryService {
  constructor(
    private readonly repo: CategoryRepository,
    private readonly users: UserAccess,
    private readonly transactions: TransactionRunner,
  ) {}
  list(user: string) {
    return this.transactions.run(async (s) => {
      await this.users.read(user, s);
      return { items: await this.repo.list(user, s) };
    });
  }
  create(user: string, raw: unknown) {
    const input = schema.category.parse(raw);
    return this.transactions.run(async (s) => {
      await this.users.lock(user, s);
      const data = { ...input, icon: input.icon ?? "Ellipsis" };
      unique(await this.repo.list(user, s), data);
      return this.repo.save(user, data, null, s);
    });
  }
  update(user: string, key: unknown, raw: unknown) {
    const id = objectId.parse(key),
      patch = schema.editCategory.parse(raw);
    return this.transactions.run(async (s) => {
      await this.users.lock(user, s);
      const items = await this.repo.list(user, s),
        c = editable(items, id);
      const data = {
        type: c.type,
        name: patch.name ?? c.name,
        icon: patch.icon ?? c.icon,
      };
      unique(items, data, id);
      if (c.name !== data.name)
        await this.repo.renameDefaultDescriptions(user, c, data.name, s);
      return this.repo.save(user, data, id, s);
    });
  }
  remove(user: string, key: unknown, raw: unknown) {
    const id = objectId.parse(key),
      { replacementId } = schema.replacement.parse(raw);
    return this.transactions.run(async (s) => {
      await this.users.lock(user, s);
      const items = await this.repo.list(user, s),
        c = editable(items, id),
        replacement = replacementId
          ? requireCategory(items, replacementId)
          : undefined;
      if (
        (replacement &&
          (replacement.id === id || replacement.type !== c.type)) ||
        (!replacement && (await this.repo.used(user, id, s)))
      )
        throw new AppError(
          400,
          "REPLACEMENT_REQUIRED",
          "Hãy chọn danh mục thay thế cùng loại.",
        );
      if (replacement)
        await this.repo.renameDefaultDescriptions(user, c, replacement.name, s);
      await this.repo.remove(user, id, replacement, s);
    });
  }
}
