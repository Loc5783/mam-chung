import { useState } from "react";
import { Dumbbell } from "lucide-react";
import { Button, PageHeader, Tabs } from "../../components/ui";
import { useAddParam } from "../../lib/useAddParam";
import { BodyTab } from "./BodyTab";
import { ExerciseManager } from "./ExerciseManager";
import { HistoryTab } from "./HistoryTab";
import { PlanTab } from "./PlanTab";
import { ProgressTab } from "./ProgressTab";
import { WorkoutForm } from "./WorkoutForm";
const tabs = [
  ["plan", "Lịch tập"],
  ["history", "Lịch sử"],
  ["progress", "Tiến bộ"],
  ["body", "Số đo"],
] as const;
export default function TrainingPage() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("plan");
  const [adding, setAdding] = useAddParam();
  const [managing, setManaging] = useState(false);
  const close = () => setAdding(null);
  return (
    <div className="page">
      <PageHeader
        title="Tập luyện"
        subtitle="Giữ phong độ đỉnh cao cùng Bé Mầm 🏋️"
      >
        <Button onClick={() => setAdding("workout")}>
          <Dumbbell size={18} /> Ghi tập tạ
        </Button>
        <Button variant="ghost" onClick={() => setManaging(true)}>
          Bài tập
        </Button>
      </PageHeader>
      <Tabs label="Phần tập luyện" items={tabs} value={tab} onChange={setTab} />
      {tab === "plan" && (
        <PlanTab onWorkout={(day) => setAdding(`workout-${day}`)} />
      )}
      {tab === "history" && <HistoryTab />}
      {tab === "progress" && <ProgressTab />}
      {tab === "body" && <BodyTab />}
      {adding?.startsWith("workout") && (
        <WorkoutForm planDay={Number(adding.split("-")[1])} onClose={close} />
      )}
      {managing && <ExerciseManager onClose={() => setManaging(false)} />}
    </div>
  );
}
