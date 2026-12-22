import { useState } from "react";
import { Check, Dumbbell, ExternalLink, Footprints } from "lucide-react";
import { Button, Card, Segmented } from "../../components/ui";
import { formatDay, useToday } from "../../lib/day";
import { useTraining } from "./api";
import { ExerciseImage } from "./ExerciseImage";
import {
  PlanExercise,
  planDays,
  planRules,
  planWeeks,
  setsIn,
  trainingDays,
} from "./plan";
import { loggedDays, usePlanWeek, weekdayOf } from "./planWeek";
import { PlanLogEntry } from "./types";
const weekItems = planWeeks.map(
  (_, i) => [String(i + 1), `Tuần ${i + 1}`] as const,
);
function ExerciseRow({
  exercise: e,
  week,
}: {
  exercise: PlanExercise;
  week: number;
}) {
  return (
    <li>
      <details className="plan-row">
        <summary>
          <span className="plan-picture">
            <ExerciseImage name={e.image} alt="" />
            <span className="plan-sets">
              <b>{e.sets[week - 1]}</b> hiệp
            </span>
          </span>
          <span className="row-main">
            <span>{e.name}</span>
            <span className="muted">{e.vi}</span>
          </span>
          <span className="plan-reps">
            <b>{e.reps} lần</b>
            <span className="muted">Nghỉ {e.rest} giây</span>
          </span>
        </summary>
        <div className="plan-more">
          <ExerciseImage name={e.image} alt={`Minh họa ${e.name}`} />
          {e.heavy && <p>Bài nặng: luôn dừng khi còn dư ít nhất 2 lần.</p>}
          {e.drop && week === 4 && <p>Hiệp cuối làm thêm drop set.</p>}
          <p>{e.how}</p>
          <p className="muted">Vào cơ: {e.target}</p>
          <p className="muted">Bài thay thế: {e.swap}</p>
          <a
            className="text-link"
            href={e.video}
            target="_blank"
            rel="noreferrer"
          >
            Xem hướng dẫn <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      </details>
    </li>
  );
}
export function PlanTab({
  onWorkout,
  onRun,
}: {
  onWorkout: (day: number) => void;
  onRun: () => void;
}) {
  const today = useToday();
  const { week: current, start, started, setWeek } = usePlanWeek(today);
  const log = useTraining<{ items: PlanLogEntry[] }>("plan-log").data;
  const [chosenWeek, setChosenWeek] = useState<number | null>(null);
  const [chosenDay, setChosenDay] = useState(weekdayOf(today));
  const week = chosenWeek ?? current;
  const day = planDays[chosenDay - 1];
  const info = planWeeks[week - 1];
  const logged = loggedDays(log?.items ?? [], week, start);
  const dayItems = planDays.map(
    (d) =>
      [
        String(d.day),
        `${d.day === 7 ? "CN" : `T${d.day + 1}`}${logged.has(d.day) ? " ✓" : ""}`,
      ] as const,
  );
  const loggedOn = logged.get(day.day);
  return (
    <>
      <Segmented
        label="Tuần tập"
        items={weekItems}
        value={String(week)}
        onChange={(w) => setChosenWeek(Number(w))}
      />
      <Card>
        <div className="card-header">
          <h2>
            Tuần {week}: {info.name}
          </h2>
          {started && week === current ? (
            <span className="muted">Tuần bạn đang tập</span>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                setWeek(week);
                setChosenWeek(null);
              }}
            >
              Tôi đang tập tuần này
            </Button>
          )}
        </div>
        <dl className="stats">
          <div className="stat">
            <dt>Cả tuần</dt>
            <dd>{planDays.reduce((n, d) => n + setsIn(d, week), 0)} hiệp</dd>
          </div>
          <div>
            <dt className="muted">Đã ghi</dt>
            <dd>{`${trainingDays.filter((d) => logged.has(d.day)).length}/${trainingDays.length} buổi`}</dd>
          </div>
          <div>
            <dt className="muted">Mức gắng sức</dt>
            <dd>{info.rir}</dd>
          </div>
          <div>
            <dt className="muted">Việc cần làm</dt>
            <dd>{info.todo}</dd>
          </div>
        </dl>
      </Card>
      <Segmented
        label="Ngày tập"
        items={dayItems}
        value={String(chosenDay)}
        onChange={(d) => setChosenDay(Number(d))}
      />
      <Card key={day.day}>
        <div className="card-header">
          <div>
            <h2>
              {day.label}: {day.title}
            </h2>
            {day.exercises.length > 0 && (
              <p className="muted">
                {day.exercises.length} bài, {setsIn(day, week)} hiệp
              </p>
            )}
            {loggedOn && (
              <p className="logged">
                <Check size={16} aria-hidden="true" /> Đã ghi{" "}
                {formatDay(loggedOn)}
              </p>
            )}
          </div>
          <div className="actions">
            {day.exercises.length > 0 && (
              <Button onClick={() => onWorkout(day.day)}>
                <Dumbbell size={18} /> Ghi buổi này
              </Button>
            )}
            {day.morning && (
              <Button variant="outline" onClick={onRun}>
                <Footprints size={18} /> Ghi chạy sáng
              </Button>
            )}
          </div>
        </div>
        {day.morning && <p>{day.morning}</p>}
        <p className="muted">{day.note}</p>
        {day.exercises.length > 0 && (
          <ul className="rows">
            {day.exercises.map((e) => (
              <ExerciseRow key={e.name} exercise={e} week={week} />
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <details>
          <summary>Quy tắc tăng tạ, ăn ngủ và khi nào phải dừng</summary>
          <dl className="plan-rules">
            {planRules.map(([title, text]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </details>
      </Card>
    </>
  );
}
