import type { ClientSession as Session } from "mongoose";
export type GoalData = {
  name: string;
  targetAmount: number;
  savedAmount: number;
  deadline: string | null;
  notes: string;
};
export type StoredGoal = GoalData & { id: string };
export type SavingsGoal = StoredGoal & { progress: number };
export type Contribution = {
  id: string;
  amount: number;
  date: string;
  notes: string;
};
export type Payment = Omit<Contribution, "date"> & { date: Date };
export interface SavingsRepository {
  list(user: string, s: Session): Promise<StoredGoal[]>;
  find(user: string, id: string, s: Session): Promise<StoredGoal | null>;
  create(user: string, data: GoalData, s: Session): Promise<StoredGoal>;
  update(
    user: string,
    id: string,
    patch: Partial<GoalData>,
    s: Session,
  ): Promise<StoredGoal>;
  remove(user: string, id: string, s: Session): Promise<void>;
  add(
    user: string,
    id: string,
    data: Omit<Payment, "id">,
    s: Session,
  ): Promise<Payment>;
  undo(
    user: string,
    id: string,
    key: string,
    s: Session,
  ): Promise<number | null>;
  history(
    user: string,
    id: string,
    page: number,
    limit: number,
    s: Session,
  ): Promise<{ items: Payment[]; total: number }>;
}
