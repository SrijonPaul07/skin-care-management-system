import { todayISO } from "./format";

export type RegistrationField = "full_name" | "email" | "password" | "confirm" | "date_of_birth" | "phone";

/** Same pattern as the API: digits, spaces and dashes, optional leading +. */
export const PHONE_PATTERN = /^\+?[0-9][0-9 -]{6,18}$/;

/** Same rules as the API, checked here first for quick feedback. */
export function validateRegistration(
  v: Record<Exclude<RegistrationField, "phone">, string> & { phone?: string },
): Partial<Record<RegistrationField, string>> {
  const errors: Partial<Record<RegistrationField, string>> = {};
  if (v.full_name.trim().length < 2) errors.full_name = "Enter your full name";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim())) errors.email = "Enter a valid email address";
  if (v.password.length < 8) errors.password = "Use at least 8 characters";
  else if (!/[A-Za-z]/.test(v.password) || !/[0-9]/.test(v.password))
    errors.password = "Use at least one letter and one number";
  if (v.confirm !== v.password) errors.confirm = "Passwords do not match";
  if (v.date_of_birth && v.date_of_birth >= todayISO()) errors.date_of_birth = "Date of birth must be in the past";
  if (v.phone?.trim() && !PHONE_PATTERN.test(v.phone.trim())) errors.phone = "Enter a valid phone number";
  return errors;
}
