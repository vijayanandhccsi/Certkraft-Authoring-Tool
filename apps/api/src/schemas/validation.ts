import type { ZodError } from "zod";

export interface ValidationErrorBody {
  error: string;
  fields?: Record<string, string>;
}

export function formatZodError(
  error: ZodError,
  fallbackMessage = "Please check the highlighted fields.",
): ValidationErrorBody {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    if (!(key in fields)) {
      fields[key] = issue.message;
    }
  }

  const firstIssue = error.issues[0];
  const message = firstIssue?.message ?? fallbackMessage;

  return Object.keys(fields).length > 0 ? { error: message, fields } : { error: fallbackMessage };
}
