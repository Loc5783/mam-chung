import { useQuery } from "@tanstack/react-query";
import { Dumbbell, Footprints, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, EmptyState, Loaded, PageHeader } from "../../components/ui";
import { formatDay, relativeDay, useToday } from "../../lib/day";
import { formatMoney } from "../../lib/format";
import { getData, useKey } from "../../lib/query";
import { useLedgerSummary } from "../ledger/api";
import { TodoAdd } from "../todos/TodoAdd";
import { TodoList } from "../todos/TodoList";
import { TodoSummary } from "../todos/types";
import { activityTitle, useTrainingSummary } from "../training/api";
export default function HomePage() {
  const today = useToday();
  const key = useKey("todos");
  const ledger = useLedgerSummary(today.slice(0, 7));
  const training = useTrainingSummary();
  const todos = useQuery({
    queryKey: key("summary"),
    queryFn: () => getData<TodoSummary>("/todos/summary"),
  });
  return (
    <div className="page">
      <PageHeader title="Tổng quan">
        <span className="muted">{formatDay(today)}</span>
      </PageHeader>
      <div className="columns">
        <Card>
          <div className="card-header">
            <h2>Chi tiêu tháng này</h2>
            <Link className="text-link" to="/finance">
              Mở sổ
            </Link>
          </div>
          <Loaded query={ledger}>
            {(data) => (
              <dl className="stats">
                <div className="stat">
                  <dt>Đã chi</dt>
                  <dd>{formatMoney(data.expense)}</dd>
                </div>
                <div className="stat">
                  <dt>Đã thu</dt>
                  <dd>{formatMoney(data.income)}</dd>
                </div>
              </dl>
            )}
          </Loaded>
          <div>
            <Link className="button button-primary" to="/finance?add=1">
              <Plus size={18} /> Ghi khoản mới
            </Link>
          </div>
        </Card>
        <Card>
          <div className="card-header">
            <h2>Tập luyện tuần này</h2>
            <Link className="text-link" to="/fitness">
              Xem lịch sử
            </Link>
          </div>
          <Loaded query={training}>
            {(data) => (
              <dl className="stats">
                <div className="stat">
                  <dt>Đã tập</dt>
                  <dd>{data.sessionsThisWeek} buổi</dd>
                </div>
                {data.last && (
                  <div>
                    <dt className="muted">
                      Gần nhất: {relativeDay(data.last.date, today)}
                    </dt>
                    <dd>{activityTitle(data.last)}</dd>
                  </div>
                )}
              </dl>
            )}
          </Loaded>
          <div className="actions">
            <Link className="button button-primary" to="/fitness?add=workout">
              <Dumbbell size={18} /> Ghi tập tạ
            </Link>
            <Link className="button button-outline" to="/fitness?add=run">
              <Footprints size={18} /> Ghi chạy bộ
            </Link>
          </div>
        </Card>
      </div>
      <Card>
        <div className="card-header">
          <h2>Việc cần làm</h2>
          <Link className="text-link" to="/tasks">
            Xem tất cả
          </Link>
        </div>
        <TodoAdd defaultDeadline={today} />
        <Loaded query={todos}>
          {(data) => (
            <>
              {(data.today > 0 || data.overdue > 0) && (
                <p className="muted">
                  {data.today} việc hôm nay
                  {data.overdue > 0 && `, ${data.overdue} việc quá hạn`}
                </p>
              )}
              {data.items.length ? (
                <TodoList items={data.items} />
              ) : (
                <EmptyState>Hôm nay không còn việc nào.</EmptyState>
              )}
            </>
          )}
        </Loaded>
      </Card>
    </div>
  );
}
