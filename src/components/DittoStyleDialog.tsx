import React, { useEffect, useId, useRef } from "react";
import {
  SLEEP_TYPE_LABELS,
  makeStyleKey,
  type PendingUncheck,
  type PokemonDef,
  type SleepStyleDef,
} from "../lib/types";

type Props = {
  pokemon: PokemonDef | null;
  selectedFieldId: string;
  collectedSet: Set<string>;
  onCheck: (key: string) => void;
  onRequestUncheck: (target: PendingUncheck) => void;
  onClose: () => void;
};

export const DittoStyleDialog: React.FC<Props> = ({
  pokemon,
  selectedFieldId,
  collectedSet,
  onCheck,
  onRequestUncheck,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (pokemon) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pokemon]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    // Fallback for browsers without <dialog closedby="any"> support
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };
    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close();
      }
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, []);

  const handleToggle = (style: SleepStyleDef) => {
    if (!pokemon) return;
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

  const visibleStyles = pokemon
    ? selectedFieldId === "all"
      ? pokemon.styles
      : pokemon.styles.filter((s) => s.fields.includes(selectedFieldId))
    : [];

  const collectedCount = pokemon
    ? visibleStyles.filter((s) =>
        collectedSet.has(makeStyleKey(pokemon.id, s.id))
      ).length
    : 0;

  return (
    <dialog
      ref={dialogRef}
      className="sleepdex-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: "any" } as React.DialogHTMLAttributes<HTMLDialogElement>)}
    >
      {pokemon && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            maxHeight: "min(85dvh, 720px)",
          }}
        >
          <header
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              padding: "14px 16px",
              borderBottom: "1px solid #d0d7de",
            }}
          >
            <div>
              <h1
                id={titleId}
                style={{
                  margin: 0,
                  fontSize: 16,
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 6,
                }}
              >
                <span style={{ fontSize: 12, color: "#57606a", fontWeight: 400 }}>
                  No.{pokemon.dexNo}
                </span>
                <span>{pokemon.name}</span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 400,
                    padding: "2px 6px",
                    borderRadius: 999,
                    background: "#eaeef2",
                    color: "#24292f",
                  }}
                >
                  {SLEEP_TYPE_LABELS[pokemon.sleepType]}
                </span>
              </h1>
              <div
                style={{
                  marginTop: 4,
                  fontSize: 12,
                  color: "#57606a",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                収集状況: {collectedCount}/{visibleStyles.length}
              </div>
            </div>

            <form method="dialog">
              <button
                type="submit"
                autoFocus
                style={{
                  padding: "6px 12px",
                  borderRadius: 6,
                  border: "1px solid #d0d7de",
                  background: "#f6f8fa",
                  color: "#24292f",
                  cursor: "pointer",
                  fontSize: 13,
                }}
              >
                閉じる
              </button>
            </form>
          </header>

          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 8,
              overflowY: "auto",
            }}
          >
            {visibleStyles.map((style) => {
              const key = makeStyleKey(pokemon.id, style.id);
              const checked = collectedSet.has(key);

              return (
                <li key={style.id}>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: `1px solid ${checked ? "#0969da" : "#d0d7de"}`,
                      background: checked ? "#f0f7ff" : "#f6f8fa",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggle(style)}
                      style={{ marginTop: 3, width: 16, height: 16 }}
                    />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span
                        style={{
                          display: "flex",
                          alignItems: "baseline",
                          flexWrap: "wrap",
                          gap: 6,
                        }}
                      >
                        <strong style={{ fontSize: 14, color: "#0969da" }}>
                          ★{style.star}
                        </strong>
                        <strong style={{ fontSize: 14, color: "#1f2328" }}>
                          {style.name ?? `寝顔 ${style.id}`}
                        </strong>
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </dialog>
  );
};
