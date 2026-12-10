import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Sign in · SpendWise" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Welcome back</h1>
      <p className="mb-5 mt-1 text-sm text-slate-500">Sign in to see your money.</p>
      <LoginForm />
      <p className="mt-5 text-center text-sm text-slate-600">
        New here? <Link href="/register" className="font-medium text-emerald-700 hover:underline">Create an account</Link>
      </p>
    </>
  );
}
