import { useCallback, useEffect, useState, type ReactNode } from "react";
import { RouterContext, type NavigateOptions } from "./router-utils";

export function RouterProvider({ children }: { children: ReactNode }) {
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
  }));

  useEffect(() => {
    const handlePopState = () => {
      setLocationState({
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  const navigate = useCallback((to: string, options?: NavigateOptions) => {
    const targetUrl = new URL(to, window.location.origin);
    const nextPath = targetUrl.pathname;
    const nextSearch = targetUrl.search;

    if (window.location.pathname === nextPath && window.location.search === nextSearch) {
      return;
    }

    if (options?.replace) {
      window.history.replaceState({}, "", `${nextPath}${nextSearch}`);
    } else {
      window.history.pushState({}, "", `${nextPath}${nextSearch}`);
    }

    setLocationState({
      pathname: nextPath,
      search: nextSearch,
    });
  }, []);

  return (
    <RouterContext.Provider
      value={{
        pathname: locationState.pathname,
        search: locationState.search,
        navigate,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
}
