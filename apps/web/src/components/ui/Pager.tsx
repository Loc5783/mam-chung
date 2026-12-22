import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "./index";
/**
 * The page numbers to show: the first, the last, the open one and its two
 * neighbours. Every hole between them becomes one "gap".
 */
export function pageList(current: number, pages: number): (number | "gap")[] {
  const shown = [...new Set([1, current - 1, current, current + 1, pages])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);
  const list: (number | "gap")[] = [];
  for (const n of shown) {
    const previous = list.at(-1);
    if (typeof previous === "number" && n - previous > 1) list.push("gap");
    list.push(n);
  }
  return list;
}
/** Back, the page numbers and forward. Shown only when there is a second page. */
export function Pager({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Chia trang">
      <IconButton
        label="Trang trước"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft size={18} />
      </IconButton>
      {pageList(page, pages).map((n, i) =>
        n === "gap" ? (
          <span key={`gap-${i}`} className="pager-gap" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={n}
            type="button"
            className="pager-page"
            aria-label={`Trang ${n}`}
            aria-current={n === page ? "page" : undefined}
            onClick={() => n !== page && onChange(n)}
          >
            {n}
          </button>
        ),
      )}
      <IconButton
        label="Trang sau"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight size={18} />
      </IconButton>
    </nav>
  );
}
