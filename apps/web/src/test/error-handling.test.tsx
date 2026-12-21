import { describe, it, expect } from "vitest";
import { AxiosError, AxiosHeaders } from "axios";
import { parseApiError, errorMessage } from "../lib/apiClient";

function createAxiosError({
  status,
  data,
  code,
  message = "Request failed",
  headers = {},
}: {
  status?: number;
  data?: unknown;
  code?: string;
  message?: string;
  headers?: Record<string, string>;
}) {
  const axiosHeaders = new AxiosHeaders(headers);
  const error = new AxiosError(
    message,
    code,
    { headers: axiosHeaders },
    undefined,
    {
      status: status ?? 500,
      statusText: status ? String(status) : "Error",
      headers: axiosHeaders,
      config: { headers: axiosHeaders },
      data,
    },
  );
  return error;
}

describe("Lớp xử lý lỗi Frontend (Giai đoạn B1)", () => {
  describe("parseApiError & errorMessage", () => {
    it("handles SESSION_CHANGED and 401 gracefully", () => {
      const sessionErr = new AxiosError(
        "Phiên đã thay đổi.",
        "SESSION_CHANGED",
      );
      const parsedSession = parseApiError(sessionErr);
      expect(parsedSession.isSessionChanged).toBe(true);
      expect(parsedSession.isUnauthorized).toBe(true);
      expect(parsedSession.message).toContain("Phiên đăng nhập đã thay đổi");

      const authErr = createAxiosError({
        status: 401,
        data: { error: { code: "UNAUTHORIZED", message: "Token hết hạn" } },
      });
      const parsedAuth = parseApiError(authErr);
      expect(parsedAuth.isUnauthorized).toBe(true);
      expect(parsedAuth.message).toBe("Token hết hạn");
    });

    it("handles Network Error and Timeout with clear Vietnamese messages", () => {
      const netErr = createAxiosError({
        code: "ERR_NETWORK",
        message: "Network Error",
      });
      const parsedNet = parseApiError(netErr);
      expect(parsedNet.isNetworkError).toBe(true);
      expect(parsedNet.message).toContain("Mất kết nối mạng");

      const timeoutErr = createAxiosError({
        code: "ECONNABORTED",
        message: "timeout of 10000ms exceeded",
      });
      const parsedTimeout = parseApiError(timeoutErr);
      expect(parsedTimeout.isTimeout).toBe(true);
      expect(parsedTimeout.message).toContain("quá thời gian");
    });

    it("handles 403 Forbidden with proper explanation", () => {
      const forbiddenErr = createAxiosError({
        status: 403,
        data: {
          error: {
            code: "FORBIDDEN",
            message: "Chỉ người tạo mới có thể chuyển việc.",
          },
        },
      });
      const parsed = parseApiError(forbiddenErr);
      expect(parsed.isForbidden).toBe(true);
      expect(parsed.message).toBe("Chỉ người tạo mới có thể chuyển việc.");

      const defaultForbidden = createAxiosError({ status: 403 });
      expect(parseApiError(defaultForbidden).message).toContain(
        "không có quyền",
      );
    });

    it("handles 404 Not Found", () => {
      const notFoundErr = createAxiosError({
        status: 404,
        data: {
          error: { code: "TASK_NOT_FOUND", message: "Công việc đã bị xóa." },
        },
      });
      const parsed = parseApiError(notFoundErr);
      expect(parsed.isNotFound).toBe(true);
      expect(parsed.message).toBe("Công việc đã bị xóa.");

      const defaultNotFound = createAxiosError({ status: 404 });
      expect(parseApiError(defaultNotFound).message).toContain(
        "không còn tồn tại hoặc đã bị xóa",
      );
    });

    it("handles 409 Conflict (revision conflict)", () => {
      const conflictErr = createAxiosError({
        status: 409,
        data: {
          error: {
            code: "TASK_CHANGED",
            message: "Người ấy vừa sửa việc này.",
          },
        },
      });
      const parsed = parseApiError(conflictErr);
      expect(parsed.isConflict).toBe(true);
      expect(parsed.message).toBe("Người ấy vừa sửa việc này.");
    });

    it("handles 422 / 400 Validation Error and extracts fieldErrors", () => {
      const valErr = createAxiosError({
        status: 422,
        data: {
          error: {
            code: "VALIDATION_ERROR",
            message: "Dữ liệu không hợp lệ.",
            details: [
              { path: ["title"], message: "Tiêu đề không được để trống" },
              { path: ["deadline"], message: "Ngày hạn không hợp lệ" },
            ],
          },
        },
      });
      const parsed = parseApiError(valErr);
      expect(parsed.isValidationError).toBe(true);
      expect(parsed.fieldErrors?.title).toBe("Tiêu đề không được để trống");
      expect(parsed.fieldErrors?.deadline).toBe("Ngày hạn không hợp lệ");
    });

    it("handles 429 Rate Limit with Retry-After and nudge limit", () => {
      const nudgeErr = createAxiosError({
        status: 429,
        data: { error: { code: "TASK_NUDGE_RATE_LIMIT" } },
      });
      const parsedNudge = parseApiError(nudgeErr);
      expect(parsedNudge.isRateLimited).toBe(true);
      expect(parsedNudge.message).toContain("1 lần mỗi giờ");

      const rateErr = createAxiosError({
        status: 429,
        headers: { "retry-after": "15" },
      });
      const parsedRate = parseApiError(rateErr);
      expect(parsedRate.isRateLimited).toBe(true);
      expect(parsedRate.retryAfterSeconds).toBe(15);
      expect(parsedRate.message).toContain("15 giây");
    });

    it("handles 500 Server Error safely without leaking internals", () => {
      const serverErr = createAxiosError({
        status: 500,
      });
      const msg = errorMessage(serverErr);
      expect(msg).toContain("Hệ thống đang gặp sự cố");
    });
  });
});
