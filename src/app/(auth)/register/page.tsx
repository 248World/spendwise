import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="font-serif text-2xl font-medium tracking-tight text-ink">Create your account</h1>
      <p className="mb-5 mt-1 text-sm text-mute">Your data stays private to you.</p>
      <RegisterForm />
      <p className="mt-5 text-center text-sm text-mute">
        Already registered? <Link href="/login" className="font-medium text-ink underline underline-offset-4 hover:no-underline">Sign in</Link>
      </p>
    </>
  );
}
