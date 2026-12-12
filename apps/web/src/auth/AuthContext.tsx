import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AuthContext, type AuthStatus, type AuthUser } from "./auth-context";

function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    typeof obj.email === "string" &&
    typeof obj.name === "string" &&
    (obj.role === "admin" || obj.role === "author")
  );
}

async function extractErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null) {
      const record = data as Record<string, unknown>;
      if (typeof record.error === "string" && record.error.length > 0) {
        return record.error;
      }
    }
  } catch {
    // Ignore non-JSON error body
  }
  return fallback;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let active = true;

    async function loadCurrentUser() {
      try {
        const response = await fetch("/api/auth/me", {
          credentials: "include",
        });
        if (!active) {
          return;
        }
        if (response.ok) {
          const data: unknown = await response.json();
          if (active && isAuthUser(data)) {
            setUser(data);
            setStatus("authenticated");
            return;
          }
        }
        setUser(null);
        setStatus("unauthenticated");
      } catch {
        if (active) {
          setUser(null);
          setStatus("unauthenticated");
        }
      }
    }

    void loadCurrentUser();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const message = await extractErrorMessage(response, "Invalid email or password");
      throw new Error(message);
    }

    const data: unknown = await response.json();
    if (!isAuthUser(data)) {
      throw new Error("Unexpected response from server");
    }

    setUser(data);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setUser(null);
      setStatus("unauthenticated");
    }
  }, []);

  return (
    <AuthContext.Provider value={{ status, user, login, logout }}>{children}</AuthContext.Provider>
  );
}
