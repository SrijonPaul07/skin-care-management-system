"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard } from "@/components/AuthCard";
import { Alert, Button, SelectField, TextField } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError, errorMessage } from "@/lib/api";
import { type RegistrationField, validateRegistration } from "@/lib/validation";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [values, setValues] = useState({
    full_name: "",
    email: "",
    password: "",
    confirm: "",
    date_of_birth: "",
    gender: "",
    phone: "",
  });
  const [errors, setErrors] = useState<Partial<Record<RegistrationField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = validateRegistration(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      await register({
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        password: values.password,
        date_of_birth: values.date_of_birth || null,
        gender: values.gender || null,
        phone: values.phone.trim() || null,
      });
      router.replace("/quiz?welcome=1");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors(/phone/i.test(err.message) ? { phone: err.message } : { email: err.message });
      }
      else setFormError(errorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <AuthCard
      tab="register"
      title="Create your account"
      subtitle={
        <>
          Then take the 1-minute skin quiz. Already registered?{" "}
          <Link href="/login" className="font-semibold text-blush-800 underline underline-offset-2">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert>{formError}</Alert>}
        <TextField label="Full name" autoComplete="name" value={values.full_name} onChange={set("full_name")} error={errors.full_name} required />
        <TextField label="Email" type="email" autoComplete="email" value={values.email} onChange={set("email")} error={errors.email} required />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          value={values.password}
          onChange={set("password")}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number"
          required
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={values.confirm}
          onChange={set("confirm")}
          error={errors.confirm}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Date of birth"
            type="date"
            value={values.date_of_birth}
            onChange={set("date_of_birth")}
            error={errors.date_of_birth}
          />
          <SelectField label="Gender" value={values.gender} onChange={set("gender")}>
            <option value="">Prefer not to say</option>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
            <option value="OTHER">Other</option>
          </SelectField>
        </div>
        <TextField
          label="Phone (optional)"
          type="tel"
          autoComplete="tel"
          value={values.phone}
          onChange={set("phone")}
          error={errors.phone}
          hint="You can log in with this number too"
        />
        <Button type="submit" loading={submitting} className="w-full">
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
