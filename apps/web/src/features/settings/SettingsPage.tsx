import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Trash2 } from "lucide-react";
import {
  apiClient,
  clearSession,
  errorMessage,
  getSessionEpoch,
} from "../../lib/apiClient";
import { useAuthStore, Profile } from "../auth/store";
import { useUiStore } from "../../app/store";
import { Button, Card, PageHeader, Skeleton } from "../../components/ui";
import { Modal } from "../../components/ui/Modal";
import { useSound } from "../../lib/fun";
import { motionOn, setMotion } from "../../lib/motion";
const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Tên cần ít nhất 2 ký tự.")
    .max(100, "Tên quá dài."),
  timezone: z.string().min(1, "Vui lòng chọn múi giờ."),
});
const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại."),
    newPassword: z
      .string()
      .min(8, "Mật khẩu cần ít nhất 8 ký tự.")
      .regex(/(?=.*[A-Za-z])(?=.*\d)/, "Mật khẩu cần có chữ và số.")
      .refine(
        (v) => new TextEncoder().encode(v).length <= 72,
        "Mật khẩu không được vượt quá 72 byte.",
      ),
    confirmation: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmation, {
    path: ["confirmation"],
    message: "Mật khẩu nhập lại chưa khớp.",
  });
type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof passwordSchema>;
function ProfileForm({ user }: { user: Profile }) {
  const local = useAuthStore((s) => s.local);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user.name,
      timezone: user.timezone,
    },
  });
  const client = useQueryClient();
  const notify = useUiStore((s) => s.notify);
  const mutation = useMutation({
    mutationFn: async (values: ProfileValues) =>
      (await apiClient.put<Profile>("/users/me", values)).data,
    onMutate: () => ({ epoch: getSessionEpoch(), id: user.id }),
    onSuccess: async (data, _v, context) => {
      if (
        context?.epoch !== getSessionEpoch() ||
        context.id !== useAuthStore.getState().user?.id
      )
        return;
      useAuthStore.getState().updateUser(data);
      client.setQueryData(["profile", user.id], data);
      // Every figure is grouped by the account timezone.
      if (data.timezone !== user.timezone) await client.invalidateQueries();
      notify("Đã cập nhật hồ sơ.");
    },
  });
  return (
    <form
      className="form"
      onSubmit={handleSubmit((v) => mutation.mutate(v))}
      noValidate
    >
      <label>
        Họ và tên
        <input
          {...register("name")}
          autoComplete="name"
          disabled={mutation.isPending}
        />
        {errors.name && (
          <span className="field-error" role="alert">
            {errors.name.message}
          </span>
        )}
      </label>
      {!local && (
        <label>
          Email
          <input value={user.email} readOnly aria-readonly="true" />
          <small>Email được dùng để đăng nhập.</small>
        </label>
      )}
      <label>
        Múi giờ
        <select {...register("timezone")} disabled={mutation.isPending}>
          {![
            "Asia/Ho_Chi_Minh",
            "Asia/Bangkok",
            "Asia/Tokyo",
            "Europe/London",
            "America/New_York",
            "UTC",
          ].includes(user.timezone) && (
            <option value={user.timezone}>{user.timezone}</option>
          )}
          <option value="Asia/Ho_Chi_Minh">Việt Nam (UTC+7)</option>
          <option value="Asia/Bangkok">Bangkok (UTC+7)</option>
          <option value="Asia/Tokyo">Tokyo (UTC+9)</option>
          <option value="Europe/London">London</option>
          <option value="America/New_York">New York</option>
          <option value="UTC">UTC</option>
        </select>
      </label>
      {mutation.error && (
        <div className="error-box" role="alert">
          {errorMessage(mutation.error)}
        </div>
      )}
      <Button type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? "Đang lưu…" : "Lưu thay đổi"}
      </Button>
    </form>
  );
}

