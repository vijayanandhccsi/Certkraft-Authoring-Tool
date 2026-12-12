import type { ReactNode } from "react";
import { render, type RenderResult } from "@testing-library/react";
import { App } from "../App";
import { AuthProvider } from "../auth/AuthContext";
import { RouterProvider } from "../lib/router";

export function renderWithProviders(ui: ReactNode, path = "/"): RenderResult {
  window.history.replaceState({}, "", path);
  window.localStorage.clear();
  return render(
    <RouterProvider>
      <AuthProvider>{ui}</AuthProvider>
    </RouterProvider>,
  );
}

export function renderAppAt(path: string): RenderResult {
  window.history.replaceState({}, "", path);
  window.localStorage.clear();
  return render(<App />);
}
