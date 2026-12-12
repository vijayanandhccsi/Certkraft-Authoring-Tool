import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { formatZodError } from "../schemas/validation.js";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  void _next;
  if (err instanceof ZodError) {
    res.status(400).json(formatZodError(err, "Please check your input."));
    return;
  }

  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ error: "Invalid JSON request body." });
    return;
  }

  console.error("Unhandled API error:", err);
  res.status(500).json({ error: "Internal server error." });
}
