"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

/** Used both for the emailed "forgot password" link and for a signed-in user changing their password. */
export default function ResetPasswordPage() {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const db = createClient();
    // The emailed link carries a one-time code that supabase-js exchanges for a session on load.
    const { data: sub } = db.auth.onAuthStateChange((_e, s) => { if (s) setSignedIn(true); });
    db.auth.getUser().then(({ data }) => setSignedIn((v) => v || !!data.user));
    const t = setTimeout(() => setSignedIn((v) => v ?? false), 3000);
    return () => { sub.subscription.unsubscribe(); clearTimeout(t); };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== again) return setError("The two passwords do not match.");
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(error.message);
    router.replace("/dashboard");
    router.refresh();
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-8">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Set a new password</h1>
          <p className="mt-1 text-sm text-muted-foreground">Choose a password you have not used before.</p>
        </div>
        {signedIn === false ? (
          <p className="text-sm text-red-600">This link is invalid or has expired. <Link href="/login" className="text-primary hover:underline">Back to sign in</Link></p>
        ) : (
          <>
            <div className="space-y-1"><Label htmlFor="pw">New password</Label><Input id="pw" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="pw2">Confirm password</Label><Input id="pw2" type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} /></div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" className="h-9 w-full" disabled={busy || !signedIn}>{busy ? "Saving…" : "Save password"}</Button>
            <Link href="/dashboard" className="block text-center text-sm text-muted-foreground hover:underline">Cancel</Link>
          </>
        )}
      </form>
    </div>
  );
}
