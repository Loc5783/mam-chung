import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Tabs } from "../components/ui";
import { leave, setMotion, useEntrance } from "../lib/motion";

const calls: { el: Element; frames: Keyframe[]; delay: number }[] = [];
beforeEach(() => {
  calls.length = 0;
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  // jsdom has no Web Animations.
  Element.prototype.animate = function (
    this: Element,
    frames: Keyframe[],
    options?: number | KeyframeAnimationOptions,
  ) {
    const delay = typeof options === "object" ? Number(options.delay) : 0;
    calls.push({ el: this, frames, delay });
    return {} as Animation;
  } as typeof Element.prototype.animate;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
const seen = () =>
  calls.map(
    (c) =>
      `${"translate" in c.frames[0] ? "slide" : "fade"} ${c.el.getAttribute("data-n")} ${c.delay}`,
  );
function Main({ children }: { children: ReactNode }) {
  const ref = useEntrance<HTMLElement>();
  return <main ref={ref}>{children}</main>;
}

describe("trang mới chạy vào", () => {
  it("lần lượt theo thứ tự trên trang, thẻ chỉ rõ dần", () => {
    render(
      <Main>
        <div className="page">
          <header className="page-header">
            <h1 data-n="h1">Tập luyện</h1>
            <div className="actions">
              <button data-n="b1">Ghi</button>
              <button data-n="b2">Bài tập</button>
            </div>
          </header>
          <section className="card" data-n="card">
            <h2 data-n="h2">Tuần</h2>
            <ul className="rows">
              <li data-n="r1">a</li>
              <li data-n="r2">b</li>
            </ul>
          </section>
        </div>
      </Main>,
    );
    expect(seen()).toEqual([
      "slide h1 0",
      "slide b1 60",
      "slide b2 120",
      "fade card 180",
      "slide h2 240",
      "slide r1 300",
      "slide r2 360",
    ]);
  });
  it("chỉ 10 mục đầu cách nhau, phần còn lại chạy cùng lúc", () => {
    render(
      <Main>
        <ul className="rows">
          {Array.from({ length: 13 }, (_, i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </Main>,
    );
    expect(calls.map((c) => c.delay)).toEqual([
      0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 600, 600,
    ]);
  });
  it("ngăn đang gập chạy như một mục, dòng bên trong không chiếm lượt", () => {
    render(
      <Main>
        <div className="weeks">
          <details className="week" data-n="w1" open>
            <summary data-n="s1">Tuần này</summary>
            <ul className="rows">
              <li data-n="r1">a</li>
            </ul>
          </details>
          <details className="week" data-n="w2">
            <summary>Tuần trước</summary>
            <ul className="rows">
              <li>b</li>
            </ul>
          </details>
        </div>
      </Main>,
    );
    expect(seen()).toEqual([
      "fade w1 0",
      "slide s1 60",
      "slide r1 120",
      "slide w2 180",
    ]);
  });
  it("nội dung tải sau vẫn chạy vào, phần thêm bên trong một mục thì không", async () => {
    const { container } = render(
      <Main>
        <ul className="rows">
          <li>a</li>
        </ul>
      </Main>,
    );
    calls.length = 0;
    const later = performance.now() + 5000;
    vi.spyOn(performance, "now").mockReturnValue(later);
    const rows = container.querySelector(".rows")!;
    const row = document.createElement("li");
    row.dataset.n = "r2";
    rows.append(row);
    rows.firstElementChild!.append(document.createElement("span"));
    await waitFor(() => expect(seen()).toEqual(["slide r2 0"]));
  });
  it("nội dung đến khi các lượt đã chạy hết thì chạy lượt mới, không hiện cùng lúc", async () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(1000);
    const { container } = render(
      <Main>
        <ul className="rows">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </Main>,
    );
    const rows = container.querySelector(".rows")!;
    const add = (count: number) => {
      for (let i = 0; i < count; i++) rows.append(document.createElement("li"));
    };
    // The turns are still ahead of the clock: the new rows carry on.
    calls.length = 0;
    now.mockReturnValue(1100);
    add(2);
    await waitFor(() => expect(calls.map((c) => c.delay)).toEqual([260, 320]));
    // The turns have all started: the new rows take turns of their own.
    calls.length = 0;
    now.mockReturnValue(1600);
    add(3);
    await waitFor(() =>
      expect(calls.map((c) => c.delay)).toEqual([0, 60, 120]),
    );
  });
  it("tắt công tắc thì không chạy gì", () => {
    setMotion(false);
    render(
      <Main>
        <ul className="rows">
          <li>a</li>
        </ul>
      </Main>,
    );
    expect(calls).toEqual([]);
  });
});

describe("rời trang", () => {
  it("mờ nội dung cũ trước, 150 ms sau mới đổi", () => {
    vi.useFakeTimers();
    render(<Main>{null}</Main>);
    const update = vi.fn();
    leave(update, "tab");
    const main = document.querySelector("main")!;
    expect(main.dataset.leaving).toBe("tab");
    expect(update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(150);
    expect(update).toHaveBeenCalledOnce();
    expect(main.dataset.leaving).toBeUndefined();
  });
  it("tắt công tắc thì đổi ngay", () => {
    setMotion(false);
    render(<Main>{null}</Main>);
    const update = vi.fn();
    leave(update);
    expect(update).toHaveBeenCalledOnce();
    expect(document.querySelector("main")!.dataset.leaving).toBeUndefined();
  });
  it("bấm lại tab đang mở thì không mờ đi", async () => {
    const change = vi.fn();
    render(
      <Main>
        <Tabs
          label="Phần"
          items={[
            ["a", "A"],
            ["b", "B"],
          ]}
          value="a"
          onChange={change}
        />
      </Main>,
    );
    await userEvent.click(screen.getByRole("tab", { name: "A" }));
    expect(document.querySelector("main")!.dataset.leaving).toBeUndefined();
    expect(change).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("tab", { name: "B" }));
    expect(document.querySelector("main")!.dataset.leaving).toBe("tab");
    await waitFor(() => expect(change).toHaveBeenCalledWith("b"));
  });
});
