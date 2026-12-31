"use client";
import { useParams } from "next/navigation";
import { InvoiceForm } from "@/components/panel/invoice-form";

export default function EditInvoice() {
  const { id } = useParams<{ id: string }>();
  return <InvoiceForm id={id} />;
}
