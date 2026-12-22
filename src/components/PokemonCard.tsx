import React from "react";
import {
  SLEEP_TYPE_LABELS,
  makeStyleKey,
  type PendingUncheck,
  type PokemonDef,
  type SleepStyleDef,
} from "../lib/types";

type Props = {
  pokemon: PokemonDef;
  selectedFieldId: string;
  collectedSet: Set<string>;
  isEventTarget: boolean;
  onCheck: (key: string) => void;
  onRequestUncheck: (target: PendingUncheck) => void;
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
  onCheck,
  onRequestUncheck,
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

  const handleToggle = (style: SleepStyleDef) => {
    const key = makeStyleKey(pokemon.id, style.id);
    if (collectedSet.has(key)) {
      onRequestUncheck({
        key,
        pokemonId: pokemon.id,
        pokemonName: pokemon.name,
        styleId: style.id,
        star: style.star,
        styleName: style.name,
      });
    } else {
      onCheck(key);
    }
  };

  return (
    <article
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "8px 12px",
        border: "1px solid #d0d7de",
        borderRadius: 10,
        padding: "10px 12px",
        background: isComplete ? "#f6f8fa" : "#fff",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 6,
          minWidth: 0,
        }}
      >
        <span
          style={{
            fontSize: 12,
            color: "#57606a",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          No.{pokemon.dexNo}
        </span>
        <strong style={{ fontSize: 15 }}>{pokemon.name}</strong>
        <span
          style={{
            fontSize: 11,
            padding: "2px 6px",
            borderRadius: 999,
            background: "#eaeef2",
            color: "#24292f",
          }}
        >
          {SLEEP_TYPE_LABELS[pokemon.sleepType]}
        </span>
        {isEventTarget && (
          <span
            style={{
              fontSize: 11,
              padding: "2px 6px",
              borderRadius: 999,
              background: "#ddf4ff",
              color: "#0969da",
            }}
          >
            PU対象
          </span>
        )}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
          marginLeft: "auto",
          maxWidth: "100%",
        }}
      >
        <span
          style={{
            fontSize: 12,
            color: "#57606a",
            fontVariantNumeric: "tabular-nums",
            minWidth: 36,
            textAlign: "right",
          }}
        >
          {collectedCount}/{visibleStyles.length}
        </span>

        {!useDialogInput ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(5, 50px)",
              gap: 6,
              width: 274,
              maxWidth: "100%",
            }}
          >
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
                <button
                  key={style.id}
                  type="button"
                  disabled={!isAvailableInField}
                  aria-pressed={checked}
                  title={
                    isAvailableInField
                      ? undefined
                      : checked
                        ? "収集済み（このフィールドでは出現しません）"
                        : "このフィールドでは出現しません"
                  }
                  onClick={() => handleToggle(style)}
                  style={{
                    width: 50,
                    padding: "5px 0",
                    textAlign: "center",
                    borderRadius: 999,
                    border: !isAvailableInField
                      ? "1px solid #d0d7de"
                      : "1px solid #0969da",
                    background: !isAvailableInField
                      ? checked
                        ? "#d0d7de"
                        : "#f6f8fa"
                      : checked
                        ? "#0969da"
                        : "#fff",
                    color: !isAvailableInField
                      ? checked
                        ? "#57606a"
                        : "#8c959f"
                      : checked
                        ? "#fff"
                        : "#0969da",
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: isAvailableInField ? "pointer" : "not-allowed",
                  }}
                >
                  ★{style.star}
                </button>
              );
            })}
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              justifyContent: "flex-start",
              width: 274,
              maxWidth: "100%",
            }}
          >
            <button
              type="button"
              onClick={() => onOpenStyleDialog(pokemon)}
              style={{
                padding: "5px 12px",
                borderRadius: 999,
                border: "1px solid #8250df",
                background: "#fbefff",
                color: "#8250df",
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              寝顔を選択
            </button>
          </div>
        )}
      </div>
    </article>
  );
};
