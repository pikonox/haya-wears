import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/LoginForm";
import { getAdminSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };
export const instant = false;

async function RedirectIfLoggedIn() {
  if (await getAdminSession()) redirect("/admin");
  return null;
}

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold">Store admin</h1>
        <p className="mt-1 text-ink-soft">Log in to manage orders, products and content.</p>
        <div className="mt-6 rounded-2xl border border-line bg-white p-5 sm:p-6">
          <LoginForm />
        </div>
        <Suspense fallback={null}>
          <RedirectIfLoggedIn />
        </Suspense>
      </div>
    </main>
  );
}
