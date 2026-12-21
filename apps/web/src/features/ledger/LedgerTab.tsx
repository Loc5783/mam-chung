import { useState } from "react";
import { Tags, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  ConfirmDialog,
  CountUp,
  EmptyState,
  IconButton,
  Loaded,
  MoreButton,
} from "../../components/ui";
import { MonthPicker } from "../../components/ui/MonthPicker";
import { apiClient } from "../../lib/apiClient";
import { relativeDay, shiftMonth, useToday } from "../../lib/day";
import { formatMoney } from "../../lib/format";
import { useDebounced, useSave } from "../../lib/query";
import { ledgerData, useCategories, useEntries, useLedgerSummary } from "./api";
import { CategoryIcon } from "./CategoryIcon";
import { CategoryManager } from "./CategoryManager";
import { EntryForm } from "./EntryForm";
import { Entry, LedgerSummary } from "./types";
function Summary({ data }: { data: LedgerSummary }) {
  const spending = data.byCategory
    .filter((c) => c.type === "expense")
    .sort((a, b) => b.amount - a.amount);
  const top = spending[0]?.amount ?? 0;
  return (
    <Card>
      <dl className="stats">
        <div className="stat">
          <dt>Đã chi</dt>
          <dd>
            <CountUp value={data.expense} format={formatMoney} />
          </dd>
        </div>
        <div className="stat">
          <dt>Đã thu</dt>
          <dd>
            <CountUp value={data.income} format={formatMoney} />
          </dd>
        </div>
        <div className="stat">
          <dt>Chênh lệch</dt>
          <dd>
            <CountUp value={data.net} format={formatMoney} />
          </dd>
        </div>
      </dl>
      {spending.length > 0 && (
        <>
          <h2>Chi theo danh mục</h2>
          <ul className="bar-list">
            {spending.map((c) => (
              <li key={c.categoryId}>
                <div>
                  <span>{c.name}</span>
                  <span className="money">{formatMoney(c.amount)}</span>
                </div>
                <div className="bar">
                  <div style={{ width: `${(c.amount / top) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
function EntryRows({
  entries,
  today,
  onEdit,
  onRemove,
}: {
  entries: Entry[];
  today: string;
  onEdit: (entry: Entry) => void;
  onRemove: (entry: Entry) => void;
}) {
  const days = [...new Set(entries.map((e) => e.date))];
  return (
    <div>
      {days.map((day) => (
        <section key={day}>
          <h3 className="group-title">{relativeDay(day, today)}</h3>
          <ul className="rows">
            {entries
              .filter((e) => e.date === day)
              .map((e) => (
                <li key={e.id}>
                  <span className="row-icon">
                    <CategoryIcon name={e.categoryIcon} />
                  </span>
                  <button
                    type="button"
                    className="row-main"
                    aria-label={`Sửa ${e.categoryName} ${formatMoney(e.amount)}`}
                    onClick={() => onEdit(e)}
                  >
                    <span>{e.categoryName}</span>
                    {e.note && <span className="muted">{e.note}</span>}
                  </button>
                  <span
                    className={`money ${e.type === "income" ? "positive" : ""}`}
                  >
                    {e.type === "income" ? "+" : "−"}
                    {formatMoney(e.amount)}
                  </span>
                  <IconButton
                    label={`Xóa ${e.categoryName} ${formatMoney(e.amount)}`}
                    onClick={() => onRemove(e)}
                  >
                    <Trash2 size={17} />
                  </IconButton>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
function RemoveEntry({
  entry,
  onClose,
}: {
  entry: Entry;
  onClose: () => void;
}) {
  const remove = useSave(
    () => apiClient.delete(`/ledger/entries/${entry.id}`),
    { refresh: ledgerData, message: "Đã xóa.", onDone: onClose },
  );
  return (
    <ConfirmDialog title="Xóa khoản này?" action={remove} onClose={onClose}>
      {entry.note || entry.categoryName}: {formatMoney(entry.amount)}
    </ConfirmDialog>
  );
}
export function LedgerTab() {
  const today = useToday(),
    thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [categoryId, setCategoryId] = useState("");
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<Entry | null>(null);
  const [removing, setRemoving] = useState<Entry | null>(null);
  const [managing, setManaging] = useState(false);
  const search = useDebounced(text.trim());
  const summary = useLedgerSummary(month);
  const categories = useCategories();
  const entries = useEntries({
    month,
    ...(search ? { search } : {}),
    ...(categoryId ? { categoryId } : {}),
  });
  return (
    <>
      <div className="card-header">
        <MonthPicker
          value={month}
          max={shiftMonth(thisMonth, 12)}
          onChange={setMonth}
        />
        <Button variant="outline" onClick={() => setManaging(true)}>
          <Tags size={17} /> Danh mục
        </Button>
      </div>
      <Loaded query={summary}>{(data) => <Summary data={data} />}</Loaded>
      <Card>
        <div className="form-row">
          <input
            type="search"
            aria-label="Tìm ghi chú"
            placeholder="Tìm ghi chú"
            value={text}
            maxLength={100}
            onChange={(e) => setText(e.target.value)}
          />
          <select
            aria-label="Lọc danh mục"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">Mọi danh mục</option>
            {(["expense", "income"] as const).map((type) => (
              <optgroup key={type} label={type === "expense" ? "Chi" : "Thu"}>
                {categories.data
                  ?.filter((c) => c.type === type)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>
        <Loaded query={entries}>
          {(data) => {
            const items = data.pages.flatMap((p) => p.items);
            return items.length ? (
              <>
                <EntryRows
                  entries={items}
                  today={today}
                  onEdit={setEditing}
                  onRemove={setRemoving}
                />
                <MoreButton query={entries} />
              </>
            ) : (
              <EmptyState>
                {search || categoryId
                  ? "Không có khoản nào phù hợp trong tháng này."
                  : "Chưa có khoản nào trong tháng này."}
              </EmptyState>
            );
          }}
        </Loaded>
      </Card>
      {editing && (
        <EntryForm entry={editing} onClose={() => setEditing(null)} />
      )}
      {removing && (
        <RemoveEntry entry={removing} onClose={() => setRemoving(null)} />
      )}
      {managing && <CategoryManager onClose={() => setManaging(false)} />}
    </>
  );
}
