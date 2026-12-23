import { useRef, useState, type FormEvent } from "react";
import { Pencil, Trash2 } from "lucide-react";
import {
  Button,
  EmptyState,
  ErrorText,
  IconButton,
  Loaded,
  Segmented,
} from "../../components/ui";
import { Modal } from "../../components/ui/Modal";
import { apiClient, parseApiError } from "../../lib/apiClient";
import { useSave } from "../../lib/query";
import { ledgerData, useCategories } from "./api";
import { CategoryIcon } from "./CategoryIcon";
import { entryTypes } from "./EntryForm";
import { IconPicker } from "./IconPicker";
import { Category, EntryType } from "./types";
function RemoveCategory({
  category,
  others,
  onDone,
}: {
  category: Category;
  others: Category[];
  onDone: () => void;
}) {
  const [replacementId, setReplacementId] = useState("");
  const [inUse, setInUse] = useState(false);
  const remove = useSave(
    async () => {
      try {
        await apiClient.delete(`/ledger/categories/${category.id}`, {
          data: replacementId ? { replacementId } : {},
        });
      } catch (error) {
        if (parseApiError(error).code === "REPLACEMENT_REQUIRED")
          setInUse(true);
        throw error;
      }
    },
    { refresh: ledgerData, message: "Đã xóa danh mục.", onDone },
  );
  const asking = inUse && !replacementId;
  return (
    <div className="form">
      <p>Xóa danh mục “{category.name}”?</p>
      {inUse && (
        <label>
          Danh mục này đã có khoản thu chi. Chuyển các khoản đó sang
          <select
            value={replacementId}
            onChange={(e) => {
              setReplacementId(e.target.value);
              remove.reset();
            }}
          >
            <option value="">Chọn danh mục</option>
            {others.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {!asking && <ErrorText error={remove.error} />}
      <div className="form-actions">
        <Button variant="outline" onClick={onDone} disabled={remove.isPending}>
          Giữ lại
        </Button>
        <Button
          variant="danger"
          disabled={remove.isPending || asking}
          onClick={() => remove.mutate()}
        >
          Xóa
        </Button>
      </div>
    </div>
  );
}
const noIcon = "Ellipsis";
export function CategoryManager({ onClose }: { onClose: () => void }) {
  const categories = useCategories();
  const [type, setType] = useState<EntryType>("expense");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState(noIcon);
  const form = useRef<HTMLFormElement>(null);
  const [editing, setEditing] = useState<Category | null>(null);
  const [removing, setRemoving] = useState<Category | null>(null);
  const reset = () => {
    setName("");
    setIcon(noIcon);
    setEditing(null);
  };
  const save = useSave<void, unknown>(
    () =>
      editing
        ? apiClient.patch(`/ledger/categories/${editing.id}`, {
            name: name.trim(),
            icon,
          })
        : apiClient.post("/ledger/categories", {
            name: name.trim(),
            icon,
            type,
          }),
    { refresh: ledgerData, message: "Đã lưu danh mục.", onDone: reset },
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) save.mutate();
  };
  return (
    <Modal title="Danh mục" onClose={onClose} busy={save.isPending}>
      {removing ? (
        <RemoveCategory
          category={removing}
          others={(categories.data ?? []).filter(
            (c) => c.type === removing.type && c.id !== removing.id,
          )}
          onDone={() => setRemoving(null)}
        />
      ) : (
        <>
          <Segmented
            label="Loại danh mục"
            items={entryTypes}
            value={type}
            onChange={(next) => {
              setType(next);
              reset();
            }}
          />
          <form className="form" onSubmit={submit} ref={form}>
            <label>
              {editing ? `Sửa “${editing.name}”` : "Thêm danh mục"}
              <input
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {(editing || name.trim()) && (
              <IconPicker
                key={editing?.id}
                name={name.trim()}
                value={icon}
                onChange={setIcon}
              />
            )}
            <ErrorText error={save.error} />
            <div className="form-actions">
              {editing && (
                <Button variant="outline" onClick={reset}>
                  Hủy
                </Button>
              )}
              <Button type="submit" disabled={!name.trim() || save.isPending}>
                {editing ? "Lưu" : "Thêm"}
              </Button>
            </div>
          </form>
          <Loaded query={categories}>
            {(items) => {
              const shown = items.filter((c) => c.type === type);
              return shown.length ? (
                <ul className="rows">
                  {shown.map((c) => (
                    <li key={c.id}>
                      <span className="row-icon">
                        <CategoryIcon name={c.icon} />
                      </span>
                      <span className="row-main">{c.name}</span>
                      {c.isSystem ? (
                        <span className="muted">Mặc định</span>
                      ) : (
                        <>
                          <IconButton
                            label={`Sửa ${c.name}`}
                            onClick={() => {
                              setEditing(c);
                              setName(c.name);
                              setIcon(c.icon);
                              // The form is above a list that can be long.
                              form.current?.scrollIntoView?.({
                                block: "nearest",
                              });
                            }}
                          >
                            <Pencil size={17} />
                          </IconButton>
                          <IconButton
                            label={`Xóa ${c.name}`}
                            onClick={() => setRemoving(c)}
                          >
                            <Trash2 size={17} />
                          </IconButton>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>Chưa có danh mục.</EmptyState>
              );
            }}
          </Loaded>
        </>
      )}
    </Modal>
  );
}
