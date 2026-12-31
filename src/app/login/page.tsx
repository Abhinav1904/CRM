"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/env";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState("");

  const forgot = async () => {
    setError(""); setInfo("");
    if (!supabaseConfigured) return setError("Supabase is not configured yet. Add your keys to .env.local.");
    if (!email) return setError("Type your email above first, then press Forgot password.");
    const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    if (error) return setError(error.message);
    setInfo("If that email is registered, a reset link is on its way.");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!supabaseConfigured) return setError("Supabase is not configured yet. Add your keys to .env.local.");
    setBusy(true);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setError(error.message);
    router.replace("/dashboard");
    router.refresh();
  };

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-neutral-950 p-10 text-white md:flex">
        <div className="flex items-center gap-2.5 font-mono text-sm font-bold uppercase tracking-[0.2em]">
          <span className="grid size-8 place-items-center rounded-md bg-emerald-500 font-sans text-lg font-bold normal-case tracking-normal text-black">θ</span>
          Theta<span className="font-normal text-emerald-500">/Publishers</span>
        </div>
        <p className="max-w-sm text-3xl font-semibold leading-tight tracking-tight">
          Every contact, follow-up and invoice in one place.
        </p>
      </div>
      <div className="flex items-center justify-center p-8">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
            <p className="mt-1 text-sm text-muted-foreground">Use the account your admin created for you.</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          {info && <p className="text-sm text-emerald-700">{info}</p>}
          <Button type="submit" className="h-9 w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
          <button type="button" onClick={forgot} className="w-full text-center text-sm text-primary hover:underline">Forgot password</button>
        </form>
      </div>
    </div>
  );
}
