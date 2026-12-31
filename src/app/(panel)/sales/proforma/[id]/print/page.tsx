"use client";
import { useParams } from "next/navigation";
import { DocView } from "@/components/panel/doc-view";

export default function ProformaView() {
  const { id } = useParams<{ id: string }>();
  return <DocView kind="proforma" id={id} />;
}
