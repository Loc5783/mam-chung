import { useId, useRef, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import {
  Button,
  ErrorText,
  FormActions,
  IconButton,
  Segmented,
} from "../../components/ui";
import { MoneyInput } from "../../components/ui/MoneyInput";
import { apiClient } from "../../lib/apiClient";
import { useToday } from "../../lib/day";
import { burstAt, cheer, play } from "../../lib/fun";
import { useCategories } from "../ledger/api";
import { entryTypes } from "../ledger/EntryForm";
import { RecurrenceSelect } from "../todos/TodoAdd";
import {
  Draft,
  ParsedItem,
  problemOf,
  refreshOf,
  saveDraft,
  toDraft,
} from "./drafts";

const titles = {
  expense: "Khoản chi",
  income: "Khoản thu",
  todo: "Việc cần làm",
  weight: "Cân nặng",
};

function DraftCard({
  draft,
  index,
  onChange,
  onRemove,
}: {
  draft: Draft;
  index: number;
  onChange: (next: Draft) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const today = useToday();
  const categories = useCategories();
  return (
    <div role="group" aria-labelledby={id} className="draft">
      <div className="draft-head">
        <h3 id={id}>{titles[draft.kind]}</h3>
        <IconButton label={`Bỏ mục ${index + 1}`} onClick={onRemove}>
          <X size={18} />
        </IconButton>
      </div>
      {draft.kind === "todo" ? (
        <>
          <label>
            Tên việc
            <input
              value={draft.title}
              maxLength={200}
              onChange={(e) => onChange({ ...draft, title: e.target.value })}
            />
          </label>
          <div className="form-row">
            <label>
              Hạn
              <input
                type="date"
                value={draft.deadline}
                onChange={(e) =>
                  onChange({ ...draft, deadline: e.target.value })
                }
              />
            </label>
            {draft.deadline && (
              <label>
                Lặp lại
                <RecurrenceSelect
                  value={draft.recurrence}
                  onChange={(recurrence) => onChange({ ...draft, recurrence })}
                />
              </label>
            )}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={draft.important}
              onChange={(e) =>
                onChange({ ...draft, important: e.target.checked })
              }
            />
            Quan trọng
          </label>
        </>
      ) : draft.kind === "weight" ? (
        <div className="form-row">
          <label>
            Cân nặng (kg)
            <input
              inputMode="decimal"
              value={draft.kg}
              onChange={(e) => onChange({ ...draft, kg: e.target.value })}
            />
          </label>
          <label>
            Ngày
            <input
              type="date"
              max={today}
              value={draft.date}
              onChange={(e) => onChange({ ...draft, date: e.target.value })}
            />
          </label>
        </div>
      ) : (
        <>
          <Segmented
            label="Loại"
            items={entryTypes}
            value={draft.kind}
            onChange={(kind) => onChange({ ...draft, kind, categoryId: "" })}
          />
          <div className="form-row">
            <label>
              Số tiền (đ)
              <MoneyInput
                value={draft.amount}
                onChange={(amount) => onChange({ ...draft, amount })}
              />
            </label>
            <label>
              Danh mục
              <select
                value={draft.categoryId}
                onChange={(e) =>
                  onChange({ ...draft, categoryId: e.target.value })
                }
              >
                <option value="">Chọn danh mục</option>
                {(categories.data ?? [])
                  .filter((c) => c.type === draft.kind)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Ngày
              <input
                type="date"
                value={draft.date}
                onChange={(e) => onChange({ ...draft, date: e.target.value })}
              />
            </label>
          </div>
          <label>
            Ghi chú
            <input
              value={draft.note}
              maxLength={1200}
              placeholder="Không bắt buộc"
              onChange={(e) => onChange({ ...draft, note: e.target.value })}
            />
          </label>
        </>
      )}
    </div>
  );
}

/** Bé Mầm ghi hộ: one sentence in, cards to check, nothing saved before Lưu. */
export function Helper({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  const box = useRef<HTMLElement>(null);
  const next = useRef(0);
  const client = useQueryClient();
  const [text, setText] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [problem, setProblem] = useState("");
  const save = useMutation({
    mutationFn: async (list: Draft[]) => {
      const groups = new Set<string>();
      try {
        for (const draft of list) {
          await saveDraft(draft);
          refreshOf(draft).forEach((group) => groups.add(group));
          setDrafts((now) => now.filter((d) => d.id !== draft.id));
        }
      } finally {
        groups.forEach(
          (group) => void client.invalidateQueries({ queryKey: [group] }),
        );
      }
      return list.length;
    },
    onSuccess: (count) => {
      play("pop");
      if (box.current) burstAt(box.current, 12);
      cheer(`Xong! Đã ghi ${count} mục ✨`);
      setText("");
    },
  });
  const read = useMutation({
    mutationFn: async (sentence: string) =>
      (
        await apiClient.post<{ items: ParsedItem[] }>(
          "/mascot/parse",
          { text: sentence },
          { timeout: 60_000 },
        )
      ).data.items,
    onMutate: () => cheer("Để mình xem nào… ✍️"),
    onSuccess: (items) => {
      setProblem("");
      save.reset();
      setDrafts(items.map((item) => toDraft(item, ++next.current)));
    },
  });
  const ask = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim() && !read.isPending) read.mutate(text.trim());
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (save.isPending) return;
    const bad = drafts.findIndex((draft) => problemOf(draft));
    if (bad >= 0)
      return setProblem(`Mục ${bad + 1}: ${problemOf(drafts[bad])}`);
    setProblem("");
    save.mutate(drafts);
  };
  const cancel = () => {
    setDrafts([]);
    setProblem("");
    save.reset();
  };
  return (
    <section ref={box} className="card helper" aria-labelledby={titleId}>
      <div className="card-header">
        <h2 id={titleId}>Bé Mầm ghi hộ</h2>
        <IconButton label="Đóng khung ghi hộ" onClick={onClose}>
          <X size={20} />
        </IconButton>
      </div>
      <p className="muted">
        Gõ một câu, Bé Mầm điền sẵn. Bạn xem lại rồi bấm Lưu.
      </p>
      <form className="helper-ask" onSubmit={ask}>
        <input
          aria-label="Câu muốn ghi"
          autoFocus
          maxLength={500}
          placeholder="Ví dụ: ăn trưa 45k, mai mua sữa, cân 68,5kg"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button
          type="submit"
          disabled={!text.trim() || read.isPending}
          aria-busy={read.isPending}
        >
          {read.isPending ? "Đang đọc…" : "Ghi"}
        </Button>
      </form>
      <ErrorText error={read.error} />
      {read.isSuccess && !read.data.length && (
        <p className="muted">
          Mình chưa hiểu câu này. Bạn ghi kèm số tiền hoặc tên việc nhé, ví dụ
          "ăn trưa 45k".
        </p>
      )}
      {drafts.length > 0 && (
        <form className="form" onSubmit={submit} noValidate>
          {drafts.map((draft, index) => (
            <DraftCard
              key={draft.id}
              draft={draft}
              index={index}
              onChange={(changed) =>
                setDrafts((now) =>
                  now.map((d) => (d.id === changed.id ? changed : d)),
                )
              }
              onRemove={() =>
                setDrafts((now) => now.filter((d) => d.id !== draft.id))
              }
            />
          ))}
          {problem && (
            <p className="error-box" role="alert">
              {problem}
            </p>
          )}
          <ErrorText error={save.error} />
          <FormActions
            busy={save.isPending}
            submit={`Lưu ${drafts.length} mục`}
            onCancel={cancel}
          />
        </form>
      )}
    </section>
  );
}
