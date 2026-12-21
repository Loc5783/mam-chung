import { useState, type FormEvent } from "react";
import { ErrorText, FormActions } from "../../components/ui";
import { Modal } from "../../components/ui/Modal";
import { apiClient } from "../../lib/apiClient";
import { useToday } from "../../lib/day";
import { formatPace, parseDecimal } from "../../lib/format";
import { useSave } from "../../lib/query";
import { trainingData } from "./api";
import { Run } from "./types";
export function RunForm({ run, onClose }: { run?: Run; onClose: () => void }) {
  const today = useToday();
  const [distance, setDistance] = useState(
    run ? String(run.distanceKm).replace(".", ",") : "",
  );
  const total = run?.durationSeconds ?? 0;
  const part = (value: number) => (run ? String(value) : "");
  const [hours, setHours] = useState(part(Math.floor(total / 3600)));
  const [minutes, setMinutes] = useState(part(Math.floor((total % 3600) / 60)));
  const [seconds, setSeconds] = useState(part(total % 60));
  const [date, setDate] = useState(run?.date ?? today);
  const [notes, setNotes] = useState(run?.notes ?? "");
  const [problem, setProblem] = useState("");
  const save = useSave<object, unknown>(
    (input) =>
      run
        ? apiClient.put(`/training/runs/${run.id}`, {
            ...input,
            revision: run.revision,
          })
        : apiClient.post("/training/runs", input),
    { refresh: trainingData, message: "Đã lưu buổi chạy.", onDone: onClose },
  );
  const distanceKm = parseDecimal(distance);
  const durationSeconds =
    Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
  const distanceOk =
    distanceKm >= 0.01 &&
    distanceKm <= 500 &&
    /^\d+([.,]\d{1,2})?$/.test(distance.trim());
  const timeOk =
    Number.isInteger(durationSeconds) &&
    durationSeconds >= 1 &&
    durationSeconds <= 172800;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!distanceOk)
      return setProblem("Quãng đường từ 0,01 đến 500 km, tối đa 2 số lẻ.");
    if (!timeOk) return setProblem("Nhập thời gian chạy.");
    if (!date || date > today)
      return setProblem("Ngày chạy phải là hôm nay hoặc trước đó.");
    setProblem("");
    save.mutate({ date, distanceKm, durationSeconds, notes: notes.trim() });
  };
  return (
    <Modal
      title={run ? "Sửa buổi chạy" : "Ghi buổi chạy"}
      onClose={onClose}
      busy={save.isPending}
    >
      <form className="form" onSubmit={submit} noValidate>
        <label>
          Quãng đường (km)
          <input
            inputMode="decimal"
            placeholder="5,2"
            value={distance}
            onChange={(e) => setDistance(e.target.value)}
          />
        </label>
        <div className="time-row">
          {(
            [
              ["Giờ", hours, setHours],
              ["Phút", minutes, setMinutes],
              ["Giây", seconds, setSeconds],
            ] as const
          ).map(([label, value, set]) => (
            <label key={label}>
              {label}
              <input
                inputMode="numeric"
                placeholder="0"
                value={value}
                onChange={(e) => set(e.target.value.replace(/\D/g, ""))}
              />
            </label>
          ))}
        </div>
        {distanceOk && timeOk && (
          <p role="status">
            Tốc độ:{" "}
            <b>{formatPace(Math.round(durationSeconds / distanceKm))}</b>
          </p>
        )}
        <label>
          Ngày
          <input
            type="date"
            max={today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          Ghi chú
          <input
            maxLength={2000}
            placeholder="Không bắt buộc"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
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
