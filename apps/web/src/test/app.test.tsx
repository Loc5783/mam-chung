import { fakeGet, workout } from "./fakeApi";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "../app/App";
import { useAuthStore, Profile } from "../features/auth/store";
import { apiClient } from "../lib/apiClient";
import { shiftDay, todayIn } from "../lib/day";
vi.mock("../lib/apiClient", async () => {
  const actual =
    await vi.importActual<typeof import("../lib/apiClient")>(
      "../lib/apiClient",
    );
  return { ...actual, restoreSession: vi.fn() };
});
const profile: Profile = {
  id: "test-user",
  email: "minh@example.test",
  name: "Minh",
  timezone: "Asia/Ho_Chi_Minh",
  createdAt: "2026-10-02T00:00:00Z",
};
function renderApp(path = "/", authenticated = false) {
  if (authenticated) useAuthStore.getState().setSession("token", profile);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter
        initialEntries={[path]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}
beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(apiClient, "get").mockImplementation(fakeGet);
  useAuthStore.getState().clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete (Element.prototype as { animate?: unknown }).animate;
});
describe("Tài khoản và giao diện", () => {
  it.each(["/preview", "/admin", "/couple", "/shared", "/invite/abc"])(
    "đường dẫn cũ %s không còn mở được",
    async (path) => {
      renderApp(path, true);
      expect(
        await screen.findByRole("heading", { name: "Không tìm thấy trang" }),
      ).toBeInTheDocument();
    },
  );
  it("tổng quan ghép số liệu từ ba phần", async () => {
    renderApp("/", true);
    expect(await screen.findByText("1.250.000 đ")).toBeInTheDocument();
    expect(await screen.findByText("3 buổi")).toBeInTheDocument();
    expect(await screen.findByText("Nộp tiền nhà")).toBeInTheDocument();
  });
  it("thanh menu có khẩu hiệu và mẹo nhỏ, mỗi trang có lời giới thiệu", async () => {
    renderApp("/finance", true);
    expect(await screen.findByText("Cùng lớn mỗi ngày ✨")).toBeInTheDocument();
    expect(screen.getByText("✨ Mẹo nhỏ")).toBeInTheDocument();
    expect(
      await screen.findByText("Theo dõi dòng tiền thật nhẹ nhàng 💸"),
    ).toBeInTheDocument();
  });
  it("tổng quan có Bé Mầm, câu động viên và huy hiệu chuỗi", async () => {
    const today = todayIn("Asia/Ho_Chi_Minh");
    vi.spyOn(apiClient, "get").mockImplementation(async (url) =>
      url === "/todos/stats"
        ? {
            data: {
              days: [
                { date: shiftDay(today, -1), done: 2, open: 0 },
                { date: today, done: 1, open: 0 },
              ],
              done: 3,
              onTime: 3,
              late: 0,
              open: { overdue: 0, today: 0, upcoming: 0, noDeadline: 0 },
            },
          }
        : fakeGet(url),
    );
    renderApp("/", true);
    expect(await screen.findByText("🔥 2 ngày chăm chỉ")).toBeInTheDocument();
    expect(
      await screen.findByText("Hôm nay có 1 việc, cùng làm nhé! 💪"),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bé Mầm" }));
    const quotes = [
      "Hôm nay bạn siêu ngầu luôn! 🌟",
      "Uống ngụm nước rồi chiến tiếp nào! 💧",
      "Cơ chân hôm nay cháy quá trời! 🔥",
      "Tick thêm 1 việc là mình nhảy múa liền! 🌱",
      "Đừng quên mỉm cười nhé! 😊",
      "Mỗi ngày một chút, mầm sẽ thành cây to! 🌳",
    ];
    expect(
      screen
        .getAllByRole("status")
        .some((bubble) => quotes.includes(bubble.textContent ?? "")),
    ).toBe(true);
  });
  it("thẻ tập luyện hiện tên bài của buổi gần nhất", async () => {
    const names = [
      "Squat",
      "Leg Press",
      "Hip Thrust",
      "Leg Curl",
      "Calf Raise",
    ];
    vi.spyOn(apiClient, "get").mockImplementation(async (url) =>
      url === "/training/summary"
        ? {
            data: {
              sessionsThisWeek: 1,
              last: {
                ...workout,
                exercises: names.map((name, i) => ({
                  exerciseId: `e${i}`,
                  name,
                  sets: [],
                })),
              },
            },
          }
        : fakeGet(url),
    );
    renderApp("/", true);
    expect(await screen.findByText("Squat")).toBeInTheDocument();
    expect(screen.getByText("Hip Thrust")).toBeInTheDocument();
    expect(screen.queryByText("Leg Curl")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "+2 bài" }));
    expect(screen.getByText("Calf Raise")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thu gọn" }));
    expect(screen.queryByText("Calf Raise")).toBeNull();
  });
  it("tổng quan không còn nút ghi chạy bộ", async () => {
    renderApp("/", true);
    expect(
      await screen.findByRole("link", { name: /Ghi tập tạ/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Ghi chạy bộ/ })).toBeNull();
  });
  it("yêu cầu đăng nhập khi chưa có phiên", () => {
    renderApp("/settings");
    expect(
      screen.getByRole("button", { name: "Đăng nhập" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Cài đặt" }),
    ).not.toBeInTheDocument();
  });
  it("biểu mẫu đăng ký hiển thị lỗi ngay dưới trường", async () => {
    renderApp("/register");
    await userEvent.click(
      screen.getByRole("button", { name: "Tạo tài khoản" }),
    );
    expect(
      await screen.findByText("Tên cần ít nhất 2 ký tự."),
    ).toBeInTheDocument();
    expect(screen.getByText("Vui lòng nhập email hợp lệ.")).toBeInTheDocument();
  });
  it("đăng nhập thành công lưu phiên và mở không gian thật", async () => {
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: { accessToken: "new-token", user: profile } });
    renderApp("/login");
    await userEvent.type(screen.getByLabelText("Email"), "minh@example.test");
    await userEvent.type(screen.getByLabelText("Mật khẩu"), "Secret12345");
    await userEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
    expect(
      await screen.findByRole(
        "heading",
        { name: "Tổng quan" },
        { timeout: 10000 },
      ),
    ).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/auth/login", {
      email: "minh@example.test",
      password: "Secret12345",
    });
    expect(useAuthStore.getState().accessToken).toBe("new-token");
    expect(screen.queryByText("24.500.000 đ")).not.toBeInTheDocument();
  });
  it("lỗi đăng nhập hiện trên form, không mở route riêng tư", async () => {
    vi.spyOn(apiClient, "post").mockRejectedValue({
      isAxiosError: true,
      response: {
        data: { error: { message: "Email hoặc mật khẩu không đúng." } },
        status: 401,
      },
    });
    renderApp("/login");
    await userEvent.type(screen.getByLabelText("Email"), "minh@example.test");
    await userEvent.type(screen.getByLabelText("Mật khẩu"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email hoặc mật khẩu không đúng.",
    );
    expect(useAuthStore.getState().status).toBe("anonymous");
  });
  it("điều hướng công việc sau đăng nhập", async () => {
    renderApp("/", true);
    await userEvent.click(
      screen.getAllByRole("link", { name: "Việc cần làm" })[0],
    );
    expect(
      await screen.findByRole(
        "heading",
        { name: "Việc cần làm" },
        { timeout: 10000 },
      ),
    ).toBeInTheDocument();
  });
  it("chuyển trang qua menu thì mờ trang cũ, bấm lại trang đang mở thì không", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    Element.prototype.animate = vi.fn() as typeof Element.prototype.animate;
    renderApp("/fitness", true);
    await screen.findByRole("heading", { name: "Tập luyện" });
    const main = document.querySelector("main")!;
    await userEvent.click(screen.getByRole("link", { name: "Tập luyện" }));
    expect(main.dataset.leaving).toBeUndefined();
    await userEvent.click(screen.getByRole("link", { name: /Việc/ }));
    expect(main.dataset.leaving).toBe("page");
    expect(
      await screen.findByRole("heading", { name: "Việc cần làm" }),
    ).toBeInTheDocument();
    expect(main.dataset.leaving).toBeUndefined();
  });
  it("cài đặt tắt rồi bật lại hiệu ứng chuyển động", async () => {
    localStorage.removeItem("mam-chung-motion");
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    renderApp("/settings", true);
    const box = await screen.findByRole("checkbox", {
      name: "Hiệu ứng chuyển động",
    });
    expect(box).toBeChecked();
    await userEvent.click(box);
    expect(box).not.toBeChecked();
    expect(document.documentElement.dataset.motion).toBe("off");
    await userEvent.click(box);
    expect(box).toBeChecked();
    expect(document.documentElement.dataset.motion).toBe("on");
  });
  it("cài đặt tắt và bật âm thanh vui nhộn", async () => {
    localStorage.removeItem("mam-chung-sound");
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    renderApp("/settings", true);
    const box = await screen.findByRole("checkbox", {
      name: "Âm thanh vui nhộn",
    });
    expect(box).toBeChecked();
    await userEvent.click(box);
    expect(box).not.toBeChecked();
    expect(localStorage.getItem("mam-chung-sound")).toBe("off");
    await userEvent.click(box);
    expect(box).toBeChecked();
    expect(localStorage.getItem("mam-chung-sound")).toBeNull();
  });
  it("cập nhật tên hồ sơ và lưu tên mới", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    const put = vi
      .spyOn(apiClient, "put")
      .mockResolvedValue({ data: { ...profile, name: "Minh mới" } });
    renderApp("/settings", true);
    const input = await screen.findByLabelText("Họ và tên");
    await userEvent.clear(input);
    await userEvent.type(input, "Minh mới");
    await userEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
    await waitFor(() =>
      expect(useAuthStore.getState().user?.name).toBe("Minh mới"),
    );
    expect(put).toHaveBeenCalledWith("/users/me", {
      name: "Minh mới",
      timezone: "Asia/Ho_Chi_Minh",
    });
  });
  it("chặn mật khẩu xác nhận chưa khớp trước khi gọi máy chủ", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    const post = vi.spyOn(apiClient, "post");
    renderApp("/settings", true);
    await screen.findByLabelText("Họ và tên");
    await userEvent.type(
      screen.getByLabelText("Mật khẩu hiện tại"),
      "Secret12345",
    );
    await userEvent.type(
      screen.getByLabelText("Mật khẩu mới", { exact: true }),
      "Updated12345",
    );
    await userEvent.type(
      screen.getByLabelText("Nhập lại mật khẩu mới"),
      "Mismatch123",
    );
    await userEvent.click(screen.getByRole("button", { name: "Đổi mật khẩu" }));
    expect(
      await screen.findByText("Mật khẩu nhập lại chưa khớp."),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
  it("đổi mật khẩu xong xóa phiên và yêu cầu đăng nhập lại", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({ status: 204 });
    renderApp("/settings", true);
    await screen.findByLabelText("Họ và tên");
    await userEvent.type(
      screen.getByLabelText("Mật khẩu hiện tại"),
      "Secret12345",
    );
    await userEvent.type(
      screen.getByLabelText("Mật khẩu mới", { exact: true }),
      "Updated12345",
    );
    await userEvent.type(
      screen.getByLabelText("Nhập lại mật khẩu mới"),
      "Updated12345",
    );
    await userEvent.click(screen.getByRole("button", { name: "Đổi mật khẩu" }));
    expect(
      await screen.findByRole("button", { name: "Đăng nhập" }),
    ).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/auth/change-password", {
      currentPassword: "Secret12345",
      newPassword: "Updated12345",
    });
    expect(useAuthStore.getState().accessToken).toBeNull();
  });
  it("hộp thoại xóa yêu cầu mật khẩu, cho phép hủy", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    const remove = vi.spyOn(apiClient, "delete");
    renderApp("/settings", true);
    await screen.findByLabelText("Họ và tên");
    await userEvent.click(
      screen.getByRole("button", { name: "Xóa tài khoản" }),
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xác nhận xóa" })).toBeDisabled();
    await userEvent.click(
      screen.getByRole("button", { name: "Giữ tài khoản" }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
  });
  it("xóa tài khoản xong xóa phiên trong trình duyệt", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    const remove = vi
      .spyOn(apiClient, "delete")
      .mockResolvedValue({ status: 204 });
    renderApp("/settings", true);
    await screen.findByLabelText("Họ và tên");
    await userEvent.click(
      screen.getByRole("button", { name: "Xóa tài khoản" }),
    );
    await userEvent.type(
      screen.getByLabelText("Mật khẩu xác nhận"),
      "Secret12345",
    );
    await userEvent.click(screen.getByRole("button", { name: "Xác nhận xóa" }));
    expect(
      await screen.findByRole("button", { name: "Đăng nhập" }),
    ).toBeInTheDocument();
    expect(remove).toHaveBeenCalledWith("/users/me", {
      data: { password: "Secret12345" },
    });
    expect(useAuthStore.getState().user).toBeNull();
  });
  it("đăng xuất gọi API thu hồi cookie và mở trang đăng nhập", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({ status: 204 });
    renderApp("/settings", true);
    await screen.findByLabelText("Họ và tên");
    await userEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));
    expect(
      await screen.findByRole("button", { name: "Đăng nhập" }),
    ).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/auth/logout");
    expect(useAuthStore.getState().status).toBe("anonymous");
  });
});
it("timezone change refreshes every cached figure", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
  vi.spyOn(apiClient, "put").mockResolvedValue({
    data: { ...profile, timezone: "America/New_York" },
  });
  const client = renderApp("/settings", true),
    invalidate = vi.spyOn(client, "invalidateQueries");
  await screen.findByLabelText("Họ và tên");
  await userEvent.selectOptions(
    screen.getByLabelText("Múi giờ"),
    "America/New_York",
  );
  await userEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
  await waitFor(() => expect(invalidate).toHaveBeenCalledWith());
});
it("late profile update cannot restore the account after logout", async () => {
  vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
  let resolve!: (data: object) => void;
  vi.spyOn(apiClient, "put").mockImplementation(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  vi.spyOn(apiClient, "post").mockResolvedValue({ status: 204 });
  renderApp("/settings", true);
  await screen.findByLabelText("Họ và tên");
  await userEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
  await waitFor(() => expect(apiClient.put).toHaveBeenCalled());
  await userEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));
  await screen.findByRole("button", { name: "Đăng nhập" });
  resolve({ data: { ...profile, name: "Phản hồi cũ" } });
  await waitFor(() => expect(useAuthStore.getState().user).toBeNull());
  expect(useAuthStore.getState().status).toBe("anonymous");
});
describe("Mở thẳng trên máy cá nhân", () => {
  const open = (path: string) => {
    useAuthStore.getState().setSession("token", profile, true);
    renderApp(path);
  };
  it("cài đặt không còn mật khẩu, đăng xuất hay xóa tài khoản", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: profile });
    open("/settings");
    expect(await screen.findByLabelText("Họ và tên")).toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    for (const name of ["Đổi mật khẩu", "Đăng xuất", "Xóa tài khoản"])
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  });
  it("đường dẫn đăng nhập cũ đưa về tổng quan", async () => {
    open("/login");
    expect(
      await screen.findByRole("heading", { name: "Tổng quan" }),
    ).toBeInTheDocument();
  });
});
