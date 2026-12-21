import { useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { Button, PageHeader, Tabs } from "../../components/ui";
import { useAddParam } from "../../lib/useAddParam";
import { ReportsTab } from "../reports/ReportsTab";
import { SavingsTab } from "../savings/SavingsTab";
import { EntryForm } from "./EntryForm";
import { LedgerTab } from "./LedgerTab";
const tabs = [
  ["ledger", "Sổ"],
  ["savings", "Tiết kiệm"],
  ["reports", "Báo cáo"],
] as const;
export default function LedgerPage() {
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useAddParam();
  const tab = tabs.find(([key]) => key === params.get("tab"))?.[0] ?? "ledger";
  return (
    <div className="page">
      <PageHeader title="Chi tiêu">
        <Button onClick={() => setAdding("1")}>
          <Plus size={18} /> Ghi khoản mới
        </Button>
      </PageHeader>
      <Tabs
        label="Phần chi tiêu"
        items={tabs}
        value={tab}
        onChange={(next) => setParams({ tab: next }, { replace: true })}
      />
      {tab === "ledger" && <LedgerTab />}
      {tab === "savings" && <SavingsTab />}
      {tab === "reports" && <ReportsTab />}
      {adding && <EntryForm onClose={() => setAdding(null)} />}
    </div>
  );
}
