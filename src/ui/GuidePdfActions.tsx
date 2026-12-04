import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { touchTarget } from "./form-model";
import { downloadGuidePdf } from "./guide-download";

/** A row of page actions that ends with Download guide (PDF), and its status line. */
export function GuidePdfActions({ children }: { children?: ReactNode }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  async function download(): Promise<void> {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setNote("Building the guide PDF.");
    setNote(await downloadGuidePdf());
    running.current = false;
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {children}
        <Button
          id="download-guide-pdf"
          type="button"
          variant="outline"
          className={`${touchTarget} max-[42rem]:w-full`}
          aria-disabled={busy || undefined}
          aria-describedby="guide-pdf-status"
          onClick={() => void download()}
        >
          Download guide (PDF)
        </Button>
      </div>
      <p id="guide-pdf-status" className="min-h-6 text-sm" aria-live="polite">
        {note}
      </p>
    </div>
  );
}
