import Link from "next/link";
import { ForgotForm } from "@/components/auth/forgot-form";

export const metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="font-serif text-2xl font-medium tracking-tight text-ink">Reset your password</h1>
      <p className="mb-5 mt-1 text-sm text-mute">We will email you a link to choose a new one.</p>
      <ForgotForm />
      <p className="mt-5 text-center text-sm text-mute">
        <Link href="/login" className="font-medium text-ink underline underline-offset-4 hover:no-underline">Back to sign in</Link>
      </p>
    </>
  );
}
