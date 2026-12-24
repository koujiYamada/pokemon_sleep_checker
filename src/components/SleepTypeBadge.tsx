import { Badge } from "@/components/ui/badge";
import { SLEEP_TYPE_LABELS, type SleepType } from "@/lib/types";

const BADGE_CLASSES: Record<SleepType, string> = {
  dozing: "bg-emerald-100 text-emerald-800",
  snoozing: "bg-amber-100 text-amber-800",
  slumbering: "bg-sky-100 text-sky-800",
};

export function SleepTypeBadge({ sleepType }: { sleepType: SleepType }) {
  return (
    <Badge className={BADGE_CLASSES[sleepType]}>
      {SLEEP_TYPE_LABELS[sleepType]}
    </Badge>
  );
}
