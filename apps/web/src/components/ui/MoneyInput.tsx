import type { InputHTMLAttributes } from "react";
import { formatNumber, parseMoney } from "../../lib/format";
/** Groups thousands while typing; reports the plain integer. */
export function MoneyInput({
  value,
  onChange,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <input
      {...props}
      inputMode="numeric"
      autoComplete="off"
      placeholder="0"
      value={value ? formatNumber(value) : ""}
      onChange={(event) => {
        const next = parseMoney(event.target.value);
        if (next <= 999_999_999_999) onChange(next);
      }}
    />
  );
}
