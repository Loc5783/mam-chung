import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Tags, Trash2 } from "lucide-react";
import { chartColors } from "../../components/charts";
import { Donut, donutColor } from "../../components/charts/Donut";
import {
  Button,
  Card,
  ConfirmDialog,
  CountUp,
  EmptyState,
  IconButton,
  Loaded,
} from "../../components/ui";
import { MonthPicker } from "../../components/ui/MonthPicker";
import { Pager } from "../../components/ui/Pager";
import { apiClient } from "../../lib/apiClient";
import { relativeDay, shiftMonth, useToday } from "../../lib/day";
import { formatMoney, formatNumber, formatShortMoney } from "../../lib/format";
import { isCalm, slideIn } from "../../lib/motion";
import { useDebounced, useSave } from "../../lib/query";
import {
  entriesPerPage,
  ledgerData,
  useCategories,
  useEntries,
  useLedgerSummary,
} from "./api";
import { CategoryIcon } from "./CategoryIcon";
import { CategoryManager } from "./CategoryManager";
import { EntryForm } from "./EntryForm";
import { Entry, LedgerSummary } from "./types";
/** Spending by category, largest first: the order the ring colours follow. */
const spendingOf = (data: LedgerSummary) =>
  data.byCategory
    .filter((c) => c.type === "expense")
    .sort((a, b) => b.amount - a.amount);
function Summary({ data }: { data: LedgerSummary }) {
  const spending = spendingOf(data);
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
          <dt>Số dư còn lại</dt>
          <dd>
            <CountUp value={data.net} format={formatMoney} />
          </dd>
        </div>
      </dl>
      {spending.length > 0 && (
        <>
          <h2>Chi theo danh mục</h2>
          <ul className="bar-list">
            {spending.map((c, i) => (
              <li key={c.categoryId}>
                <div>
                  <span>{c.name}</span>
                  <span className="money">{formatMoney(c.amount)}</span>
                </div>
                <div className="bar">
                  {/* The bar wears its slice's colour, so the bars name the ring's slices. */}
                  <div
                    style={
                      {
                        width: `${(c.amount / top) * 100}%`,
                        "--bar": donutColor(i),
                      } as CSSProperties
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
/**
 * The month's spending as a ring, beside the totals. What is left of the income
 * gets the last slice, so the whole ring is the income.
 */
function Share({ data }: { data: LedgerSummary }) {
  const spending = spendingOf(data).map((c) => ({
    name: c.name,
    value: c.amount,
  }));
  const left = data.net > 0;
  return (
    <Card className="share">
      <h2>Tỉ lệ chi</h2>
      {spending.length || left ? (
        <div>
          <Donut
            legend={false}
            label={`Tỉ lệ chi theo danh mục${left ? " và số dư còn lại" : ""}`}
            center={left ? "còn lại" : "tổng chi"}
            value={left ? data.net : data.expense}
            total={formatShortMoney}
            format={formatMoney}
            parts={
              left
                ? [
                    ...spending,
                    {
                      name: "Số dư còn lại",
                      value: data.net,
                      color: chartColors.left,
                    },
                  ]
                : spending
            }
          />
          {left && (
            <p className="share-left">
              <i style={{ background: chartColors.left }} />
              Còn lại{" "}
              {formatNumber(Math.round((data.net / data.income) * 1000) / 10)}%
            </p>
          )}
        </div>
      ) : (
        <p className="muted">Tháng này chưa có khoản chi.</p>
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
  const [page, setPage] = useState(1);
  // A new month, search or filter starts again from its newest entries.
  const filter = `${month}|${search}|${categoryId}`;
  const [shownFilter, setShownFilter] = useState(filter);
  if (shownFilter !== filter) {
    setShownFilter(filter);
    setPage(1);
  }
  const summary = useLedgerSummary(month);
  const categories = useCategories();
  const entries = useEntries({
    month,
    ...(search ? { search } : {}),
    ...(categoryId ? { categoryId } : {}),
    page,
  });
  const pages = Math.max(
    1,
    Math.ceil((entries.data?.total ?? 0) / entriesPerPage),
  );
  // After a delete the open page can be past the end: show the last one.
  if (entries.data && !entries.isPlaceholderData && page > pages)
    setPage(pages);
  const list = useRef<HTMLDivElement>(null);
  const shownPage = useRef<number>();
  const loadedPage = entries.isPlaceholderData ? undefined : entries.data?.page;
  useLayoutEffect(() => {
    if (loadedPage === undefined) return;
    // The rows of another page come in one after another.
    if (shownPage.current !== undefined && shownPage.current !== loadedPage)
      slideIn(list.current?.querySelectorAll(".rows > li") ?? []);
    shownPage.current = loadedPage;
  }, [loadedPage]);
  const go = (next: number) => {
    setPage(next);
    const card = list.current?.closest(".card");
    if (card && card.getBoundingClientRect().top < 0)
      card.scrollIntoView?.({
        block: "start",
        behavior: isCalm() ? "auto" : "smooth",
      });
  };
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
      <Loaded query={summary}>
        {(data) => (
          <div className="ledger-top">
            <Summary data={data} />
            <Share data={data} />
          </div>
        )}
      </Loaded>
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
            const items = data.items;
            return items.length ? (
              <div className="stack" ref={list}>
                <EntryRows
                  entries={items}
                  today={today}
                  onEdit={setEditing}
                  onRemove={setRemoving}
                />
                <Pager page={page} pages={pages} onChange={go} />
              </div>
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
