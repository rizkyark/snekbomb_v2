"use client";

import { useEffect } from "react";
import { CheckCircle2 } from "lucide-react";

export function AdminSuccessNotice({ message }: { message: string | null }) {
  useEffect(() => {
    if (!message) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("success");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [message]);

  if (!message) return null;
  return <p role="status" aria-live="polite" className="mx-auto mt-5 flex max-w-6xl items-center gap-2 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-900">
    <CheckCircle2 size={18} className="shrink-0" />{message}
  </p>;
}
