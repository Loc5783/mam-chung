import {
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import { useUiStore } from "../../app/store";
import { errorMessage } from "../../lib/apiClient";
import { Modal } from "./Modal";
import { moveTabFocus } from "./tabs";

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline" | "ghost" | "danger";
}) {
  return (
    <button
      {...props}
      type={type}
      className={`button button-${variant} ${className}`.trim()}
    />
  );
}
export function IconButton({
  label,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      className="icon-button"
      {...props}
      aria-label={label}
      title={label}
    />
  );
}
export function Card({
  className = "",
  ...props
}: HTMLAttributes<HTMLElement>) {
  return <section {...props} className={`card ${className}`.trim()} />;
}
export function PageHeader({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}
export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
export function Skeleton() {
  return <div className="skeleton" role="status" aria-label="Đang tải" />;
}
export function ErrorText({ error }: { error: unknown }) {
  return error ? (
    <p className="error-box" role="alert">
      {errorMessage(error)}
    </p>
  ) : null;
}
type QueryLike<T> = {
  data: T | undefined;
  isPending: boolean;
  error: unknown;
  refetch: () => unknown;
};
/** Loading, failure with retry, or the loaded data. */
export function Loaded<T>({
  query,
  children,
}: {
  query: QueryLike<T>;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isPending) return <Skeleton />;
  return (
    <div className="stack">
      <ErrorText error={query.error} />
      <div>
        <Button variant="outline" onClick={() => void query.refetch()}>
          Thử lại
        </Button>
      </div>
    </div>
  );
}
export function MoreButton({
  query,
}: {
  query: {
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => unknown;
  };
}) {
  return query.hasNextPage ? (
    <Button
      variant="outline"
      className="more"
      disabled={query.isFetchingNextPage}
      onClick={() => void query.fetchNextPage()}
    >
      {query.isFetchingNextPage ? "Đang tải…" : "Xem thêm"}
    </Button>
  ) : null;
}
export function Tabs<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      className="tabs"
      role="tablist"
      aria-label={label}
      onKeyDown={moveTabFocus}
    >
      {items.map(([key, text]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={value === key}
          tabIndex={value === key ? 0 : -1}
          onClick={() => onChange(key)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
/** Two or three exclusive choices shown side by side. */
export function Segmented<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend className="sr-only">{label}</legend>
      {items.map(([key, text]) => (
        <label key={key}>
          <input
            type="radio"
            name={name}
            checked={value === key}
            onChange={() => onChange(key)}
          />
          <span>{text}</span>
        </label>
      ))}
    </fieldset>
  );
}
export function FormActions({
  busy,
  submit = "Lưu",
  onCancel,
}: {
  busy: boolean;
  submit?: string;
  onCancel: () => void;
}) {
  return (
    <div className="form-actions">
      <Button variant="outline" onClick={onCancel} disabled={busy}>
        Hủy
      </Button>
      <Button type="submit" disabled={busy}>
        {busy ? "Đang lưu…" : submit}
      </Button>
    </div>
  );
}
export function ConfirmDialog({
  title,
  children,
  action,
  onClose,
}: {
  title: string;
  children: ReactNode;
  action: { mutate: () => void; isPending: boolean; error: unknown };
  onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose} busy={action.isPending}>
      <p>{children}</p>
      <ErrorText error={action.error} />
      <div className="form-actions">
        <Button variant="outline" onClick={onClose} disabled={action.isPending}>
          Giữ lại
        </Button>
        <Button
          variant="danger"
          onClick={() => action.mutate()}
          disabled={action.isPending}
        >
          {action.isPending ? "Đang xóa…" : "Xóa"}
        </Button>
      </div>
    </Modal>
  );
}
export function Toast() {
  const { toast, dismiss } = useUiStore();
  useEffect(() => {
    if (toast) {
      const id = setTimeout(dismiss, 4000);
      return () => clearTimeout(id);
    }
  }, [toast, dismiss]);
  return toast ? (
    <div className="toast" role="status">
      {toast}
      <button type="button" aria-label="Đóng thông báo" onClick={dismiss}>
        <X size={18} />
      </button>
    </div>
  ) : null;
}
