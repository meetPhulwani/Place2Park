import type { Request, Response, NextFunction } from "express";
import type { ZodIssue, ZodSchema } from "zod";

/** Maps Zod issues to API messages. Never echoes request field values. */
export function validationMessage(issue: ZodIssue | undefined): string {
  if (!issue) return "Invalid input.";
  if (issue.code === "unrecognized_keys") {
    return "Some registration details are not supported. Please update the app and try again.";
  }
  if (issue.message?.trim()) return issue.message.trim();
  return "Invalid input.";
}

/** Validates req.body against a Zod schema; replaces body with parsed data. */
export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const first = result.error.issues[0];
      if (process.env.NODE_ENV !== "production") {
        console.warn("[place2park] validation", {
          path: first?.path?.join(".") ?? "",
          code: first?.code ?? null,
          message: first?.message ?? null,
        });
      }
      res.status(400).json({
        success: false,
        message: validationMessage(first),
        errors: result.error.flatten().fieldErrors,
      });
      return;
    }
    req.body = result.data;
    next();
  };
}
