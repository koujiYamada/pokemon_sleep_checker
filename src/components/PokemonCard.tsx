import React from "react";
import { ListChecksIcon } from "lucide-react";
import { SleepTypeBadge } from "@/components/SleepTypeBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";
import {
  makeStyleKey,
  type PokemonDef,
  type SleepStyleDef,
} from "../lib/types";

type Props = {
  pokemon: PokemonDef;
  selectedFieldId: string;
  collectedSet: Set<string>;
  isEventTarget: boolean;
  inputMode: boolean;
  onToggle: (key: string) => void;
  onOpenStyleDialog: (pokemon: PokemonDef) => void;
};

export function isSpecialMultiStylePokemon(styles: SleepStyleDef[]): boolean {
  const starCounts = new Map<number, number>();
  let namedCount = 0;

  for (const s of styles) {
    starCounts.set(s.star, (starCounts.get(s.star) ?? 0) + 1);
    if (s.name) namedCount += 1;
  }

  const hasDuplicateStar = Array.from(starCounts.values()).some((c) => c > 1);
  return hasDuplicateStar || namedCount >= 2;
}

export const PokemonCard: React.FC<Props> = ({
  pokemon,
  selectedFieldId,
  collectedSet,
  isEventTarget,
  inputMode,
  onToggle,
  onOpenStyleDialog,
}) => {
  const useDialogInput =
    pokemon.id === "0132-0" || isSpecialMultiStylePokemon(pokemon.styles);

  const visibleStyles =
    selectedFieldId === "all"
      ? pokemon.styles
      : pokemon.styles.filter((s) => s.fields.includes(selectedFieldId));

  const collectedCount = visibleStyles.filter((s) =>
    collectedSet.has(makeStyleKey(pokemon.id, s.id))
  ).length;

  const isComplete =
    visibleStyles.length > 0 && collectedCount === visibleStyles.length;

  return (
    <article
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border bg-card px-3 py-2.5 shadow-xs",
        isComplete && "bg-muted/60 shadow-none"
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted-foreground tabular-nums">
          No.{pokemon.dexNo}
        </span>
        <strong className="text-[15px] font-semibold">{pokemon.name}</strong>
        <SleepTypeBadge sleepType={pokemon.sleepType} />
        {isEventTarget && (
          <Badge className="bg-rose-100 text-rose-800">PU対象</Badge>
        )}
      </div>

      <div className="ml-auto flex max-w-full items-center gap-2">
        <span
          className={cn(
            "min-w-9 text-right text-xs text-muted-foreground tabular-nums",
            isComplete && "font-semibold text-primary"
          )}
        >
          {collectedCount}/{visibleStyles.length}
        </span>

        {!useDialogInput ? (
          <div className="grid w-68 grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => {
              const style = pokemon.styles.find((s) => s.star === star);
              if (!style) {
                return <span key={star} aria-hidden="true" />;
              }

              const key = makeStyleKey(pokemon.id, style.id);
              const checked = collectedSet.has(key);
              const isAvailableInField =
                selectedFieldId === "all" ||
                style.fields.includes(selectedFieldId);

              return (
                <Toggle
                  key={style.id}
                  variant="outline"
                  pressed={checked}
                  disabled={!isAvailableInField}
                  title={
                    isAvailableInField
                      ? undefined
                      : checked
                        ? "収集済み（このフィールドでは出現しません）"
                        : "このフィールドでは出現しません"
                  }
                  aria-disabled={
                    isAvailableInField && !inputMode ? true : undefined
                  }
                  tabIndex={isAvailableInField && !inputMode ? -1 : undefined}
                  onPressedChange={() => {
                    if (inputMode) onToggle(key);
                  }}
                  className={cn(
                    "min-w-0 rounded-full px-0 font-semibold",
                    isAvailableInField
                      ? inputMode
                        ? "border-primary/50 text-primary hover:bg-primary/10 hover:text-primary data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary/85"
                        : "cursor-default border-primary/50 text-primary hover:bg-transparent hover:text-primary data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary"
                      : "border-dashed text-muted-foreground disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-60 hover:bg-transparent hover:text-muted-foreground data-[state=on]:border-solid data-[state=on]:bg-input"
                  )}
                >
                  ★{style.star}
                </Toggle>
              );
            })}
          </div>
        ) : (
          <div className="w-68">
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => onOpenStyleDialog(pokemon)}
            >
              <ListChecksIcon />
              寝顔を選択
            </Button>
          </div>
        )}
      </div>
    </article>
  );
};
