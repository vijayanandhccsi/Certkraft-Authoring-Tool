import { createContext, useContext } from "react";

export interface NavigateOptions {
  replace?: boolean;
}

export interface RouterContextValue {
  pathname: string;
  search: string;
  navigate: (to: string, options?: NavigateOptions) => void;
}

export const RouterContext = createContext<RouterContextValue | null>(null);

export function isSafeInAppPath(candidate: string | null): candidate is string {
  if (!candidate) {
    return false;
  }
  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return false;
  }
  if (candidate.includes("\\")) {
    return false;
  }
  for (let i = 0; i < candidate.length; i += 1) {
    if (candidate.charCodeAt(i) < 32) {
      return false;
    }
  }
  try {
    const parsed = new URL(candidate, window.location.origin);
    if (parsed.origin !== window.location.origin) {
      return false;
    }
    if (parsed.pathname === "/login") {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function getSafeNextPath(search: string): string {
  const params = new URLSearchParams(search);
  const candidate = params.get("next");
  if (!isSafeInAppPath(candidate)) {
    return "/";
  }
  const parsed = new URL(candidate, window.location.origin);
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error("useRouter must be used inside RouterProvider");
  }
  return ctx;
}
