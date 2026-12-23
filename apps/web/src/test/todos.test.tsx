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
import { FlipClock } from "../components/clock/FlipClock";
import TodosPage from "../features/todos/TodosPage";
import { apiClient } from "../lib/apiClient";
import * as fun from "../lib/fun";
import { useEntrance } from "../lib/motion";
import {
  changeTimer,
  readTimer,
  elapsed,
  useTimer,
} from "../features/todos/timer";
import { useUiStore } from "../app/store";
import { renderHook } from "@testing-library/react";
import { fakeGet, todo } from "./fakeApi";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function signIn() {
  useAuthStore.getState().setSession("token", {
    id: "u",
    email: "u@example.test",
    name: "QA",
    timezone: "Asia/Ho_Chi_Minh",
    createdAt: "2026-01-01",
  });
}
function open(more = false) {
  signIn();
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
  fireEvent.click(screen.getByRole("tab", { name: "Hôm nay" }));
  return put;
}
it("Biểu đồ đứng đầu và mở sẵn, sau đó là Hôm nay", () => {
  signIn();
  vi.spyOn(apiClient, "get").mockImplementation(fakeGet);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TodosPage />
    </QueryClientProvider>,
  );
  expect(screen.getAllByRole("tab").map((el) => el.textContent)).toEqual([
    "Biểu đồ",
    "Hôm nay",
    "Tất cả",
    "Hết hạn",
    "Đã xong",
  ]);
  expect(screen.getByRole("tab", { selected: true })).toHaveTextContent(
    "Biểu đồ",
  );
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

it("khôi phục giờ theo tài khoản, đổi việc và chỉ lưu một lần khi dừng nhanh", async () => {
  vi.useFakeTimers();
  try {
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({ data: {} });
    await changeTimer("qa", null, { ...todo, timeSpentSeconds: 10 });
    vi.advanceTimersByTime(2100);
    const first = readTimer("qa")!;
    expect(first.before + elapsed(first)).toBe(12);
    expect(readTimer("other")).toBeNull();
    await changeTimer("qa", first, { ...todo, id: "next" });
    expect(post).toHaveBeenCalledWith("/todos/t1/time", { seconds: 2 });
    const next = readTimer("qa")!;
    vi.advanceTimersByTime(13 * 3600000);
    await Promise.all([changeTimer("qa", next), changeTimer("qa", next)]);
    expect(post).toHaveBeenLastCalledWith("/todos/next/time", {
      seconds: 43200,
    });
    await changeTimer("qa", next);
    expect(readTimer("qa")).toBeNull();
    expect(post).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});
it("lỗi mạng giữ giờ, 404 bỏ việc và dưới một giây không gửi", async () => {
  vi.useFakeTimers();
  try {
    const post = vi
      .spyOn(apiClient, "post")
      .mockRejectedValueOnce(new Error("offline"))
      .mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } });
    await changeTimer("qa", null, todo);
    await changeTimer("qa", readTimer("qa"));
    expect(post).not.toHaveBeenCalled();
    await changeTimer("qa", null, todo);
    vi.advanceTimersByTime(1500);
    const first = readTimer("qa")!;
    expect(await changeTimer("qa", first, { ...todo, id: "next" })).toBe(false);
    expect(readTimer("qa")).toEqual(first);
    vi.advanceTimersByTime(1000);
    await changeTimer("qa", first);
    expect(post).toHaveBeenLastCalledWith("/todos/t1/time", { seconds: 2 });
    expect(readTimer("qa")).toBeNull();
    expect(useUiStore.getState().toast).toBe("Việc này đã bị xóa.");
  } finally {
    vi.useRealTimers();
  }
});
it("đồng bộ khi tab khác dừng, bỏ qua lệnh dừng cũ", async () => {
  open();
  const post = vi.spyOn(apiClient, "post");
  await changeTimer("u", null, todo);
  const { result } = renderHook(() => useTimer());
  const running = result.current!;
  expect(running.todoId).toBe(todo.id);
  act(() => {
    localStorage.removeItem("mam-chung-timer:u");
    window.dispatchEvent(
      new StorageEvent("storage", { key: "mam-chung-timer:u" }),
    );
  });
  expect(result.current).toBeNull();
  await changeTimer("u", running);
  expect(post).not.toHaveBeenCalled();
});

it("lưu giờ trước khi tick xong", async () => {
  open();
  const post = vi.spyOn(apiClient, "post").mockResolvedValue({ data: {} });
  const start = await screen.findByLabelText("Bấm giờ: A");
  const now = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  await userEvent.click(start);
  await screen.findByLabelText("Dừng: A");
  clock.mockReturnValue(now + 6500);
  await userEvent.click(screen.getByLabelText("Xong: A"));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post).toHaveBeenNthCalledWith(1, "/todos/A/time", { seconds: 6 });
  expect(post).toHaveBeenNthCalledWith(2, "/todos/A/complete", {
    revision: todo.revision,
  });
  expect(readTimer("u")).toBeNull();
});
it("sửa số phút dự kiến", async () => {
  open();
  const patch = vi.spyOn(apiClient, "patch").mockResolvedValue({ data: {} });
  await userEvent.click(await screen.findByText("A"));
  await userEvent.type(
    screen.getByLabelText("Thời gian dự kiến (phút)"),
    "120",
  );
  await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
  expect(patch).toHaveBeenCalledWith(
    "/todos/A",
    expect.objectContaining({ estimateMinutes: 120 }),
  );
});

