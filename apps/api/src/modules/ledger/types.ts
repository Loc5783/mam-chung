import type { ClientSession as Session } from "mongoose";
export type EntryType = "income" | "expense";
export type Category = {
  id: string;
  name: string;
  type: EntryType;
  icon: string;
  isSystem: boolean;
};
export type CategoryData = Pick<Category, "name" | "type" | "icon">;
export interface CategoryRepository {
  list(user: string, s: Session): Promise<Category[]>;
  save(
    user: string,
    data: CategoryData,
    id: string | null,
    s: Session,
  ): Promise<Category>;
  used(user: string, id: string, s: Session): Promise<boolean>;
  remove(
    user: string,
    id: string,
    replacement: Category | undefined,
    s: Session,
  ): Promise<void>;
}
export type Wallet = { id: string; allowNegative: boolean; balance: number };
export interface WalletRepository {
  findDefault(user: string, s: Session): Promise<Wallet | null>;
  create(user: string, s: Session): Promise<Wallet>;
}
