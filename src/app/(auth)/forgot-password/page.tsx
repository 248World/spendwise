import Link from "next/link";
import { ForgotForm } from "@/components/auth/forgot-form";

export const metadata = { title: "Reset password · SpendWise" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Reset your password</h1>
      <p className="mb-5 mt-1 text-sm text-slate-500">We will email you a link to choose a new one.</p>
      <ForgotForm />
      <p className="mt-5 text-center text-sm text-slate-600">
        <Link href="/login" className="font-medium text-emerald-700 hover:underline">Back to sign in</Link>
      </p>
    </>
  );
}
