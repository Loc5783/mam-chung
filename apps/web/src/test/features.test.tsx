import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../app/App";
import { useAuthStore } from "../features/auth/store";
import { apiClient } from "../lib/apiClient";
import { weekLabel } from "../features/training/api";
import { mondayOf } from "../features/training/planWeek";
import { shiftDay, todayIn } from "../lib/day";
import { donutColor } from "../components/charts/Donut";
import { onCheer } from "../lib/fun";
import { entry, fakeGet, run, summary, todo, workout } from "./fakeApi";
const today = todayIn("Asia/Ho_Chi_Minh");
function open(path: string) {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter
        initialEntries={[path]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const fail = (status: number, code: string, message: string) => ({
  isAxiosError: true,
  response: { status, data: { error: { code, message } } },
});
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const find = (name: string | RegExp) => screen.findByRole("button", { name });
const { click, type, clear, selectOptions } = userEvent;
beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(apiClient, "get").mockImplementation(fakeGet);
  for (const method of ["post", "patch", "put", "delete"] as const)
    vi.spyOn(apiClient, method).mockResolvedValue({ data: {} });
  useAuthStore.getState().setSession("token", {
    id: "u1",
    email: "minh@example.test",
    name: "Minh",
    timezone: "Asia/Ho_Chi_Minh",
    createdAt: "2026-10-02T00:00:00Z",
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete (Element.prototype as { animate?: unknown }).animate;
});
describe("Chi tiêu", () => {
  it("ghi khoản chi với ngày mặc định là hôm nay", async () => {
    open("/finance?add=1");
    await type(await screen.findByLabelText("Số tiền (đ)"), "45000");
    expect(screen.getByLabelText("Số tiền (đ)")).toHaveValue("45.000");
    await click(await screen.findByRole("radio", { name: "Cà phê" }));
    await click(button("Lưu"));
    expect(apiClient.post).toHaveBeenCalledWith("/ledger/entries", {
      type: "expense",
      amount: 45000,
      categoryId: "coffee",
      date: today,
      note: "",
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });
  it("không gửi khi thiếu số tiền; đổi Thu/Chi bỏ danh mục khác loại", async () => {
    open("/finance?add=1");
    await click(await find("Lưu"));
    expect(screen.getByRole("alert")).toHaveTextContent("Nhập số tiền.");
    await type(screen.getByLabelText("Số tiền (đ)"), "1000");
    await click(await screen.findByRole("radio", { name: "Ăn uống" }));
    await click(screen.getByRole("radio", { name: "Thu" }));
    await click(button("Lưu"));
    expect(screen.getByRole("alert")).toHaveTextContent("Chọn danh mục.");
    expect(apiClient.post).not.toHaveBeenCalled();
  });
  it("giữ nguyên biểu mẫu khi lưu lỗi", async () => {
    vi.mocked(apiClient.patch).mockRejectedValue(
      fail(500, "X", "Máy chủ lỗi."),
    );
    open("/finance");
    await click(await find(/^Sửa Ăn uống/));
    const note = screen.getByLabelText("Ghi chú");
    await clear(note);
    await type(note, "Phở");
    await click(button("Lưu"));
    expect(await screen.findByText("Máy chủ lỗi.")).toBeInTheDocument();
    expect(note).toHaveValue("Phở");
  });
  it("lọc và tìm trong tháng đang xem", async () => {
    open("/finance");
    await screen.findByText("Bún bò");
    await selectOptions(screen.getByLabelText("Lọc danh mục"), "food");
    await type(screen.getByLabelText("Tìm ghi chú"), "bún");
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith("/ledger/entries", {
        params: {
          month: today.slice(0, 7),
          categoryId: "food",
          search: "bún",
          page: 1,
          limit: 15,
        },
      }),
    );
  });
  /** The book holds `total()` entries, one shown per page. */
  function entries(total: () => number) {
    vi.mocked(apiClient.get).mockImplementation(async (url, config) => {
      if (url !== "/ledger/entries") return fakeGet(url);
      const { page } = config?.params as { page: number };
      return {
        data: {
          items: [{ ...entry, id: `e${page}` }],
          total: total(),
          page,
          limit: 15,
        },
      };
    });
  }
  const month = today.slice(0, 7);
  it("sổ chia trang 15 khoản, đổi lọc thì về trang 1", async () => {
    entries(() => 40);
    open("/finance");
    const pager = await screen.findByRole("navigation", { name: "Chia trang" });
    expect(
      within(pager).getByRole("button", { name: "Trang 1" }),
    ).toHaveAttribute("aria-current", "page");
    expect(within(pager).queryByRole("button", { name: "Trang 4" })).toBeNull();
    await click(within(pager).getByRole("button", { name: "Trang 2" }));
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith("/ledger/entries", {
        params: { month, page: 2, limit: 15 },
      }),
    );
    expect(await find("Trang 2")).toHaveAttribute("aria-current", "page");
    await selectOptions(screen.getByLabelText("Lọc danh mục"), "food");
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith("/ledger/entries", {
        params: { month, categoryId: "food", page: 1, limit: 15 },
      }),
    );
  });
  it("trang đang xem vượt quá số trang thì lùi về trang cuối", async () => {
    let total = 40;
    entries(() => total);
    open("/finance");
    await click(await find("Trang 3"));
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith("/ledger/entries", {
        params: { month, page: 3, limit: 15 },
      }),
    );
    total = 30;
    await click(await find(/^Xóa Ăn uống/));
    await click(button("Xóa"));
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenLastCalledWith("/ledger/entries", {
        params: { month, page: 2, limit: 15 },
      }),
    );
    expect(await find("Trang 2")).toHaveAttribute("aria-current", "page");
  });
  it("tháng ít hơn 15 khoản thì không có thanh số trang", async () => {
    open("/finance");
    await screen.findByText("Bún bò");
    expect(screen.queryByRole("navigation", { name: "Chia trang" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xem thêm" })).toBeNull();
  });
  /** The month's totals, with these changes. */
  const totals = (changes: Partial<typeof summary>) =>
    vi
      .mocked(apiClient.get)
      .mockImplementation(async (url) =>
        url === "/ledger/summary"
          ? { data: { ...summary, ...changes } }
          : fakeGet(url),
      );
  it("sổ ghi số dư còn lại và cho nó một lát trong biểu đồ tròn", async () => {
    open("/finance");
    const ring = await screen.findByRole("img", {
      name: "Tỉ lệ chi theo danh mục và số dư còn lại",
    });
    expect(ring.querySelectorAll("circle")).toHaveLength(2);
    expect(screen.getByText("Số dư còn lại").tagName).toBe("DT");
    expect(screen.queryByText("Chênh lệch")).toBeNull();
    expect(screen.getByText("Còn lại 93,8%")).toBeInTheDocument();
  });
  it("chi nhiều hơn thu thì biểu đồ tròn chỉ có các khoản chi", async () => {
    totals({ income: 1000000, net: -250000 });
    open("/finance");
    const ring = await screen.findByRole("img", {
      name: "Tỉ lệ chi theo danh mục",
    });
    expect(ring.querySelectorAll("circle")).toHaveLength(1);
    expect(within(ring).getByText("tổng chi")).toBeInTheDocument();
    expect(screen.queryByText(/^Còn lại/)).toBeNull();
  });
  it("có hơn năm danh mục, lát số dư vẫn mang đúng tên", async () => {
    const [food] = summary.byCategory;
    totals({
      income: 1000,
      expense: 700,
      net: 300,
      byCategory: [1, 2, 3, 4, 5, 6, 7].map((n) => ({
        ...food,
        categoryId: `c${n}`,
        name: `Mục ${n}`,
        amount: 100,
      })),
    });
    open("/finance");
    const ring = await screen.findByRole("img", { name: /số dư còn lại/ });
    // Four with a colour of their own, the small ones together, the balance.
    const slices = ring.querySelectorAll("circle");
    expect(slices).toHaveLength(6);
    await userEvent.hover(slices[5]);
    expect(within(ring).getByText("Số dư còn lại")).toBeInTheDocument();
    expect(within(ring).getByText("30%")).toBeInTheDocument();
  });
  it("sổ có thẻ tỉ lệ chi, thanh ngang cùng màu lát", async () => {
    open("/finance");
    await screen.findByRole("img", { name: /^Tỉ lệ chi theo danh mục/ });
    const bar = document.querySelector<HTMLElement>(".bar-list .bar > div")!;
    expect(bar.style.getPropertyValue("--bar")).toBe(donutColor(0));
  });
  it("xóa danh mục đang dùng thì yêu cầu danh mục thay thế", async () => {
    vi.mocked(apiClient.delete).mockRejectedValueOnce(
      fail(400, "REPLACEMENT_REQUIRED", "Cần chọn."),
    );
    open("/finance");
    await click(await find("Danh mục"));
    await click(await find("Xóa Cà phê"));
    await click(button("Xóa"));
    await selectOptions(
      await screen.findByLabelText(/Chuyển các khoản/),
      "food",
    );
    await click(button("Xóa"));
    expect(apiClient.delete).toHaveBeenLastCalledWith(
      "/ledger/categories/coffee",
      { data: { replacementId: "food" } },
    );
  });
  it("thêm danh mục với biểu tượng tìm bằng tiếng Việt không dấu", async () => {
    open("/finance");
    await click(await find("Danh mục"));
    expect(screen.queryByLabelText("Tìm biểu tượng")).toBeNull();
    await type(screen.getByLabelText("Thêm danh mục"), "Trà sữa");
    await type(screen.getByLabelText("Tìm biểu tượng"), "tra sua");
    expect(screen.queryByRole("radio", { name: "Cà phê" })).toBeNull();
    await click(screen.getByRole("radio", { name: "Trà sữa, nước ngọt" }));
    await click(button("Thêm"));
    expect(apiClient.post).toHaveBeenCalledWith("/ledger/categories", {
      name: "Trà sữa",
      icon: "CupSoda",
      type: "expense",
    });
  });
  it("đổi biểu tượng của danh mục đã có", async () => {
    open("/finance");
    await click(await find("Danh mục"));
    await click(await find("Sửa Cà phê"));
    await type(screen.getByLabelText("Tìm biểu tượng"), "xăng");
    await click(screen.getByRole("radio", { name: "Xăng dầu" }));
    await click(button("Lưu"));
    expect(apiClient.patch).toHaveBeenCalledWith("/ledger/categories/coffee", {
      name: "Cà phê",
      icon: "Fuel",
    });
  });
  it("không có biểu tượng hợp thì Bé Mầm gợi ý emoji", async () => {
    open("/finance");
    await click(await find("Danh mục"));
    await type(screen.getByLabelText("Thêm danh mục"), "Nuôi ong");
    await type(screen.getByLabelText("Tìm biểu tượng"), "ong mật");
    expect(screen.getByText(/Không có biểu tượng nào/)).toBeInTheDocument();
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { icons: ["🐝", "🍯"] },
    });
    await click(button("Nhờ Bé Mầm gợi ý"));
    expect(apiClient.post).toHaveBeenLastCalledWith(
      "/mascot/icons",
      { name: "Nuôi ong" },
      { timeout: 60_000 },
    );
    await click(await screen.findByRole("radio", { name: "Biểu tượng 🐝" }));
    await click(button("Thêm"));
    expect(apiClient.post).toHaveBeenLastCalledWith("/ledger/categories", {
      name: "Nuôi ong",
      icon: "🐝",
      type: "expense",
    });
  });
  it("Bé Mầm gợi ý lỗi thì báo và vẫn thêm được danh mục", async () => {
    open("/finance");
    await click(await find("Danh mục"));
    await type(screen.getByLabelText("Thêm danh mục"), "Nuôi ong");
    vi.mocked(apiClient.post).mockRejectedValueOnce(
      fail(503, "AI_QUOTA", "Gemini đã hết lượt miễn phí."),
    );
    await click(button("Nhờ Bé Mầm gợi ý"));
    expect(
      await screen.findByText("Gemini đã hết lượt miễn phí."),
    ).toBeInTheDocument();
    await click(button("Thêm"));
    expect(apiClient.post).toHaveBeenLastCalledWith("/ledger/categories", {
      name: "Nuôi ong",
      icon: "Ellipsis",
      type: "expense",
    });
  });
  it("góp tiền và hoàn tác trong mục tiêu tiết kiệm", async () => {
    open("/finance?tab=savings");
    expect(await screen.findByText(/120%/)).toBeInTheDocument();
    await click(button("Góp tiền"));
    await type(screen.getByLabelText("Số tiền (đ)"), "200000");
    await click(button("Góp"));
    expect(apiClient.post).toHaveBeenCalledWith(
      "/savings-goals/g1/contributions",
      { amount: 200000, date: today },
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await click(button("Lịch sử"));
    await click(await find("Hoàn tác"));
    expect(apiClient.delete).toHaveBeenCalledWith(
      "/savings-goals/g1/contributions/c1",
    );
  });
  it("báo cáo so sánh với tháng trước và xem được 12 tháng", async () => {
    open("/finance?tab=reports");
    expect(await screen.findByText("+25% so với tháng trước")).toBeVisible();
    expect(screen.getByText("Tháng trước chưa có số liệu")).toBeVisible();
    await click(screen.getByRole("radio", { name: "12 tháng" }));
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith("/reports/overview", {
        params: { months: "12", endMonth: today.slice(0, 7) },
      }),
    );
  });
});
describe("Biểu đồ", () => {
  it("chi tiết tháng: ngày chi nhiều nhất và tiền đi đâu, từ đâu", async () => {
    open("/finance");
    await click(await screen.findByRole("tab", { name: "Biểu đồ" }));
    const peak = await screen.findByText("Ngày chi nhiều nhất");
    expect(peak.parentElement).toHaveTextContent("1.000.000 đ02/12/2026");
    expect(await screen.findByText("Tiền ra đi đâu")).toBeVisible();
    expect(screen.getByText("Tiền vào từ đâu")).toBeVisible();
  });
  it("việc đã làm và chưa làm", async () => {
    open("/tasks");
    await click(await screen.findByRole("tab", { name: "Biểu đồ" }));
    expect(await screen.findAllByText("75%")).toHaveLength(2);
    expect(screen.getByText("2 đúng hạn, 1 trễ hạn")).toBeVisible();
    await click(screen.getByRole("radio", { name: "7 ngày" }));
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenLastCalledWith("/todos/stats", {
        params: { days: "7" },
      }),
    );
  });
});
describe("Tập luyện", () => {
  it("điền sẵn kết quả lần trước rồi lưu cả buổi", async () => {
    open("/fitness?add=workout");
    await screen.findByRole("option", { name: "Đẩy ngực" });
    await selectOptions(screen.getByLabelText("Thêm bài tập"), "bench");
    const weight = await screen.findByLabelText("Đẩy ngực, hiệp 1, số kg");
    expect(weight).toHaveValue("42,5");
    expect(await screen.findByText(/Lần trước/)).toHaveTextContent(
      "42,5 kg × 8, 45 kg × 6",
    );
    await clear(weight);
    await type(weight, "47,5");
    await click(button("Lưu"));
    expect(apiClient.post).toHaveBeenCalledWith("/training/workouts", {
      date: today,
      durationMinutes: null,
      notes: "",
      // A single exercise is not a programme day.
      plan: null,
      exercises: [
        {
          exerciseId: "bench",
          sets: [
            { weight: 47.5, reps: 8 },
            { weight: 45, reps: 6 },
          ],
        },
      ],
    });
  });
  it("điền cả buổi theo lịch, chỉ lưu hiệp đã nhập", async () => {
    open("/fitness?add=workout");
    const monday = await screen.findByRole("button", { name: /Thứ 2/ });
    await waitFor(() => expect(monday).toBeEnabled());
    await click(monday);
    await screen.findByLabelText("Squat, hiệp 2, số lần");
    await click(button("Lưu"));
    expect(screen.getByRole("alert")).toHaveTextContent("Nhập số lần");
    await type(screen.getByLabelText("Squat, hiệp 1, số kg"), "60");
    await type(screen.getByLabelText("Squat, hiệp 1, số lần"), "8");
    await click(button("Lưu"));
    expect(apiClient.post).toHaveBeenCalledWith(
      "/training/workouts",
      expect.objectContaining({
        plan: { week: 1, day: 1 },
        exercises: [{ exerciseId: "squat", sets: [{ weight: 60, reps: 8 }] }],
      }),
    );
  });
  it("chặn số lần không hợp lệ", async () => {
    open("/fitness?add=workout");
    await screen.findByRole("option", { name: /^Squat/ });
    await selectOptions(screen.getByLabelText("Thêm bài tập"), "squat@1");
    await type(await screen.findByLabelText("Squat, hiệp 1, số lần"), "0");
    await click(button("Lưu"));
    expect(screen.getByRole("alert")).toHaveTextContent("Squat");
    expect(apiClient.post).not.toHaveBeenCalled();
  });
  it("lịch tập đổi số hiệp theo tuần và nhớ tuần đang tập", async () => {
    open("/fitness");
    expect(await screen.findByText("58 hiệp")).toBeInTheDocument();
    await click(screen.getByRole("radio", { name: "Tuần 4" }));
    expect(screen.getByText("92 hiệp")).toBeInTheDocument();
    await click(button("Tôi đang tập tuần này"));
    expect(screen.getByText("Tuần bạn đang tập")).toBeInTheDocument();
  });
  it("sửa buổi tập gửi kèm revision và không tính chính nó là lần trước", async () => {
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Lịch sử" }));
    await click(await find(/Đẩy ngực: 42,5\skg/));
    await click(button("Lưu"));
    expect(apiClient.put).toHaveBeenCalledWith(
      "/training/workouts/w1",
      expect.objectContaining({
        revision: 3,
        durationMinutes: 45,
        plan: { week: 1, day: 1 },
      }),
    );
    expect(apiClient.get).toHaveBeenCalledWith(
      "/training/exercises/bench/last",
      {
        params: { excludeWorkoutId: "w1" },
      },
    );
  });
  it("lịch sử ghi buổi nào trong lịch và đã sửa", async () => {
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Lịch sử" }));
    const line = await screen.findByText(/Tuần 1 · Thứ 2: Chân/);
    expect(line).toHaveTextContent(
      "01/12/2026 · Tuần 1 · Thứ 2: Chân · 45 phút · Đã sửa",
    );
  });
  it("sửa buổi tập: bỏ nhãn lịch tập", async () => {
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Lịch sử" }));
    await click(await find(/Đẩy ngực: 42,5\skg/));
    const slot = screen.getByLabelText("Buổi trong lịch tập");
    expect(slot).toHaveValue("1-1");
    // A closed select shows only the option, so it must name the week too.
    expect(
      within(slot).getByRole("option", { selected: true }),
    ).toHaveTextContent("Tuần 1 · Thứ 2: Chân");
    await selectOptions(slot, "");
    await click(button("Lưu"));
    expect(apiClient.put).toHaveBeenCalledWith(
      "/training/workouts/w1",
      expect.objectContaining({ plan: null }),
    );
  });
  it("lịch tập đánh dấu ngày đã ghi", async () => {
    localStorage.clear();
    open("/fitness");
    await click(await screen.findByRole("radio", { name: "T2 ✓" }));
    expect(await screen.findByText("Đã ghi 01/12/2026")).toBeInTheDocument();
    expect(screen.getByText("1/5 buổi")).toBeInTheDocument();
    await click(screen.getByRole("radio", { name: "Tuần 2" }));
    expect(screen.getByRole("radio", { name: "T2" })).toBeChecked();
    expect(screen.queryByText(/Đã ghi \d/)).not.toBeInTheDocument();
  });
  it("chưa có hiệp tạ nào thì báo trống, không vẽ thẻ tuần", async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) =>
      url === "/training/progress/weekly"
        ? Promise.resolve({
            data: {
              weeks: [
                {
                  week: "2026-12-21",
                  sessions: 0,
                  sets: 0,
                  volume: 0,
                  groups: [],
                },
              ],
            },
          })
        : fakeGet(url),
    );
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Tiến bộ" }));
    expect(
      await screen.findByText("Chưa có hiệp tạ nào trong khoảng đã chọn."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Số hiệp mỗi nhóm cơ" }),
    ).not.toBeInTheDocument();
  });
  const lift = (id: string, date: string, weight: number) => ({
    ...workout,
    id,
    date,
    plan: null,
    editedAt: null,
    exercises: [
      { exerciseId: "bench", name: "Đẩy ngực", sets: [{ weight, reps: 10 }] },
    ],
  });
  const history = (items: unknown[], total: number) =>
    vi
      .mocked(apiClient.get)
      .mockImplementation((url: string) =>
        url === "/training/history"
          ? Promise.resolve({ data: { items, total, page: 1, limit: 100 } })
          : fakeGet(url),
      );
  it("lịch sử chia ngăn theo tuần, ngăn mới nhất mở", async () => {
    history(
      [
        lift("a", today, 40),
        lift("b", shiftDay(today, -7), 50),
        run,
        lift("c", shiftDay(today, -14), 60),
      ],
      4,
    );
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Lịch sử" }));
    const thisWeek = (
      await screen.findByText(`Tuần này · ${weekLabel(mondayOf(today))}`)
    ).closest("details")!;
    expect(thisWeek).toHaveAttribute("open");
    expect(thisWeek).toHaveTextContent("1 buổi · 1 hiệp · 400 kg");
    const lastWeek = screen.getByText(/^Tuần trước/).closest("details")!;
    expect(lastWeek).not.toHaveAttribute("open");
    expect(lastWeek).toHaveTextContent("1 buổi · 1 hiệp · 500 kg");
    expect(
      screen.getByText(weekLabel(mondayOf(shiftDay(today, -14)))),
    ).toBeInTheDocument();
    await click(within(lastWeek).getByText(/^Tuần trước/));
    expect(lastWeek).toHaveAttribute("open");
  });
  it("tuần cuối có thể chưa tải hết thì chờ Xem thêm", async () => {
    history([lift("a", today, 40), lift("c", shiftDay(today, -14), 60)], 150);
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Lịch sử" }));
    expect(await screen.findByText(/^Tuần này/)).toBeInTheDocument();
    expect(
      screen.queryByText(weekLabel(mondayOf(shiftDay(today, -14)))),
    ).toBeNull();
    expect(button("Xem thêm")).toBeInTheDocument();
  });
  it("mở ngăn tuần cũ thì các dòng của ngăn đó chạy vào", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const animate = vi.fn();
    Element.prototype.animate = animate as typeof Element.prototype.animate;
    history([lift("a", today, 40), lift("b", shiftDay(today, -7), 50)], 2);
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Lịch sử" }));
    const lastWeek = (await screen.findByText(/^Tuần trước/)).closest(
      "details",
    )!;
    animate.mockClear();
    await click(within(lastWeek).getByText(/^Tuần trước/));
    await waitFor(() =>
      expect(animate.mock.contexts).toContain(
        lastWeek.querySelector(".rows > li"),
      ),
    );
  });
  it("không còn chỗ ghi hay xem chạy bộ", async () => {
    localStorage.clear();
    open("/fitness?add=run");
    expect(await find(/Ghi tập tạ/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ghi chạy bộ/ })).toBeNull();
    expect(screen.queryByLabelText("Quãng đường (km)")).toBeNull();
    // Thứ 4 vẫn dặn chạy sáng, chỉ không còn nút ghi.
    await click(screen.getByRole("radio", { name: "T4" }));
    expect(
      await screen.findByText("Sáng chạy nhẹ 20 phút, vẫn nói được thành câu."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ghi chạy sáng/ })).toBeNull();
    await click(screen.getByRole("tab", { name: "Lịch sử" }));
    expect(await screen.findByText(/Đẩy ngực/)).toBeInTheDocument();
    expect(screen.queryByText(/km/)).toBeNull();
    await click(screen.getByRole("tab", { name: "Tiến bộ" }));
    expect(
      await screen.findByText("1RM ước tính cao nhất"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Chạy bộ" })).toBeNull();
  });
  it("tiến bộ hiện kỷ lục và 1RM ước tính", async () => {
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Tiến bộ" }));
    expect(await screen.findByText("50 kg × 3")).toBeInTheDocument();
    const best = (await screen.findByText("1RM ước tính cao nhất")).closest(
      "div",
    )!;
    expect(best).toHaveTextContent("55 kg");
    expect(best).toHaveTextContent("01/10/2026");
    // 55 kg against the latest body weight of 62,5 kg.
    expect(await screen.findByText("0,88 lần")).toBeInTheDocument();
  });
  it("số hiệp mỗi nhóm cơ so với mức khuyên và khối lượng mỗi tuần", async () => {
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Tiến bộ" }));
    const card = await screen.findByRole("region", {
      name: "Số hiệp mỗi nhóm cơ",
    });
    const row = (group: string) => within(card).getByText(group).closest("li");
    expect(row("Ngực")).toHaveTextContent("12 hiệp");
    expect(row("Ngực")).toHaveTextContent("Trong khoảng khuyên");
    expect(row("Chân")).toHaveTextContent("Nhiều hơn khuyên");
    // Groups with no sets still get a row.
    expect(row("Bụng")).toHaveTextContent("0 hiệp");
    await click(within(card).getByRole("button", { name: "Tuần trước" }));
    expect(row("Ngực")).toHaveTextContent("6 hiệp");
    expect(row("Ngực")).toHaveTextContent("Chưa đủ");
    expect(
      within(card).getByRole("button", { name: "Tuần trước" }),
    ).toBeDisabled();
    const volume = screen.getByRole("region", { name: "Khối lượng mỗi tuần" });
    expect(
      within(volume).getByText("Tuần này").closest("div"),
    ).toHaveTextContent("9.000 kg");
    expect(within(volume).getByText("+125%")).toBeInTheDocument();
  });
  it("lưu cân nặng cùng các vòng đo, bỏ qua ô trống", async () => {
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Số đo" }));
    await type(screen.getByLabelText("Cân nặng (kg)"), "62,4");
    await type(screen.getByLabelText("Bắp tay (cm)"), "31,5");
    await click(button("Lưu số đo"));
    expect(apiClient.put).toHaveBeenCalledWith(
      `/training/body-weight/${today}`,
      { weight: 62.4, arm: 31.5 },
    );
  });
  it("sửa ngày đã đo: xóa một số và giữ các số còn lại", async () => {
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Số đo" }));
    expect(
      await screen.findByRole("button", { name: /^Bụng.*78,5 cm.*-1,5 cm/ }),
    ).toBeInTheDocument();
    await click(button("Sửa số đo ngày 01/12/2026"));
    expect(screen.getByLabelText("Cân nặng (kg)")).toHaveValue("62,5");
    await clear(screen.getByLabelText("Bụng (cm)"));
    await click(button("Lưu số đo"));
    expect(apiClient.put).toHaveBeenCalledWith(
      "/training/body-weight/2026-12-01",
      { weight: 62.5, waist: null },
    );
  });
  it("chặn số đo quá lớn", async () => {
    open("/fitness");
    await click(await screen.findByRole("tab", { name: "Số đo" }));
    await type(screen.getByLabelText("Đùi (cm)"), "550");
    await click(button("Lưu số đo"));
    expect(screen.getByRole("alert")).toHaveTextContent("Đùi");
    expect(apiClient.put).not.toHaveBeenCalled();
  });
});
describe("Việc cần làm", () => {
  /** Opens the page and goes from the charts to today's list. */
  async function openToday() {
    open("/tasks");
    await click(await screen.findByRole("tab", { name: "Hôm nay" }));
  }
  it("mở trang là biểu đồ 7 ngày, thêm việc ở đó vẫn là cho hôm nay", async () => {
    open("/tasks");
    expect(await screen.findByRole("tab", { name: "Biểu đồ" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("radio", { name: "7 ngày" })).toBeChecked();
    expect(apiClient.get).toHaveBeenCalledWith("/todos/stats", {
      params: { days: "7" },
    });
    await type(screen.getByLabelText("Việc mới"), "Mua sữa{Enter}");
    expect(apiClient.post).toHaveBeenCalledWith("/todos", {
      title: "Mua sữa",
      deadline: today,
      recurrence: "none",
    });
  });
  it("nhập rồi Enter thêm việc cho hôm nay", async () => {
    await openToday();
    await type(await screen.findByLabelText("Việc mới"), "Mua sữa{Enter}");
    expect(apiClient.post).toHaveBeenCalledWith("/todos", {
      title: "Mua sữa",
      deadline: today,
      recurrence: "none",
    });
    await waitFor(() =>
      expect(screen.getByLabelText("Việc mới")).toHaveValue(""),
    );
  });
  it("ở Tất cả, việc mới không có hạn", async () => {
    open("/tasks");
    await click(await screen.findByRole("tab", { name: "Tất cả" }));
    await type(screen.getByLabelText("Việc mới"), "Đọc sách{Enter}");
    expect(apiClient.post).toHaveBeenCalledWith("/todos", {
      title: "Đọc sách",
      deadline: null,
      recurrence: "none",
    });
  });
  it("tick xong gửi revision; việc đổi ở nơi khác thì báo và tải lại", async () => {
    vi.mocked(apiClient.post).mockRejectedValue(
      fail(409, "TODO_CHANGED", "Việc đã thay đổi."),
    );
    await openToday();
    await click(await screen.findByLabelText("Xong: Nộp tiền nhà"));
    expect(apiClient.post).toHaveBeenCalledWith("/todos/t1/complete", {
      revision: 2,
    });
    expect(await screen.findByText("Việc đã thay đổi.")).toBeInTheDocument();
    const lists = vi
      .mocked(apiClient.get)
      .mock.calls.filter(([url]) => url === "/todos");
    expect(lists.length).toBeGreaterThan(1);
  });
  it("tick xong việc cuối cùng thì chúc mừng", async () => {
    const heard: string[] = [];
    const stop = onCheer((quote) => heard.push(quote));
    await openToday();
    await click(await screen.findByLabelText("Xong: Nộp tiền nhà"));
    stop();
    expect(heard).toEqual(["Nở hoa rồi! Bạn giỏi quá đi! 🌸🎉"]);
  });
  it("tick khi còn việc khác thì không chúc mừng", async () => {
    vi.mocked(apiClient.get).mockImplementation(async (url) =>
      url === "/todos"
        ? {
            data: {
              items: [todo, { ...todo, id: "t2", title: "Mua sữa" }],
              total: 2,
              page: 1,
              limit: 20,
            },
          }
        : fakeGet(url),
    );
    const heard: string[] = [];
    const stop = onCheer((quote) => heard.push(quote));
    await openToday();
    await click(await screen.findByLabelText("Xong: Nộp tiền nhà"));
    stop();
    expect(heard).toEqual([]);
  });
  it("bỏ hạn thì bỏ luôn lặp lại", async () => {
    await openToday();
    await click(await find(/^Nộp tiền nhà/));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByLabelText("Lặp lại")).toHaveValue("monthly");
    await clear(dialog.getByLabelText("Hạn"));
    await click(dialog.getByRole("button", { name: "Lưu" }));
    expect(apiClient.patch).toHaveBeenCalledWith("/todos/t1", {
      title: "Nộp tiền nhà",
      deadline: null,
      important: false,
      recurrence: "none",
      revision: 2,
    });
  });
});
describe("Bé Mầm ghi hộ", () => {
  const tomorrow = shiftDay(today, 1);
  const sentence = "ăn trưa 45k, mai mua sữa, cân 68,5kg";
  const items = [
    {
      kind: "expense",
      amount: 45000,
      categoryId: "food",
      date: today,
      note: "ăn trưa",
    },
    { kind: "todo", title: "Mua sữa", deadline: tomorrow, important: false },
    { kind: "weight", kg: 68.5, date: today },
  ];
  const panel = () => screen.queryByRole("region", { name: "Bé Mầm ghi hộ" });
  const card = (name: string) => screen.queryByRole("group", { name });
  function reply(parsed: unknown[] = items) {
    vi.mocked(apiClient.post).mockImplementation(async (url) =>
      url === "/mascot/parse" ? { data: { items: parsed } } : { data: {} },
    );
  }
  async function ask(text = sentence) {
    open("/");
    await click(await find("Bé Mầm"));
    await type(screen.getByLabelText("Câu muốn ghi"), text);
    await click(button("Ghi"));
  }
  it("chạm Bé Mầm mở khung ghi hộ, chạm lần nữa vẫn mở, nút đóng thì đóng", async () => {
    open("/");
    await click(await find("Bé Mầm"));
    expect(panel()).toBeInTheDocument();
    expect(screen.getByLabelText("Câu muốn ghi")).toHaveFocus();
    expect(button("Bé Mầm")).toHaveAttribute("aria-expanded", "true");
    await click(button("Bé Mầm"));
    expect(panel()).toBeInTheDocument();
    await click(button("Đóng khung ghi hộ"));
    expect(panel()).not.toBeInTheDocument();
    expect(button("Bé Mầm")).toHaveAttribute("aria-expanded", "false");
  });
  it("đọc câu thành thẻ, sửa rồi lưu đúng chỗ", async () => {
    reply();
    await ask();
    expect(apiClient.post).toHaveBeenCalledWith(
      "/mascot/parse",
      { text: sentence },
      { timeout: 60000 },
    );
    const money = await screen.findByRole("group", { name: "Khoản chi" });
    const amount = within(money).getByLabelText("Số tiền (đ)");
    expect(amount).toHaveValue("45.000");
    expect(within(money).getByLabelText("Danh mục")).toHaveValue("food");
    expect(within(money).getByLabelText("Ghi chú")).toHaveValue("ăn trưa");
    expect(
      within(card("Việc cần làm")!).getByLabelText("Tên việc"),
    ).toHaveValue("Mua sữa");
    expect(
      within(card("Cân nặng")!).getByLabelText("Cân nặng (kg)"),
    ).toHaveValue("68,5");
    await clear(amount);
    await type(amount, "50000");
    await click(button("Lưu 3 mục"));
    expect(
      await screen.findByText("Xong! Đã ghi 3 mục ✨"),
    ).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith("/ledger/entries", {
      type: "expense",
      amount: 50000,
      categoryId: "food",
      date: today,
      note: "ăn trưa",
    });
    expect(apiClient.post).toHaveBeenCalledWith("/todos", {
      title: "Mua sữa",
      deadline: tomorrow,
      important: false,
      recurrence: "none",
    });
    expect(apiClient.put).toHaveBeenCalledWith(
      `/training/body-weight/${today}`,
      { weight: 68.5 },
    );
    for (const name of ["Khoản chi", "Việc cần làm", "Cân nặng"])
      expect(card(name)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Câu muốn ghi")).toHaveValue("");
  });
  it("lưu lỗi thì dừng, giữ các thẻ chưa lưu", async () => {
    vi.mocked(apiClient.post).mockImplementation(async (url) => {
      if (url === "/mascot/parse") return { data: { items } };
      if (url === "/todos")
        throw fail(500, "INTERNAL_ERROR", "Có lỗi xảy ra, vui lòng thử lại.");
      return { data: {} };
    });
    await ask();
    await click(await find("Lưu 3 mục"));
    expect(
      await screen.findByText("Có lỗi xảy ra, vui lòng thử lại."),
    ).toBeInTheDocument();
    expect(card("Khoản chi")).not.toBeInTheDocument();
    expect(card("Việc cần làm")).toBeInTheDocument();
    expect(card("Cân nặng")).toBeInTheDocument();
    expect(apiClient.put).not.toHaveBeenCalled();
  });
  it("thẻ thiếu số tiền thì chưa lưu", async () => {
    reply();
    await ask();
    const money = await screen.findByRole("group", { name: "Khoản chi" });
    await clear(within(money).getByLabelText("Số tiền (đ)"));
    await click(button("Lưu 3 mục"));
    expect(screen.getByText("Mục 1: Nhập số tiền.")).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalledWith(
      "/ledger/entries",
      expect.anything(),
    );
  });
  it("bỏ thẻ, hủy và câu chưa hiểu", async () => {
    reply();
    await ask();
    await click(await find("Bỏ mục 1"));
    expect(card("Khoản chi")).not.toBeInTheDocument();
    expect(button("Lưu 2 mục")).toBeInTheDocument();
    await click(button("Hủy"));
    expect(card("Việc cần làm")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Câu muốn ghi")).toHaveValue(sentence);
    reply([]);
    await click(button("Ghi"));
    expect(
      await screen.findByText(
        'Mình chưa hiểu câu này. Bạn ghi kèm số tiền hoặc tên việc nhé, ví dụ "ăn trưa 45k".',
      ),
    ).toBeInTheDocument();
  });
  it("báo rõ khi chưa nối Claude và khóa nút Ghi khi đang đọc", async () => {
    let refuse: (reason: unknown) => void = () => {};
    vi.mocked(apiClient.post).mockImplementation((url) =>
      url === "/mascot/parse"
        ? new Promise((_, reject) => {
            refuse = reject;
          })
        : Promise.resolve({ data: {} }),
    );
    await ask();
    expect(await find("Đang đọc…")).toBeDisabled();
    expect(screen.getByText("Để mình xem nào… ✍️")).toBeInTheDocument();
    refuse(
      fail(
        503,
        "AI_NOT_CONNECTED",
        "Bé Mầm chưa được nối với tài khoản Claude, nên chưa ghi hộ được.",
      ),
    );
    expect(
      await screen.findByText(
        "Bé Mầm chưa được nối với tài khoản Claude, nên chưa ghi hộ được.",
      ),
    ).toBeInTheDocument();
    expect(button("Ghi")).toBeEnabled();
  });
});
