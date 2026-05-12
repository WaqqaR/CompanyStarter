import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { currentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  const safeCallback =
    callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")
      ? callbackUrl
      : "/dashboard";

  if (await currentUser()) redirect(safeCallback);

  // In development, prefill the seeded demo account so you don't keep typing it.
  const isDev = process.env.NODE_ENV !== "production";
  const prefillEmail = isDev ? "demo@companystarter.test" : "";
  const prefillPassword = isDev ? "password123" : "";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Welcome back</CardTitle>
        <CardDescription>Sign in to your CompanyStarter account.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <LoginForm
          callbackUrl={safeCallback}
          prefillEmail={prefillEmail}
          prefillPassword={prefillPassword}
        />
        <p className="text-center text-sm text-slate-500">
          New here?{" "}
          <Link href="/register" className="font-medium text-brand-600 hover:underline">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
