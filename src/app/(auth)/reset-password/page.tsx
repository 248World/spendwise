import { ResetForm } from "@/components/auth/reset-form";

export const metadata = { title: "New password" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="font-serif text-2xl font-medium tracking-tight text-ink">Choose a new password</h1>
      <p className="mb-5 mt-1 text-sm text-mute">You will be signed in after saving.</p>
      <ResetForm />
    </>
  );
}
