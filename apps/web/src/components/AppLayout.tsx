import type { ReactNode } from "react";
import {
  BookOpen,
  Compass,
  HelpCircle,
  Home,
  Images,
  Layers,
  LogOut,
  PackageOpen,
  Plus,
  Sparkles,
  Upload,
  User,
} from "lucide-react";
import { useAuth } from "../auth/auth-context";
import type { StartWithOption } from "../lib/course-format";
import { useRouter } from "../lib/router-utils";

interface AppLayoutProps {
  children: ReactNode;
  onOpenNewCourse: (startWith: StartWithOption) => void;
}

export function AppLayout({ children, onOpenNewCourse }: AppLayoutProps) {
  const { user, logout } = useAuth();
  const { pathname, navigate } = useRouter();
  const isHomeActive = pathname === "/";
  const isMediaActive = pathname === "/media";

  const disabledNavItems = [
    { label: "All courses", icon: BookOpen },
    { label: "Samples", icon: Sparkles },
    { label: "Import", icon: Upload },
    { label: "Open package", icon: PackageOpen },
  ] as const;

  const disabledFooterItems = [
    { label: "Guide me", icon: Compass },
    { label: "Help", icon: HelpCircle },
  ] as const;

  return (
    <div className="min-h-screen bg-bg text-ink font-sans flex">
      <aside className="w-sidebar-collapsed lg:w-sidebar shrink-0 bg-sidebar text-sidebar-ink border-r border-sidebar-border flex flex-col justify-between">
        <div className="flex flex-col gap-4 p-2 lg:p-4">
          <a
            href="/"
            onClick={(event) => {
              event.preventDefault();
              navigate("/");
            }}
            aria-label="CertKraft Authoring Tool"
            className="flex items-center justify-center lg:justify-start gap-3 px-1 py-1 rounded-control"
          >
            <div className="h-control w-control rounded-control bg-accent text-sidebar-ink flex items-center justify-center shrink-0">
              <Layers size={16} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <span className="hidden lg:inline text-small font-semibold text-sidebar-ink truncate">
              CertKraft Authoring Tool
            </span>
          </a>

          <button
            type="button"
            onClick={() => {
              onOpenNewCourse("content");
            }}
            aria-label="New course"
            className="w-full h-control rounded-control bg-accent hover:bg-accent-hover text-sidebar-ink px-3 text-small font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden lg:inline">New course</span>
          </button>

          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            <a
              href="/"
              onClick={(event) => {
                event.preventDefault();
                navigate("/");
              }}
              aria-current={isHomeActive ? "page" : undefined}
              className={`h-control rounded-control px-3 text-small font-medium inline-flex items-center justify-center lg:justify-start gap-3 ${
                isHomeActive
                  ? "bg-sidebar-raised text-sidebar-ink"
                  : "text-sidebar-muted hover:bg-sidebar-raised hover:text-sidebar-ink"
              }`}
            >
              <Home size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Home</span>
            </a>

            <a
              href="/media"
              onClick={(event) => {
                event.preventDefault();
                navigate("/media");
              }}
              aria-current={isMediaActive ? "page" : undefined}
              className={`h-control rounded-control px-3 text-small font-medium inline-flex items-center justify-center lg:justify-start gap-3 ${
                isMediaActive
                  ? "bg-sidebar-raised text-sidebar-ink"
                  : "text-sidebar-muted hover:bg-sidebar-raised hover:text-sidebar-ink"
              }`}
            >
              <Images size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Media</span>
            </a>

            {disabledNavItems.map(({ label, icon: Icon }) => (
              <button
                key={label}
                type="button"
                aria-disabled="true"
                title="Coming soon"
                onClick={(event) => {
                  event.preventDefault();
                }}
                className="h-control rounded-control px-3 text-small font-medium text-sidebar-muted opacity-60 cursor-not-allowed inline-flex items-center justify-center lg:justify-start gap-3"
              >
                <Icon size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">{label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="border-t border-sidebar-border p-2 lg:p-4 flex flex-col gap-1">
          {disabledFooterItems.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              aria-disabled="true"
              title="Coming soon"
              onClick={(event) => {
                event.preventDefault();
              }}
              className="h-control rounded-control px-3 text-small font-medium text-sidebar-muted opacity-60 cursor-not-allowed inline-flex items-center justify-center lg:justify-start gap-3"
            >
              <Icon size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">{label}</span>
            </button>
          ))}

          <div
            title={user?.name ?? ""}
            className="h-control px-3 text-small text-sidebar-ink inline-flex items-center justify-center lg:justify-start gap-3 border-t border-sidebar-border mt-1 pt-2"
          >
            <User size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline truncate">{user?.name ?? ""}</span>
          </div>

          <button
            type="button"
            aria-label="Logout"
            onClick={() => {
              void logout().then(() => {
                navigate("/login", { replace: true });
              });
            }}
            className="h-control rounded-control px-3 text-small font-medium text-sidebar-muted hover:bg-sidebar-raised hover:text-sidebar-ink inline-flex items-center justify-center lg:justify-start gap-3 cursor-pointer"
          >
            <LogOut size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">Logout</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
