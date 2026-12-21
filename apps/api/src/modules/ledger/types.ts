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
  renameDefaultDescriptions(
    user: string,
    category: Category,
    name: string,
    s: Session,
  ): Promise<void>;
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

  find(user: string, id: string, s: Session): Promise<Wallet | null>;
  update(user: string, id: string, balance: number, s: Session): Promise<void>;
}
export type LedgerRow = {
  type: EntryType;
  amount: number;
  date: Date;
  categoryId: string;
};
export interface LedgerReader {
  rows(
    userId: string,
    start: Date,
    end: Date,
    session: Session,
  ): Promise<LedgerRow[]>;
  categoryNames(userId: string, session: Session): Promise<Map<string, string>>;
}
export type EntryData = LedgerRow & {
  walletId: string;
  description: string;
  notes: string;
};
export type StoredEntry = EntryData & { id: string };
export type Entry = Omit<LedgerRow, "date"> & {
  id: string;
  date: string;
  categoryName: string;
  categoryIcon: string;
  note: string;
};
export type EntryFilter = {
  page: number;
  limit: number;
  range?: { start: Date; end: Date };
  categoryId?: string;
  type?: EntryType;
  search?: string;
};
export interface EntryRepository extends Pick<LedgerReader, "rows"> {
  page(
    user: string,
    filter: EntryFilter,
    s: Session,
  ): Promise<{ items: StoredEntry[]; total: number }>;
  find(user: string, id: string, s: Session): Promise<StoredEntry | null>;
  save(
    user: string,
    id: string | null,
    data: EntryData,
    s: Session,
  ): Promise<StoredEntry>;
  remove(user: string, id: string, s: Session): Promise<void>;
}
export interface WalletAccess {
  getOrCreate(user: string, s: Session): Promise<Wallet>;
  adjust(
    user: string,
    id: string,
    s: Session,
    ...changes: number[]
  ): Promise<void>;
}
