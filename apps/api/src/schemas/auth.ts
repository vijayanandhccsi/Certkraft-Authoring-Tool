import { z } from "zod";

export const loginBodySchema = z.object({
  email: z
    .string({ error: "Email is required." })
    .trim()
    .min(1, "Email is required.")
    .transform((value) => value.toLowerCase()),
  password: z.string({ error: "Password is required." }).min(1, "Password is required."),
});

export type LoginBody = z.infer<typeof loginBodySchema>;
