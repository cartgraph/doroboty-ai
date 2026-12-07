import { Check, MessageSquareText, Minus } from "lucide-react";
import type { EvidenceStatus as Status } from "./schema";

const tone: Record<Status, { key: string; Icon: typeof Check }> = {
  "konkretny przykład": { key: "confirmed", Icon: Check },
  "tylko deklaracja": { key: "declared", Icon: MessageSquareText },
  brak: { key: "missing", Icon: Minus },
};

/** Noninteractive evidence fact; the text always carries the meaning, color only supports it. */
export function EvidenceStatus({ status }: { status: Status }) {
  const { key, Icon } = tone[status];
  return (
    <span className="evidence-status" data-status={key}>
      <Icon aria-hidden="true" size={14} />
      {status}
    </span>
  );
}