it("chạy lại ngay dùng tổng giây máy chủ vừa trả về", async () => {
  vi.useFakeTimers();
  try {
    vi.spyOn(apiClient, "post").mockResolvedValue({
      data: { timeSpentSeconds: 120 },
    });
    await changeTimer("restart", null, todo);
    vi.advanceTimersByTime(4000);
    await changeTimer("restart", readTimer("restart"));
    await changeTimer("restart", null, todo);
    expect(readTimer("restart")?.before).toBe(120);
    await changeTimer("restart", readTimer("restart"));
    await changeTimer("restart", null, { ...todo, timeSpentSeconds: 150 });
    expect(readTimer("restart")?.before).toBe(150);
  } finally {
    localStorage.removeItem("mam-chung-timer:restart");
    vi.useRealTimers();
  }
});
it.each(["dừng", "tick lỗi"])(
  "khóa các nút khi lưu giờ và mở lại sau khi %s",
  async (mode) => {
    open();
    render(<FlipClock />);
    let finish!: () => void;
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: {} })
      .mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            finish = () =>
              mode === "dừng"
                ? resolve({ data: { timeSpentSeconds: 5 } })
                : reject(new Error("offline"));
          }),
      );
    try {
      const start = await screen.findByLabelText("Bấm giờ: A");
      const now = Date.now();
      const clock = vi.spyOn(Date, "now").mockReturnValue(now);
      await userEvent.click(start);
      clock.mockReturnValue(now + 5000);
      const tick = screen.getByLabelText("Xong: A");
      const stop = screen.getAllByLabelText("Dừng: A");
      expect(stop).toHaveLength(2);
      const controls = [
        tick,
        screen.getByLabelText("Bấm giờ: B"),
        screen.getByLabelText("Quan trọng: A"),
        ...stop,
      ];
      const grip = screen.getByLabelText("Đổi thứ tự: A");
      await userEvent.click(mode === "dừng" ? stop[0] : tick);
      expect(post).toHaveBeenCalledWith("/todos/A/time", { seconds: 5 });
      if (mode === "tick lỗi") expect(tick).toBeChecked();
      for (const button of controls) expect(button).toBeDisabled();
      expect(grip).toHaveAttribute("aria-disabled", "true");
      await act(async () => finish());
      expect(tick).not.toBeChecked();
      expect(grip).toHaveAttribute("aria-disabled", "false");
      for (const button of controls.filter((el) => el.isConnected))
        expect(button).toBeEnabled();
      if (mode === "dừng") {
        await userEvent.click(tick);
        await waitFor(() =>
          expect(post).toHaveBeenCalledWith("/todos/A/complete", {
            revision: todo.revision,
          }),
        );
      } else {
        expect(post).toHaveBeenCalledTimes(1);
        expect(readTimer("u")?.todoId).toBe("A");
      }
    } finally {
      await act(async () => finish?.());
      localStorage.removeItem("mam-chung-timer:u");
    }
  },
);

it("tab Hết hạn chia ngăn theo thứ, gạch việc quá hạn và chỉ mừng khi hết cả danh sách", async () => {
  open();
  const get = vi.mocked(apiClient.get);
  const missed = { ...todo, recurrence: "none" as const };
  get.mockResolvedValue({
    data: {
      items: [
        { ...missed, id: "A", title: "A", deadline: "2026-12-20" },
        { ...missed, id: "B", title: "B", deadline: "2026-12-22" },
        { ...missed, id: "C", title: "C", deadline: "2026-12-22" },
      ],
      total: 3,
      page: 1,
      limit: 20,
    },
  });
  await userEvent.click(screen.getByRole("tab", { name: "Hết hạn" }));
  await screen.findByText("Chủ nhật · 20/12");
  const boxes = Array.from(document.querySelectorAll("details.week"));
  expect(
    boxes.map((box) => [
      box.querySelector(".week-title")!.textContent,
      Array.from(box.querySelectorAll("li input"), (el) =>
        el.getAttribute("aria-label"),
      ),
    ]),
  ).toEqual([
    ["Chủ nhật · 20/12", ["Xong: A"]],
    ["Thứ 3 · 22/12", ["Xong: B", "Xong: C"]],
  ]);
  expect(boxes.every((box) => box.hasAttribute("open"))).toBe(true);
  expect(screen.getByText("A")).toHaveClass("missed-text");

  // A is alone in its box, yet B and C are still waiting.
  const cheer = vi.spyOn(fun, "celebrate").mockImplementation(() => {});
  vi.spyOn(apiClient, "post").mockResolvedValue({ data: {} });
  await userEvent.click(screen.getByLabelText("Xong: A"));
  await waitFor(() => expect(apiClient.post).toHaveBeenCalled());
  expect(cheer).not.toHaveBeenCalled();
});
it("việc đã xong không còn bị gạch", async () => {
  open();
  vi.mocked(apiClient.get).mockResolvedValue({
    data: {
      items: [{ ...todo, title: "A", done: true, overdue: false }],
      total: 1,
      page: 1,
      limit: 20,
    },
  });
  await userEvent.click(screen.getByRole("tab", { name: "Đã xong" }));
  const title = await screen.findByText("A");
  expect(title).toHaveClass("done-text");
  expect(title).not.toHaveClass("missed-text");
});
