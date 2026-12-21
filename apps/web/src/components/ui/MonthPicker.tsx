import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatMonth, shiftMonth } from "../../lib/day";
import { IconButton } from ".";
export function MonthPicker({
  value,
  max,
  onChange,
}: {
  value: string;
  max: string;
  onChange: (month: string) => void;
}) {
  return (
    <div className="month-picker">
      <IconButton
        label="Tháng trước"
        onClick={() => onChange(shiftMonth(value, -1))}
      >
        <ChevronLeft size={20} />
      </IconButton>
      <span aria-live="polite">Tháng {formatMonth(value)}</span>
      <IconButton
        label="Tháng sau"
        disabled={value >= max}
        onClick={() => onChange(shiftMonth(value, 1))}
      >
        <ChevronRight size={20} />
      </IconButton>
    </div>
  );
}
