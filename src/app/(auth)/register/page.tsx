import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata = { title: "Create account · SpendWise" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Create your account</h1>
      <p className="mb-5 mt-1 text-sm text-slate-500">Your data stays private to you.</p>
      <RegisterForm />
      <p className="mt-5 text-center text-sm text-slate-600">
        Already registered? <Link href="/login" className="font-medium text-emerald-700 hover:underline">Sign in</Link>
      </p>
    </>
  );
}
