import { useState, type FormEvent } from "react";
import { ErrorText, FormActions, Loaded, Segmented } from "../../components/ui";
import { Modal } from "../../components/ui/Modal";
import { MoneyInput } from "../../components/ui/MoneyInput";
import { apiClient } from "../../lib/apiClient";
import { useToday } from "../../lib/day";
import { useSave } from "../../lib/query";
import { ledgerData, useCategories } from "./api";
import { CategoryIcon } from "./CategoryIcon";
import { Entry, EntryInput, EntryType } from "./types";
export const entryTypes = [
  ["expense", "Chi"],
  ["income", "Thu"],
] as const;
export function EntryForm({
  entry,
  onClose,
}: {
  entry?: Entry;
  onClose: () => void;
}) {
  const today = useToday();
  const categories = useCategories();
  const [type, setType] = useState<EntryType>(entry?.type ?? "expense");
  const [amount, setAmount] = useState(entry?.amount ?? 0);
  const [categoryId, setCategoryId] = useState(entry?.categoryId ?? "");
  const [note, setNote] = useState(entry?.note ?? "");
  const [date, setDate] = useState(entry?.date ?? today);
  const [problem, setProblem] = useState("");
  const save = useSave(
    (input: EntryInput) =>
      entry
        ? apiClient.patch(`/ledger/entries/${entry.id}`, input)
        : apiClient.post("/ledger/entries", input),
    { refresh: ledgerData, message: "Đã lưu.", onDone: onClose },
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!amount) return setProblem("Nhập số tiền.");
    if (!categoryId) return setProblem("Chọn danh mục.");
    if (!date) return setProblem("Chọn ngày.");
    setProblem("");
    save.mutate({ type, amount, categoryId, date, note: note.trim() });
  };
  return (
    <Modal
      title={entry ? "Sửa khoản" : "Ghi khoản mới"}
      onClose={onClose}
      busy={save.isPending}
    >
      <form className="form" onSubmit={submit} noValidate>
        <Segmented
          label="Loại"
          items={entryTypes}
          value={type}
          onChange={(next) => {
            setType(next);
            setCategoryId("");
          }}
        />
        <label>
          Số tiền (đ)
          <MoneyInput
            className="amount-input"
            value={amount}
            onChange={setAmount}
          />
        </label>
        <fieldset>
          <legend className="field-title">Danh mục</legend>
          <Loaded query={categories}>
            {(items) => (
              <div className="chips">
                {items
                  .filter((c) => c.type === type)
                  .map((c) => (
                    <label className="chip" key={c.id}>
                      <input
                        type="radio"
                        name="category"
                        checked={categoryId === c.id}
                        onChange={() => setCategoryId(c.id)}
                      />
                      <span>
                        <CategoryIcon name={c.icon} size={16} />
                        {c.name}
                      </span>
                    </label>
                  ))}
              </div>
            )}
          </Loaded>
        </fieldset>
        <label>
          Ghi chú
          <input
            value={note}
            maxLength={1200}
            placeholder="Không bắt buộc"
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <label>
          Ngày
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        {problem && (
          <p className="error-box" role="alert">
            {problem}
          </p>
        )}
        <ErrorText error={save.error} />
        <FormActions busy={save.isPending} onCancel={onClose} />
      </form>
    </Modal>
  );
}
