import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";

// Glowwy has no email service, so a forgotten password is reset by the clinic:
// an admin creates a temporary password (Admin → Users → Reset password).
export default function ForgotPasswordPage() {
  return (
    <AuthCard title="Forgot your password?" subtitle="No problem. The Glowwy team can reset it for you.">
      <ol className="space-y-4">
        {[
          "Contact the clinic at the front desk or by phone, and give the email or phone number of your account.",
          "The team checks it is you and gives you a temporary password.",
          "Log in with the temporary password, then choose a new one.",
        ].map((text, i) => (
          <li key={i} className="flex gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blush-100 font-display text-blush-800">
              {i + 1}
            </span>
            <p className="pt-1 text-cream-800">{text}</p>
          </li>
        ))}
      </ol>
      <Link
        href="/login"
        className="mt-8 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-blush-700 px-5 text-sm font-semibold text-white hover:bg-blush-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blush-600"
      >
        Back to log in
      </Link>
    </AuthCard>
  );
}
