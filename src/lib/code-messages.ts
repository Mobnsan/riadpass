import type { CheckCodeResult } from "./email-codes";

export const CODE_ERRORS: Record<Exclude<CheckCodeResult, "ok">, string> = {
  wrong: "That code isn't right. Check the latest email from RiadPass.",
  expired: "That code has expired. Send yourself a new one.",
  locked: "Too many wrong tries. Send yourself a new code.",
  missing: "There's no active code. Send yourself a new one.",
};

export const BAD_FORMAT = "Enter the 6 digits from the email.";
export const TOO_MANY = "Too many tries. Wait a few minutes and try again.";
