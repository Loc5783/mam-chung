import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, Navigate } from "react-router-dom";
import { Sprout } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, Card } from "../../components/ui";
import { useUiStore } from "../../app/store";
import { useAuthStore } from "./store";
import {
  apiClient,
  errorMessage,
  setSession,
  SessionResponse,
} from "../../lib/apiClient";
const password = z
  .string()
  .min(8, "Mật khẩu cần ít nhất 8 ký tự.")
  .regex(/(?=.*[A-Za-z])(?=.*\d)/, "Mật khẩu cần có chữ và số.")
  .refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    "Mật khẩu không được vượt quá 72 byte.",
  );
const loginSchema = z.object({
  name: z.string().optional(),
  email: z.string().trim().email("Vui lòng nhập email hợp lệ."),
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
});
const registerSchema = loginSchema.extend({
  name: z
    .string()
    .trim()
    .min(2, "Tên cần ít nhất 2 ký tự.")
    .max(100, "Tên không được vượt quá 100 ký tự."),
  password,
});
type Values = z.infer<typeof loginSchema>;
export function AuthPage({ registerMode = false }: { registerMode?: boolean }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(registerMode ? registerSchema : loginSchema),
  });
  const [error, setError] = useState("");
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const notify = useUiStore((s) => s.notify);

  useEffect(() => {
    let active = true;
    if (registerMode) {
      apiClient
        .get<{ open: boolean }>("/auth/registration-status")
        .then((res) => {
          if (active && typeof res.data?.open === "boolean") {
            setRegistrationOpen(res.data.open);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [registerMode]);
  const navigate = useNavigate();
  const location = useLocation();
  const status = useAuthStore((s) => s.status);
  const destination =
    typeof location.state?.from === "string" &&
    location.state.from.startsWith("/") &&
    !location.state.from.startsWith("//") &&
    !location.state.from.includes("\\")
      ? location.state.from
      : "/";
  if (status === "loading") return null;
  if (status === "authenticated") return <Navigate to={destination} replace />;
  const submit = async (values: Values) => {
    setError("");
    try {
      const { data } = await apiClient.post<SessionResponse>(
        registerMode ? "/auth/register" : "/auth/login",
        registerMode
          ? {
              name: values.name,
              email: values.email,
              password: values.password,
            }
          : { email: values.email, password: values.password },
      );
      setSession(data);
      notify(registerMode ? "Đã tạo tài khoản." : "Đã đăng nhập.");
      navigate(destination, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    }
  };
  return (
    <main id="main-content" tabIndex={-1} className="auth">
      <p className="brand">
        <Sprout size={28} aria-hidden="true" /> Mầm Chung
      </p>
      <Card>
        <h1>{registerMode ? "Tạo tài khoản" : "Đăng nhập"}</h1>
        <form className="form" onSubmit={handleSubmit(submit)} noValidate>
          {registerMode && !registrationOpen && (
            <div role="alert" className="error-box">
              Hiện chưa mở đăng ký. Đặt REGISTRATION_OPEN=true trên máy chủ để
              tạo tài khoản.
            </div>
          )}
          {registerMode && (
            <label>
              Họ và tên
              <input
                autoComplete="name"
                placeholder="Tên của bạn"
                disabled={isSubmitting || (registerMode && !registrationOpen)}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "auth-name-error" : undefined}
                {...register("name")}
              />
              {errors.name && (
                <span id="auth-name-error" className="field-error" role="alert">
                  {errors.name.message}
                </span>
              )}
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              placeholder="ban@example.com"
              disabled={isSubmitting || (registerMode && !registrationOpen)}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "auth-email-error" : undefined}
              {...register("email")}
            />
            {errors.email && (
              <span id="auth-email-error" className="field-error" role="alert">
                {errors.email.message}
              </span>
            )}
          </label>
          <label>
            Mật khẩu
            <input
              type="password"
              autoComplete={registerMode ? "new-password" : "current-password"}
              placeholder={
                registerMode
                  ? "Ít nhất 8 ký tự, có chữ và số"
                  : "Nhập mật khẩu của bạn"
              }
              disabled={isSubmitting || (registerMode && !registrationOpen)}
              aria-invalid={!!errors.password}
              aria-describedby={
                errors.password ? "auth-password-error" : undefined
              }
              {...register("password")}
            />
            {errors.password && (
              <span
                id="auth-password-error"
                className="field-error"
                role="alert"
              >
                {errors.password.message}
              </span>
            )}
          </label>
          {error && (
            <div className="error-box" role="alert">
              {error}
            </div>
          )}
          <Button
            type="submit"
            disabled={isSubmitting || (registerMode && !registrationOpen)}
          >
            {isSubmitting
              ? "Đang xử lý…"
              : registerMode
                ? "Tạo tài khoản"
                : "Đăng nhập"}
          </Button>
        </form>
        <p>
          {registerMode ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
          <Link
            className="text-link"
            to={registerMode ? "/login" : "/register"}
            state={{ from: destination }}
          >
            {registerMode ? "Đăng nhập" : "Đăng ký ngay"}
          </Link>
        </p>
        {!registerMode && (
          <p className="muted">
            Quên mật khẩu? Xem cách đặt lại trong README của dự án.
          </p>
        )}
      </Card>
    </main>
  );
}
