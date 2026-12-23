import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { saveAndReload, useNewVersion } from "../lib/newVersion";

/** The site was updated while this page was open: a button saves everything and opens the new version. */
export function NewVersionNote() {
  const fresh = useNewVersion();
  const [busy, setBusy] = useState(false);
  if (!fresh) return null;
  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-30 flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-2xl bg-[#4d16c9] py-2 pl-4 pr-2 text-sm font-bold text-white shadow-2xl">
      Тренажёр обновился!
      <button
        type="button"
        disabled={busy}
        onClick={() => setBusy(saveAndReload())}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-white px-3 py-1.5 font-extrabold text-[#4d16c9] disabled:opacity-70"
      >
        <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} strokeWidth={2.6} /> {busy ? "Сохраняю…" : "Обновить"}
      </button>
    </div>
  );
}
