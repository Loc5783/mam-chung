export type SavingsGoal = {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  progress: number;
  deadline: string | null;
  notes: string;
};
export type Contribution = {
  id: string;
  amount: number;
  date: string;
  notes: string;
};
