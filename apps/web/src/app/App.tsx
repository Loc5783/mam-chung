import { lazy, Suspense, useLayoutEffect } from "react";
import {
  Link,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  CheckSquare,
  Dumbbell,
  LayoutDashboard,
  Settings,
  Wallet,
} from "lucide-react";
import { Card, Skeleton, Toast } from "../components/ui";
import { BrandMark } from "../components/ui/BrandMark";
import { FlipClock } from "../components/clock/FlipClock";
import { Starfield } from "../components/fun/Starfield";
import { play } from "../lib/fun";
import { PageBoundary, RouteFocus } from "../components/ui/PageBoundary";
import { AuthBootstrap, AuthGate } from "../features/auth/AuthGate";
import { AuthPage } from "../features/auth/AuthPage";
import { PwaStatus } from "../features/pwa/PwaStatus";
import { leave, useEntrance, useIndicator } from "../lib/motion";
const HomePage = lazy(() => import("../features/home/HomePage"));
const LedgerPage = lazy(() => import("../features/ledger/LedgerPage"));
const TrainingPage = lazy(() => import("../features/training/TrainingPage"));
const TodosPage = lazy(() => import("../features/todos/TodosPage"));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage"));
const navigation = [
  { to: "/", label: "Tổng quan", icon: LayoutDashboard },
  { to: "/finance", label: "Chi tiêu", icon: Wallet },
  { to: "/fitness", label: "Tập luyện", icon: Dumbbell },
  { to: "/tasks", label: "Việc", rest: " cần làm", icon: CheckSquare },
  { to: "/settings", label: "Cài đặt", icon: Settings },
];
function Layout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const nav = useIndicator<HTMLElement>(".active");
  const main = useEntrance<HTMLElement>();
  // On the root element so dialogs, drawn outside the layout, match the page.
  useLayoutEffect(() => {
    document.documentElement.dataset.section = pathname.slice(1) || "home";
  }, [pathname]);
  return (
    <div className="layout">
      <Starfield />
      <aside className="sidebar">
        <div>
          <Link className="brand" to="/" aria-label="Mầm Chung">
            <BrandMark />
            <span>
              Mầm Chung
              <small className="brand-tagline">Cùng lớn mỗi ngày ✨</small>
            </span>
          </Link>
          <nav ref={nav} className="slider" aria-label="Điều hướng chính">
            {navigation.map(({ to, label, rest, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end
                onClick={(event) => {
                  // New tabs, and the open page itself, work as before.
                  if (
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey ||
                    to === pathname
                  )
                    return;
                  event.preventDefault();
                  play("click");
                  leave(() => navigate(to));
                }}
              >
                <Icon size={20} aria-hidden="true" />
                <span>
                  {label}
                  {rest && <span className="wide-only">{rest}</span>}
                </span>
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="tip">
          <b>✨ Mẹo nhỏ</b>
          Chạm vào <b>Bé Mầm</b> ở giữa vòng tròn để xem biểu cảm vui nhộn nhé!
        </div>
      </aside>
      <FlipClock />
      <main ref={main} id="main-content" tabIndex={-1}>
        <PageBoundary key={pathname}>
          <Suspense fallback={<Skeleton />}>
            <Outlet />
          </Suspense>
        </PageBoundary>
      </main>
    </div>
  );
}
function NotFound() {
  return (
    <Card>
      <h1>Không tìm thấy trang</h1>
      <Link className="text-link" to="/">
        Về tổng quan
      </Link>
    </Card>
  );
}
export function App() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Đến nội dung chính
      </a>
      <RouteFocus />
      <PwaStatus />
      <AuthBootstrap />
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/register" element={<AuthPage registerMode />} />
        <Route element={<AuthGate />}>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="/finance" element={<LedgerPage />} />
            <Route path="/fitness" element={<TrainingPage />} />
            <Route path="/tasks" element={<TodosPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
      <Toast />
    </>
  );
}
