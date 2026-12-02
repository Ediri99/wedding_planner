import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="container-page max-w-md py-16">
      <h1 className="mb-6" style={{ fontSize: "var(--text-h3)" }}>
        Staff sign in
      </h1>
      <LoginForm />
    </div>
  );
}
