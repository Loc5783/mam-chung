import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FlipDigits } from "../components/clock/FlipDigits";

function digits(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>(".flip-digit"))
    .map((card) => card.dataset.digit)
    .join("");
}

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
