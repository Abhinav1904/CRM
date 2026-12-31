"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field, selectCls } from "@/components/panel/field";
import { act, CONVERSATION_TYPES, crm, localToday, useCrm, type ConversationType } from "@/lib/crm-store";

export default function CollegeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, colleges, calls, collegeTypes, users } = useCrm();
  const college = colleges.find((c) => c.id === id);
  const [type, setType] = useState<ConversationType>("Positive");
  const [conversation, setConversation] = useState("");
  const [next, setNext] = useState("");
  // null = not edited yet, so the field shows the saved value even if the college loads late.
  const [emailEdit, setEmailEdit] = useState<string | null>(null);
  const [mobileEdit, setMobileEdit] = useState<string | null>(null);

  if (!college) {
    return (
      <div className="rounded-lg border bg-card p-8 text-sm text-muted-foreground">
        {ready ? "College not found, or it is not in your allotted states." : "Loading…"}{" "}
        <Link href="/crm/today" className="text-primary hover:underline">Back to today&apos;s list</Link>
      </div>
    );
  }

  const history = calls.filter((c) => c.college_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const stream = collegeTypes.find((t) => t.id === college.college_type_id)?.name ?? "—";
  const who = (uid: string) => users.find((u) => u.id === uid)?.name ?? "—";

  const email = emailEdit ?? college.email;
  const mobile = mobileEdit ?? college.mobile;

  const save = async () => {
    const newEmail = email.trim();
    const newMobile = mobile.trim();
    const contactChanged = newEmail !== college.email || newMobile !== college.mobile;
    const hasCall = conversation.trim() !== "";
    if (!hasCall && !contactChanged) return toast.error("Write what was discussed or change the contact details");
    if (newEmail && !/^\S+@\S+\.\S+$/.test(newEmail)) return toast.error("Enter a valid email id");
    if (hasCall && type !== "Client" && next && next < localToday()) return toast.error("Next follow-up cannot be in the past");
    if (contactChanged && !(await act(() => crm.updateCollege(id, { email: newEmail, mobile: newMobile }), hasCall ? undefined : "Contact details updated"))) return;
    setEmailEdit(null);
    setMobileEdit(null);
    if (hasCall && (await act(() => crm.addCall({ collegeId: id, type, conversation: conversation.trim(), nextFollowUp: next }), "Call saved"))) {
      setConversation("");
      setNext("");
    }
  };

  return (
    <div className="space-y-6">
      <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/crm/today"))} className="text-sm text-primary hover:underline">Back</button>
      <h2 className="text-2xl font-semibold tracking-tight">{college.name}</h2>

      <div className="rounded-lg border bg-card p-6">
        <div className="grid gap-4 text-sm md:grid-cols-5">
          <div><div className="font-medium">College name</div><div className="text-muted-foreground">{college.name}</div></div>
          <Field id="email" label="Email id"><Input id="email" type="email" value={email} onChange={(e) => setEmailEdit(e.target.value)} /></Field>
          <Field id="mobile" label="Phone number"><Input id="mobile" type="tel" value={mobile} onChange={(e) => setMobileEdit(e.target.value)} /></Field>
          <div><div className="font-medium">College type</div><div className="text-muted-foreground">{stream}</div></div>
          <div>
            <Field id="ctype" label="Conversation type">
              <select id="ctype" className={selectCls} value={type} onChange={(e) => setType(e.target.value as ConversationType)}>
                {CONVERSATION_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
          </div>
        </div>
        {college.client_id ? (
          <p className="mt-4 text-sm text-emerald-700">This college is already a client.</p>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            Interested? <Link href={`/clients?college=${college.id}`} className="text-primary hover:underline">Create client from this college</Link>
          </p>
        )}
      </div>

      <div className="grid items-end gap-4 md:grid-cols-[1fr_200px_auto]">
        <Field id="conv" label="Conversation"><Input id="conv" value={conversation} onChange={(e) => setConversation(e.target.value)} /></Field>
        <Field id="next" label="Next follow-up date"><Input id="next" type="date" min={localToday()} value={next} onChange={(e) => setNext(e.target.value)} /></Field>
        <Button onClick={save}>Save</Button>
      </div>

      <div className="rounded-lg border bg-card p-6">
        <h2 className="mb-4 font-semibold">Call history for this college</h2>
        <Table>
          <TableHeader><TableRow><TableHead>Call date</TableHead><TableHead>Conversation type</TableHead><TableHead>Conversation</TableHead><TableHead>Next follow-up</TableHead><TableHead>By</TableHead></TableRow></TableHeader>
          <TableBody>
            {history.length === 0 && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No calls yet.</TableCell></TableRow>}
            {history.map((h) => (
              <TableRow key={h.id}>
                <TableCell>{h.call_date}</TableCell>
                <TableCell>{h.conversation_type}</TableCell>
                <TableCell className="max-w-md whitespace-normal">{h.conversation || "—"}</TableCell>
                <TableCell>{h.next_follow_up ?? "—"}</TableCell>
                <TableCell>{who(h.created_by)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Toaster />
    </div>
  );
}
