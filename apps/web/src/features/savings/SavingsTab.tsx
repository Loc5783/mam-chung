import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorText,
  FormActions,
  IconButton,
  Loaded,
  MoreButton,
} from "../../components/ui";
import { Modal } from "../../components/ui/Modal";
import { MoneyInput } from "../../components/ui/MoneyInput";
import { apiClient } from "../../lib/apiClient";
import { formatDay, useToday } from "../../lib/day";
import { formatMoney, formatNumber } from "../../lib/format";
import { getData, useKey, usePages, useSave } from "../../lib/query";
import { Contribution, SavingsGoal } from "./types";
const refresh = ["savings"];
type GoalDialogProps = { goal: SavingsGoal; onClose: () => void };
function GoalForm({
  goal,
  onClose,
}: {
  goal?: SavingsGoal;
  onClose: () => void;
}) {
  const [name, setName] = useState(goal?.name ?? "");
  const [targetAmount, setTargetAmount] = useState(goal?.targetAmount ?? 0);
  const [deadline, setDeadline] = useState(goal?.deadline ?? "");
  const [notes, setNotes] = useState(goal?.notes ?? "");
  const save = useSave(
    () => {
      const input = {
        name: name.trim(),
        targetAmount,
        deadline: deadline || null,
        notes: notes.trim(),
      };
      return goal
        ? apiClient.patch(`/savings-goals/${goal.id}`, input)
        : apiClient.post("/savings-goals", input);
    },
    { refresh, message: "Đã lưu mục tiêu.", onDone: onClose },
  );
  return (
    <Modal
      title={goal ? "Sửa mục tiêu" : "Mục tiêu mới"}
      onClose={onClose}
      busy={save.isPending}
    >
      <form
        className="form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (targetAmount) save.mutate();
        }}
      >
        <label>
          Tên mục tiêu
          <input
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Số tiền cần (đ)
          <MoneyInput
            required
            value={targetAmount}
            onChange={setTargetAmount}
          />
        </label>
        <label>
          Hạn (không bắt buộc)
          <input
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />
        </label>
        <label>
          Ghi chú (không bắt buộc)
          <input
            maxLength={1000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        <ErrorText error={save.error} />
        <FormActions busy={save.isPending} onCancel={onClose} />
      </form>
    </Modal>
  );
}
function ContributeForm({ goal, onClose }: GoalDialogProps) {
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(useToday());
  const save = useSave(
    () =>
      apiClient.post(`/savings-goals/${goal.id}/contributions`, {
        amount,
        date,
      }),
    { refresh, message: "Đã góp tiền.", onDone: onClose },
  );
  return (
    <Modal
      title={`Góp vào “${goal.name}”`}
      onClose={onClose}
      busy={save.isPending}
    >
      <form
        className="form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (amount) save.mutate();
        }}
      >
        <label>
          Số tiền (đ)
          <MoneyInput
            required
            className="amount-input"
            value={amount}
            onChange={setAmount}
          />
        </label>
        <label>
          Ngày
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <p className="muted">Tiền góp không tính là khoản chi trong sổ.</p>
        <ErrorText error={save.error} />
        <FormActions busy={save.isPending} submit="Góp" onCancel={onClose} />
      </form>
    </Modal>
  );
}
function History({ goal, onClose }: GoalDialogProps) {
  const key = useKey("savings");
  const url = `/savings-goals/${goal.id}/contributions`;
  const history = usePages<Contribution>(key("contributions", goal.id), url);
  const undo = useSave((id: string) => apiClient.delete(`${url}/${id}`), {
    refresh,
    message: "Đã hoàn tác.",
  });
  return (
    <Modal title={`Lịch sử “${goal.name}”`} onClose={onClose}>
      <ErrorText error={undo.error} />
      <Loaded query={history}>
        {(data) => {
          const items = data.pages.flatMap((p) => p.items);
          return items.length ? (
            <>
              <ul className="rows">
                {items.map((c) => (
                  <li key={c.id}>
                    <span className="row-main">
                      <span className="money">{formatMoney(c.amount)}</span>
                      <span className="muted">
                        {formatDay(c.date)}
                        {c.notes && ` · ${c.notes}`}
                      </span>
                    </span>
                    <Button
                      variant="ghost"
                      disabled={undo.isPending}
                      onClick={() => undo.mutate(c.id)}
                    >
                      <Undo2 size={17} /> Hoàn tác
                    </Button>
                  </li>
                ))}
              </ul>
              <MoreButton query={history} />
            </>
          ) : (
            <EmptyState>Chưa góp lần nào.</EmptyState>
          );
        }}
      </Loaded>
    </Modal>
  );
}
function RemoveGoal({ goal, onClose }: GoalDialogProps) {
  const remove = useSave(() => apiClient.delete(`/savings-goals/${goal.id}`), {
    refresh,
    message: "Đã xóa mục tiêu.",
    onDone: onClose,
  });
  return (
    <ConfirmDialog title="Xóa mục tiêu?" action={remove} onClose={onClose}>
      “{goal.name}” đã góp được {formatMoney(goal.savedAmount)}.
    </ConfirmDialog>
  );
}
const dialogs = {
  edit: GoalForm,
  contribute: ContributeForm,
  history: History,
  remove: RemoveGoal,
};
export function SavingsTab() {
  const key = useKey("savings");
  const goals = useQuery({
    queryKey: key("goals"),
    queryFn: async () =>
      (await getData<{ items: SavingsGoal[] }>("/savings-goals")).items,
  });
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<{
    kind: keyof typeof dialogs;
    goal: SavingsGoal;
  } | null>(null);
  const Dialog = open && dialogs[open.kind];
  return (
    <>
      <div>
        <Button variant="outline" onClick={() => setAdding(true)}>
          <Plus size={18} /> Mục tiêu mới
        </Button>
      </div>
      <Loaded query={goals}>
        {(items) =>
          items.length ? (
            <div className="columns">
              {items.map((goal) => (
                <Card key={goal.id}>
                  <div className="card-header">
                    <h2>{goal.name}</h2>
                    <span>
                      <IconButton
                        label={`Sửa ${goal.name}`}
                        onClick={() => setOpen({ kind: "edit", goal })}
                      >
                        <Pencil size={17} />
                      </IconButton>
                      <IconButton
                        label={`Xóa ${goal.name}`}
                        onClick={() => setOpen({ kind: "remove", goal })}
                      >
                        <Trash2 size={17} />
                      </IconButton>
                    </span>
                  </div>
                  <div>
                    <p>
                      <b>{formatMoney(goal.savedAmount)}</b>{" "}
                      <span className="muted">
                        / {formatMoney(goal.targetAmount)} ·{" "}
                        {formatNumber(goal.progress)}%
                      </span>
                    </p>
                    <div
                      className={`bar ${goal.progress >= 100 ? "bar-full" : ""}`}
                    >
                      <div
                        style={{ width: `${Math.min(goal.progress, 100)}%` }}
                      />
                    </div>
                  </div>
                  {(goal.deadline || goal.notes) && (
                    <p className="muted">
                      {[
                        goal.deadline && `Hạn ${formatDay(goal.deadline)}`,
                        goal.notes,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  <div className="actions">
                    <Button
                      onClick={() => setOpen({ kind: "contribute", goal })}
                    >
                      Góp tiền
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => setOpen({ kind: "history", goal })}
                    >
                      Lịch sử
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState>Chưa có mục tiêu nào.</EmptyState>
          )
        }
      </Loaded>
      {adding && <GoalForm onClose={() => setAdding(false)} />}
      {Dialog && <Dialog goal={open.goal} onClose={() => setOpen(null)} />}
    </>
  );
}
