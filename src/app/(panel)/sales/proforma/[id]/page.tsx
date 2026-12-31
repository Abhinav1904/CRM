"use client";
import { useParams } from "next/navigation";
import { ProformaForm } from "@/components/panel/proforma-form";

export default function EditProforma() {
  const { id } = useParams<{ id: string }>();
  return <ProformaForm id={id} />;
}
