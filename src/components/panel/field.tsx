import { Label } from "@/components/ui/label";

export const selectCls = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm disabled:opacity-60";

/** Label + control + optional error, matching the existing form look. */
export function Field({ id, label, error, className, children }: { id: string; label: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`space-y-1 ${className ?? ""}`}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
