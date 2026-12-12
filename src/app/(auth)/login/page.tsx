import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="font-serif text-2xl font-medium tracking-tight text-ink">Welcome back</h1>
      <p className="mb-5 mt-1 text-sm text-mute">Sign in to see your money.</p>
      <LoginForm />
      <p className="mt-5 text-center text-sm text-mute">
        New here? <Link href="/register" className="font-medium text-ink underline underline-offset-4 hover:no-underline">Create an account</Link>
      </p>
    </>
  );
}
