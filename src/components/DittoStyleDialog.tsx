import React from "react";
import { SleepTypeBadge } from "@/components/SleepTypeBadge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLastValue } from "@/hooks/use-last-value";
import { cn } from "@/lib/utils";
import {
  makeStyleKey,
  type PokemonDef,
} from "../lib/types";

type Props = {
  pokemon: PokemonDef | null;
  selectedFieldId: string;
  collectedSet: Set<string>;
  inputMode: boolean;
  onToggle: (key: string) => void;
  onClose: () => void;
};

export const DittoStyleDialog: React.FC<Props> = ({
  pokemon,
  selectedFieldId,
  collectedSet,
  inputMode,
  onToggle,
  onClose,
}) => {
  const shown = useLastValue(pokemon);

  const visibleStyles = shown
    ? selectedFieldId === "all"
      ? shown.styles
      : shown.styles.filter((s) => s.fields.includes(selectedFieldId))
    : [];

  const collectedCount = shown
    ? visibleStyles.filter((s) =>
        collectedSet.has(makeStyleKey(shown.id, s.id))
      ).length
    : 0;

  return (
    <Dialog
      open={pokemon !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="flex max-h-[min(85dvh,720px)] flex-col gap-0 p-0 sm:max-w-xl"
      >
        {shown && (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b p-4 pr-12">
              <DialogTitle className="flex flex-wrap items-center gap-2 font-semibold">
                <span className="text-xs font-normal text-muted-foreground tabular-nums">
                  No.{shown.dexNo}
                </span>
                <span>{shown.name}</span>
                <SleepTypeBadge sleepType={shown.sleepType} />
              </DialogTitle>
              <DialogDescription className="text-xs tabular-nums">
                {collectedCount}/{visibleStyles.length}
              </DialogDescription>
            </div>

            <ul className="flex min-h-0 flex-col gap-2 overflow-y-auto overscroll-contain p-4">
              {visibleStyles.map((style) => (
                <li key={style.id}>
                  <label
                    className={cn(
                      "flex items-center gap-3 rounded-lg border p-3 transition-colors has-data-checked:border-primary/40 has-data-checked:bg-primary/5",
                      inputMode
                        ? "cursor-pointer hover:bg-muted/50"
                        : "cursor-default"
                    )}
                  >
                    <Checkbox
                      checked={collectedSet.has(
                        makeStyleKey(shown.id, style.id)
                      )}
                      aria-readonly={!inputMode || undefined}
                      tabIndex={inputMode ? undefined : -1}
                      onCheckedChange={() => {
                        if (inputMode)
                          onToggle(makeStyleKey(shown.id, style.id));
                      }}
                    />
                    <span className="flex min-w-0 flex-wrap items-baseline gap-2 font-medium">
                      <span className="text-primary">★{style.star}</span>
                      <span>{style.name ?? `寝顔 ${style.id}`}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
