import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../app/App";
import { FlipClock } from "../components/clock/FlipClock";
import { FlipDigits } from "../components/clock/FlipDigits";
import { Profile, useAuthStore } from "../features/auth/store";
import { apiClient } from "../lib/apiClient";
import * as fun from "../lib/fun";
import { changeTimer } from "../features/todos/timer";
import { useUiStore } from "../app/store";
import { todo, fakeGet } from "./fakeApi";

vi.mock("../lib/apiClient", async () => {
  const actual =
    await vi.importActual<typeof import("../lib/apiClient")>(
      "../lib/apiClient",
    );
  return { ...actual, restoreSession: vi.fn() };
});

function digits(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>(".flip-digit"))
    .map((card) => card.dataset.digit)
    .join("");
}

const profile: Profile = {
  id: "u1",
  email: "minh@example.test",
  name: "Minh",
  timezone: "Asia/Ho_Chi_Minh",
  createdAt: "2026-10-02T00:00:00Z",
};

describe("FlipDigits", () => {
  it("hiện ngay sáu thẻ và hai dấu hai chấm, lần đầu không lật", () => {
    const { container } = render(<FlipDigits value="09:41:07" />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(digits(container)).toBe("094107");
    expect(container.textContent).toBe("::");
    expect(container.querySelector(".flip-old")).toBeNull();
  });

  it("chỉ lật các thẻ đổi số, kể cả khi cùng một thẻ lật liên tiếp", () => {
    const { container, rerender } = render(<FlipDigits value="09:41:09" />);
    rerender(<FlipDigits value="09:41:10" />);
    const old = container.querySelectorAll(".flip-old");
    expect(old).toHaveLength(2);
    expect(old[0]).toHaveAttribute("data-digit", "0");
    expect(old[1]).toHaveAttribute("data-digit", "9");
    expect(digits(container)).toBe("094110");

    rerender(<FlipDigits value="09:41:11" />);
    const next = container.querySelectorAll(".flip-old");
    expect(next).toHaveLength(1);
    expect(next[0]).toHaveAttribute("data-digit", "0");
    expect(next[0]).not.toBe(old[1]);
  });

  it("thêm hoặc bớt chữ số hàng giờ vẫn giữ đúng vị trí phút và giây", () => {
    const { container, rerender } = render(<FlipDigits value="1:59:03" />);
    expect(digits(container)).toBe("15903");
    rerender(<FlipDigits value="11:59:03" />);
    expect(digits(container)).toBe("115903");
    expect(container.querySelector(".flip-old")).toBeNull();
    rerender(<FlipDigits value="1:59:03" />);
    expect(digits(container)).toBe("15903");
    expect(container.querySelector(".flip-old")).toBeNull();
  });
});

describe("FlipClock", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useAuthStore.getState().setSession("token", profile);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    useAuthStore.getState().clear();
  });

  it("hiển thị giờ 24h theo múi giờ người dùng, nhãn chỉ tới phút và không có aria-live", () => {
    vi.setSystemTime(new Date("2026-12-23T02:41:07.250Z"));
    render(<FlipClock />);
    const clock = screen.getByRole("img", { name: "Bây giờ là 09:41" });
    expect(clock).not.toHaveAttribute("aria-live");
    expect(digits(clock)).toBe("094107");

    act(() =>
      useAuthStore
        .getState()
        .updateUser({ ...profile, timezone: "Asia/Tokyo" }),
    );
    expect(clock).toHaveAttribute("aria-label", "Bây giờ là 11:41");
    expect(digits(clock)).toBe("114107");
  });

  it("trừ thời gian cũ, báo một lần rồi đếm quá giờ cả sau khi mở lại", async () => {
    vi.setSystemTime(new Date("2026-12-23T02:41:07.350Z"));
    const play = vi.spyOn(fun, "play").mockImplementation(() => {});
    await changeTimer(profile.id, null, {
      ...todo,
      estimateMinutes: 1,
      timeSpentSeconds: 58,
    });
    const view = render(<FlipClock />);
    try {
      expect(screen.getByLabelText("Dừng: " + todo.title)).toBeInTheDocument();
      expect(screen.getByRole("timer")).toHaveAttribute(
        "aria-label",
        "00:00:02",
      );
      act(() => vi.advanceTimersByTime(2000));
      expect(screen.getByRole("timer")).toHaveAttribute(
        "aria-label",
        "00:00:00",
      );
      expect(play).toHaveBeenCalledWith("cheer");
      expect(useUiStore.getState().toast).toBe("⏰ Hết giờ: " + todo.title);
      act(() => vi.advanceTimersByTime(1000));
      expect(screen.getByText("Quá giờ")).toBeInTheDocument();
      view.unmount();
      render(<FlipClock />);
      expect(screen.getByRole("timer")).toHaveAttribute(
        "aria-label",
        "00:00:01",
      );
      act(() => vi.advanceTimersByTime(2000));
      expect(play).toHaveBeenCalledTimes(1);
    } finally {
      localStorage.removeItem("mam-chung-alarm:" + profile.id);
      localStorage.removeItem("mam-chung-timer:" + profile.id);
    }
  });
  it("hai đồng hồ cùng theo dõi một phiên chỉ báo một lần", async () => {
    const play = vi.spyOn(fun, "play").mockImplementation(() => {});
    await changeTimer(profile.id, null, {
      ...todo,
      estimateMinutes: 1,
      timeSpentSeconds: 59,
    });
    try {
      render(<FlipClock />);
      render(<FlipClock />);
      act(() => vi.advanceTimersByTime(1200));
      expect(play).toHaveBeenCalledTimes(1);
    } finally {
      localStorage.removeItem("mam-chung-alarm:" + profile.id);
      localStorage.removeItem("mam-chung-timer:" + profile.id);
    }
  });
  it("nửa đêm hiện 00:00:00 chứ không phải 24:00:00", () => {
    vi.setSystemTime(new Date("2026-12-23T17:00:00.000Z"));
    render(<FlipClock />);
    const clock = screen.getByRole("img", { name: "Bây giờ là 00:00" });
    expect(digits(clock)).toBe("000000");
  });

  it("hẹn giờ đúng đầu giây kế tiếp, đổi nhãn khi sang phút mới và hủy hẹn giờ khi gỡ", () => {
    vi.setSystemTime(new Date("2026-12-23T02:41:58.300Z"));
    const { unmount } = render(<FlipClock />);
    const clock = screen.getByRole("img", { name: "Bây giờ là 09:41" });
    expect(digits(clock)).toBe("094158");

    act(() => vi.advanceTimersByTime(699));
    expect(digits(clock)).toBe("094158");

    act(() => vi.advanceTimersByTime(1));
    expect(digits(clock)).toBe("094159");
    expect(clock).toHaveAttribute("aria-label", "Bây giờ là 09:41");

    act(() => vi.advanceTimersByTime(1000));
    expect(digits(clock)).toBe("094200");
    expect(clock).toHaveAttribute("aria-label", "Bây giờ là 09:42");

    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("tab ẩn vài phút rồi mở lại thì cập nhật đúng giờ ngay", () => {
    vi.setSystemTime(new Date("2026-12-23T02:41:07.000Z"));
    render(<FlipClock />);
    const clock = screen.getByRole("img", { name: "Bây giờ là 09:41" });
    expect(digits(clock)).toBe("094107");

    let state: DocumentVisibilityState = "hidden";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(
      () => state,
    );
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(vi.getTimerCount()).toBe(0);

    vi.setSystemTime(new Date("2026-12-23T02:46:25.400Z"));
    state = "visible";
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(digits(clock)).toBe("094625");
    expect(clock).toHaveAttribute("aria-label", "Bây giờ là 09:46");

    act(() => vi.advanceTimersByTime(600));
    expect(digits(clock)).toBe("094626");
  });
});

describe("Đồng hồ trong Layout", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useAuthStore.getState().clear();
  });

  function renderLayout(path: string, signedIn: boolean) {
    vi.spyOn(apiClient, "get").mockImplementation(fakeGet);
    if (signedIn) useAuthStore.getState().setSession("token", profile);
    else useAuthStore.getState().clear();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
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
  }

  it("trang đăng nhập không có đồng hồ", () => {
    renderLayout("/login", false);
    expect(
      screen.getByRole("button", { name: "Đăng nhập" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /^Bây giờ là / })).toBeNull();
  });

  it("đặt ngay trước main và nằm ngoài main khi đã đăng nhập", async () => {
    renderLayout("/", true);
    await screen.findByRole("heading", { name: "Tổng quan" });
    const clock = screen.getByRole("img", { name: /^Bây giờ là / });
    const main = document.querySelector("main")!;
    expect(main).not.toContainElement(clock);
    expect(clock.closest(".flip-clock")!.nextElementSibling).toBe(main);
  });
});