function MotionCard() {
  const [on, setOn] = useState(motionOn);
  const [sound, setSound] = useSound();
  return (
    <Card>
      <h2>Hiệu ứng và âm thanh</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => {
            setMotion(e.target.checked);
            setOn(e.target.checked);
          }}
        />
        Hiệu ứng chuyển động
      </label>
      <p className="muted">
        Chữ, nút và biểu đồ chạy vào khi mở trang, sao lấp lánh, pháo giấy bắn
        khi xong việc. Tắt nếu bạn muốn web đứng yên.
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={sound}
          onChange={(e) => setSound(e.target.checked)}
        />
        Âm thanh vui nhộn
      </label>
      <p className="muted">
        Tiếng "pop" khi tick việc, tiếng chuông khi gắn sao, nhạc vui khi xong
        hết việc.
      </p>
    </Card>
  );
}
export default function SettingsPage() {
  const local = useAuthStore((s) => s.local);
  const user = useAuthStore((s) => s.user)!;
  const client = useQueryClient();
  const notify = useUiStore((s) => s.notify);
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const closeDelete = useCallback(() => {
    setDeleting(false);
    setPassword("");
  }, []);
  const profile = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => (await apiClient.get<Profile>("/users/me")).data,
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });
  const finish = (message: string) => {
    clearSession();
    client.clear();
    notify(message);
    navigate("/login", { replace: true });
  };
  const change = useMutation({
    mutationFn: async (v: PasswordValues) => {
      await apiClient.post("/auth/change-password", {
        currentPassword: v.currentPassword,
        newPassword: v.newPassword,
      });
    },
    onSuccess: () =>
      finish("Đã đổi mật khẩu và đăng xuất mọi phiên. Vui lòng đăng nhập lại."),
  });
  const remove = useMutation({
    mutationFn: async () => {
      await apiClient.delete("/users/me", { data: { password } });
    },
    onSuccess: () => finish("Đã xóa tài khoản."),
  });
  const logout = async () => {
    setLogoutPending(true);
    setLogoutError("");
    try {
      await apiClient.post("/auth/logout");
      finish("Đã đăng xuất.");
    } catch (error) {
      setLogoutError(errorMessage(error));
    } finally {
      setLogoutPending(false);
    }
  };
  return (
    <div className="page">
      <PageHeader
        title="Cài đặt"
        subtitle="Tùy chỉnh Mầm Chung theo ý bạn ⚙️"
      />
      <div className="columns">
        <Card>
          <h2>Thông tin của bạn</h2>
          {profile.isPending ? (
            <Skeleton />
          ) : profile.isError ? (
            <div className="stack">
              <p role="alert">{errorMessage(profile.error)}</p>
              <Button onClick={() => void profile.refetch()}>Thử lại</Button>
            </div>
          ) : (
            <ProfileForm user={profile.data} />
          )}
        </Card>
        <MotionCard />
        {!local && (
          <div className="stack">
            <Card>
              <h2>Đổi mật khẩu</h2>
              <p className="muted">
                Sau khi đổi mật khẩu, bạn cần đăng nhập lại trên mọi thiết bị.
              </p>
              <form
                className="form"
                onSubmit={handleSubmit((v) => change.mutate(v))}
                noValidate
              >
                <label>
                  Mật khẩu hiện tại
                  <input
                    type="password"
                    autoComplete="current-password"
                    {...register("currentPassword")}
                    disabled={change.isPending}
                  />
                  {errors.currentPassword && (
                    <span className="field-error" role="alert">
                      {errors.currentPassword.message}
                    </span>
                  )}
                </label>
                <label>
                  Mật khẩu mới
                  <input
                    type="password"
                    autoComplete="new-password"
                    {...register("newPassword")}
                    disabled={change.isPending}
                  />
                  {errors.newPassword && (
                    <span className="field-error" role="alert">
                      {errors.newPassword.message}
                    </span>
                  )}
                </label>
                <label>
                  Nhập lại mật khẩu mới
                  <input
                    type="password"
                    autoComplete="new-password"
                    {...register("confirmation")}
                    disabled={change.isPending}
                  />
                  {errors.confirmation && (
                    <span className="field-error" role="alert">
                      {errors.confirmation.message}
                    </span>
                  )}
                </label>
                {change.error && (
                  <div className="error-box" role="alert">
                    {errorMessage(change.error)}
                  </div>
                )}
                <Button type="submit" disabled={change.isPending}>
                  {change.isPending ? "Đang xử lý…" : "Đổi mật khẩu"}
                </Button>
              </form>
            </Card>
            <Card>
              <h2>Phiên đăng nhập</h2>
              <p className="muted">Đăng xuất khỏi thiết bị đang sử dụng.</p>
              {logoutError && (
                <p className="field-error" role="alert">
                  {logoutError}
                </p>
              )}
              <Button
                variant="outline"
                onClick={() => void logout()}
                disabled={logoutPending}
              >
                <LogOut size={17} />
                {logoutPending ? "Đang đăng xuất…" : "Đăng xuất"}
              </Button>
            </Card>
            <Card>
              <h2>Xóa tài khoản</h2>
              <p className="muted">
                Tài khoản sẽ ngừng hoạt động và mọi phiên đăng nhập sẽ bị thu
                hồi. Bạn cần nhập mật khẩu để xác nhận.
              </p>
              <Button
                variant="danger"
                onClick={() => {
                  remove.reset();
                  setDeleting(true);
                }}
              >
                <Trash2 size={17} />
                Xóa tài khoản
              </Button>
            </Card>
          </div>
        )}
      </div>
      {deleting && (
        <Modal
          title="Bạn muốn xóa tài khoản?"
          onClose={closeDelete}
          busy={remove.isPending}
        >
          <p className="muted">
            Bạn sẽ không thể đăng nhập vào tài khoản này sau khi xóa.
          </p>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              if (password) remove.mutate();
            }}
          >
            <label>
              Mật khẩu xác nhận
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={remove.isPending}
              />
            </label>
            {remove.error && (
              <div className="error-box" role="alert">
                {errorMessage(remove.error)}
              </div>
            )}
            <div className="form-actions">
              <Button
                type="button"
                variant="outline"
                onClick={closeDelete}
                disabled={remove.isPending}
              >
                Giữ tài khoản
              </Button>
              <Button
                type="submit"
                variant="danger"
                disabled={!password || remove.isPending}
              >
                {remove.isPending ? "Đang xóa…" : "Xác nhận xóa"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
