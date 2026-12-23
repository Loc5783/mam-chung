import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { Button, ErrorText } from "../../components/ui";
import { apiClient } from "../../lib/apiClient";
import { CategoryIcon } from "./CategoryIcon";
import { findIcons } from "./icons";
/** Picks a category's icon from the library, or from what Bé Mầm suggests for its name. */
export function IconPicker({
  name,
  value,
  onChange,
}: {
  /** The category's name, which the suggestions are for. */
  name: string;
  value: string;
  onChange: (icon: string) => void;
}) {
  const [search, setSearch] = useState("");
  const suggest = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post<{ icons: string[] }>(
          "/mascot/icons",
          { name },
          { timeout: 60_000 },
        )
      ).data.icons,
  });
  const choice = (icon: string, label: string) => (
    <label key={icon} className="icon-choice" title={label}>
      <input
        type="radio"
        name="icon"
        aria-label={label}
        checked={value === icon}
        onChange={() => onChange(icon)}
      />
      <span>
        <CategoryIcon name={icon} size={20} />
      </span>
    </label>
  );
  const groups = findIcons(search);
  return (
    <fieldset className="icon-picker">
      <legend className="field-title">Biểu tượng</legend>
      <div className="icon-tools">
        <span className="row-icon">
          <CategoryIcon name={value} size={22} />
        </span>
        <input
          type="search"
          aria-label="Tìm biểu tượng"
          placeholder="Tìm, ví dụ: xăng"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          // Enter here would save the category before an icon is chosen.
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        />
        <Button
          variant="outline"
          disabled={!name || suggest.isPending}
          onClick={() => suggest.mutate()}
        >
          <Sparkles size={17} />
          {suggest.isPending ? "Đang nghĩ…" : "Nhờ Bé Mầm gợi ý"}
        </Button>
      </div>
      <ErrorText error={suggest.error} />
      {suggest.data &&
        (suggest.data.length ? (
          <div className="icon-grid" role="group" aria-label="Bé Mầm gợi ý">
            {suggest.data.map((icon) => choice(icon, `Biểu tượng ${icon}`))}
          </div>
        ) : (
          <p className="muted">
            Bé Mầm chưa nghĩ ra biểu tượng nào hợp. Bạn thử đổi tên danh mục
            nhé.
          </p>
        ))}
      <div className="icon-library">
        {groups.map(([title, icons]) => (
          <div key={title} role="group" aria-label={title}>
            <small className="muted">{title}</small>
            <div className="icon-grid">
              {icons.map(([icon, , label]) => choice(icon, label))}
            </div>
          </div>
        ))}
        {!groups.length && (
          <p className="muted">
            Không có biểu tượng nào như vậy. Bạn thử nhờ Bé Mầm gợi ý nhé.
          </p>
        )}
      </div>
    </fieldset>
  );
}
