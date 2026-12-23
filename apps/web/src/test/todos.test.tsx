import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  act,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { useAuthStore } from "../features/auth/store";
import TodosPage from "../features/todos/TodosPage";
import { apiClient } from "../lib/apiClient";
import { useEntrance } from "../lib/motion";
import { todo } from "./fakeApi";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function open(more = false) {
  useAuthStore.getState().setSession("token", {
    id: "u",
    email: "u@example.test",
    name: "QA",
    timezone: "Asia/Ho_Chi_Minh",
    createdAt: "2026-01-01",
  });
  const items = ["A", "B", "C"].map((id) => ({
    ...todo,
    id,
    title: id,
    overdue: false,
  }));
  vi.spyOn(apiClient, "get").mockResolvedValue({
    data: { items, total: more ? 5 : 3, page: 1, limit: 3 },
  });
  const put = vi.spyOn(apiClient, "put");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TodosPage />
    </QueryClientProvider>,
  );
  return put;
}
it("mở Hôm nay sau Biểu đồ", async () => {
  open();
  expect(screen.getAllByRole("tab").map((el) => el.textContent)).toEqual([
    "Biểu đồ",
    "Hôm nay",
    "Tất cả",
    "Hết hạn",
    "Đã xong",
  ]);
  expect(screen.getByRole("tab", { selected: true })).toHaveTextContent(
    "Hôm nay",
  );
  await screen.findByLabelText("Xong: A");
});
it.each([
  ["ArrowDown", "ACB"],
  ["ArrowUp", "BAC"],
])("đổi chỗ bằng %s, giữ focus và hoàn tác khi lỗi", async (key, order) => {
  const put = open();
  let fail!: () => void;
  put.mockImplementation(
    () =>
      new Promise((_, reject) => {
        fail = () => reject(new Error("failed"));
      }),
  );
  const handle = await screen.findByLabelText("Đổi thứ tự: B");
  handle.focus();
  await userEvent.keyboard("{" + key + "}");
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith("/todos/order", { ids: [...order] }),
  );
  const list = () =>
    screen
      .getAllByLabelText(/^Đổi thứ tự:/)
      .map((el) => el.getAttribute("aria-label")?.slice(-1))
      .join("");
  expect(list()).toBe(order);
  expect(handle).toHaveFocus();
  fail();
  await waitFor(() => expect(list()).toBe("ABC"));
  expect(screen.getByRole("alert")).toBeInTheDocument();
});
function Rows() {
  const ref = useEntrance<HTMLElement>();
  return (
    <main ref={ref}>
      <ul className="rows">
        <li>A</li>
        <li>B</li>
      </ul>
    </main>
  );
}
it("không chạy hiệu ứng xuất hiện khi di chuyển dòng", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const animate = vi.fn();
  Element.prototype.animate = animate;
  try {
    render(<Rows />);
    expect(animate).toHaveBeenCalled();
    animate.mockClear();
    const list = screen.getByRole("list");
    await act(async () => {
      list.append(list.firstElementChild!);
    });
    expect(animate).not.toHaveBeenCalled();
  } finally {
    delete (Element.prototype as { animate?: unknown }).animate;
  }
});

it("giữ trang sau ở cuối khi xem thêm trong lúc lưu", async () => {
  const put = open(true).mockImplementation(() => new Promise(() => {}));
  const handle = await screen.findByLabelText("Đổi thứ tự: B");
  handle.focus();
  await userEvent.keyboard("{ArrowUp}");
  await waitFor(() => expect(put).toHaveBeenCalled());
  vi.mocked(apiClient.get).mockResolvedValueOnce({
    data: {
      items: ["D", "E"].map((id) => ({ ...todo, id, title: id })),
      page: 2,
      total: 5,
      limit: 3,
    },
  });
  await userEvent.click(screen.getByRole("button", { name: "Xem thêm" }));
  await screen.findByLabelText("Đổi thứ tự: E");
  expect(
    screen
      .getAllByLabelText(/^Đổi thứ tự:/)
      .map((el) => el.getAttribute("aria-label")?.slice(-1)),
  ).toEqual([..."BACDE"]);
});

it.each([0, 60, 120])(
  "thả đúng giữa dòng cuối sau khi cuộn %i px",
  async (scroll) => {
    const put = open().mockResolvedValue({ data: null });
    const handles = await screen.findAllByLabelText(/^Đổi thứ tự:/);
    handles.forEach((handle, i) => {
      vi.spyOn(handle.closest("li")!, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 60 * i, 300, 60),
      );
    });
    const handle = handles[0];
    handle.setPointerCapture = vi.fn();
    vi.stubGlobal(
      "PointerEvent",
      class extends MouseEvent {
        isPrimary = true;
        pointerId = 1;
      },
    );
    vi.stubGlobal("scrollY", 100);
    fireEvent.pointerDown(handle, { clientY: 30 });
    const clientY = 150 - scroll;
    if (scroll !== 120) fireEvent.pointerMove(handle, { clientY });
    vi.stubGlobal("scrollY", 100 + scroll);
    fireEvent.scroll(window);
    expect(handle.closest("li")).toHaveStyle({
      transform: "translateY(120px)",
    });
    expect(put).not.toHaveBeenCalled();
    fireEvent.pointerUp(handle, { clientY });
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/todos/order", {
        ids: ["B", "C", "A"],
      }),
    );
  },
);
