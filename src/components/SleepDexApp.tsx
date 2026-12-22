import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  SLEEP_TYPE_LABELS,
  SLEEP_TYPE_LIST,
  makeStyleKey,
  type EventDef,
  type MasterData,
  type PendingUncheck,
  type PokemonDef,
  type SleepType,
  type StoragePayload,
} from "../lib/types";
import { DittoStyleDialog } from "./DittoStyleDialog";
import { PokemonCard } from "./PokemonCard";

const STORAGE_KEY = "sleepdex_collected_v1";

type Props = {
  master: MasterData;
  events: EventDef[];
};

function loadInitialKeys(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as StoragePayload;
    return new Set(Array.isArray(parsed.collectedKeys) ? parsed.collectedKeys : []);
  } catch {
    return new Set();
  }
}

function formatFloorPercentInt(collected: number, total: number): number {
  if (total === 0) return 0;
  return Math.floor((collected * 100) / total);
}

function formatFloorPercentOneDecimal(collected: number, total: number): string {
  if (total === 0) return "0.0";
  return (Math.floor((collected * 1000) / total) / 10).toFixed(1);
}

export const SleepDexApp: React.FC<Props> = ({ master, events }) => {
  const [collectedSet, setCollectedSet] = useState<Set<string>>(() =>
    loadInitialKeys()
  );
  const [hydrated, setHydrated] = useState(false);
  const [selectedFieldId, setSelectedFieldId] = useState<string>("all");
  const [selectedEventId, setSelectedEventId] = useState<string>("none");
  const [onlyEventTargets, setOnlyEventTargets] = useState<boolean>(false);
  const [onlyUncollected, setOnlyUncollected] = useState<boolean>(false);
  const [pendingUncheck, setPendingUncheck] = useState<PendingUncheck | null>(
    null
  );
  const [activeStyleDialogPokemonId, setActiveStyleDialogPokemonId] = useState<
    string | null
  >(null);
  const [selectedSleepType, setSelectedSleepType] = useState<"all" | SleepType>("all");
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const uncheckDialogRef = useRef<HTMLDialogElement>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uncheckTitleId = useId();
  const menuId = useId();

  useEffect(() => {
    if (!isMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    const dialog = uncheckDialogRef.current;
    if (!dialog) return;

    if (pendingUncheck) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [pendingUncheck]);

  useEffect(() => {
    setCollectedSet(loadInitialKeys());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const payload: StoragePayload = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      collectedKeys: Array.from(collectedSet).sort(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [collectedSet, hydrated]);

  const activeEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  const eventPokemonSet = useMemo(
    () => new Set(activeEvent?.targetPokemonIds ?? []),
    [activeEvent]
  );

  const sleepTypeStats = useMemo(() => {
    const counts: Record<SleepType, { total: number; collected: number }> = {
      dozing: { total: 0, collected: 0 },
      snoozing: { total: 0, collected: 0 },
      slumbering: { total: 0, collected: 0 },
    };

    for (const p of master.pokemon) {
      if (onlyEventTargets && activeEvent && !eventPokemonSet.has(p.id)) {
        continue;
      }
      for (const s of p.styles) {
        if (selectedFieldId !== "all" && !s.fields.includes(selectedFieldId)) {
          continue;
        }
        counts[p.sleepType].total += 1;
        if (collectedSet.has(makeStyleKey(p.id, s.id))) {
          counts[p.sleepType].collected += 1;
        }
      }
    }

    return SLEEP_TYPE_LIST.map((sleepType) => {
      const { total, collected } = counts[sleepType];
      const rate = formatFloorPercentInt(collected, total);
      return {
        sleepType,
        label: SLEEP_TYPE_LABELS[sleepType],
        total,
        collected,
        uncollected: total - collected,
        rate,
      };
    });
  }, [master.pokemon, selectedFieldId, onlyEventTargets, activeEvent, eventPokemonSet, collectedSet]);

  // フィールド別達成率（重複なし寝顔単位で集計）
  const fieldStats = useMemo(() => {
    return master.fields.map((field) => {
      let total = 0;
      let collected = 0;

      for (const p of master.pokemon) {
        for (const s of p.styles) {
          if (!s.fields.includes(field.id)) continue;
          total += 1;
          if (collectedSet.has(makeStyleKey(p.id, s.id))) {
            collected += 1;
          }
        }
      }

      const rate = formatFloorPercentInt(collected, total);
      return {
        fieldId: field.id,
        fieldName: field.name,
        total,
        collected,
        uncollected: total - collected,
        rate,
      };
    });
  }, [master, collectedSet]);

  const activeStyleDialogPokemon = useMemo(
    () =>
      activeStyleDialogPokemonId
        ? master.pokemon.find((p) => p.id === activeStyleDialogPokemonId) ?? null
        : null,
    [master.pokemon, activeStyleDialogPokemonId]
  );

  const filteredPokemon = useMemo(() => {
    return master.pokemon.filter((p) => {
      if (selectedSleepType !== "all" && p.sleepType !== selectedSleepType) {
        return false;
      }
      if (onlyEventTargets && activeEvent && !eventPokemonSet.has(p.id)) {
        return false;
      }

      const stylesInField =
        selectedFieldId === "all"
          ? p.styles
          : p.styles.filter((s) => s.fields.includes(selectedFieldId));

      if (stylesInField.length === 0) return false;

      if (onlyUncollected) {
        return stylesInField.some(
          (s) => !collectedSet.has(makeStyleKey(p.id, s.id))
        );
      }
      return true;
    });
  }, [
    master.pokemon,
    selectedSleepType,
    selectedFieldId,
    activeEvent,
    eventPokemonSet,
    onlyEventTargets,
    onlyUncollected,
    collectedSet,
  ]);

  const handleCheck = (key: string) => {
    setCollectedSet((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  const confirmUncheck = () => {
    if (!pendingUncheck) return;
    const targetKey = pendingUncheck.key;
    setCollectedSet((prev) => {
      const next = new Set(prev);
      next.delete(targetKey);
      return next;
    });
    setPendingUncheck(null);
  };

  const exportJson = () => {
    const payload: StoragePayload = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      collectedKeys: Array.from(collectedSet).sort(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sleepdex-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StoragePayload;
      if (!Array.isArray(parsed.collectedKeys)) {
        alert("不正なJSONフォーマットです。");
        return;
      }
      setCollectedSet(new Set(parsed.collectedKeys));
      alert(`インポート完了（${parsed.collectedKeys.length}件）`);
    } catch {
      alert("JSONの読み込みに失敗しました。");
    } finally {
      e.target.value = "";
    }
  };

  const overallStat = useMemo(() => {
    let total = 0;
    let collected = 0;
    for (const p of master.pokemon) {
      for (const s of p.styles) {
        total += 1;
        if (collectedSet.has(makeStyleKey(p.id, s.id))) {
          collected += 1;
        }
      }
    }
    return {
      total,
      collected,
      uncollected: total - collected,
      rate: formatFloorPercentOneDecimal(collected, total),
    };
  }, [master.pokemon, collectedSet]);

  const currentFieldStat =
    selectedFieldId === "all"
      ? null
      : fieldStats.find((f) => f.fieldId === selectedFieldId) ?? null;

  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: 16 }}>
      <section
        style={{
          position: "sticky",
          top: 0,
          zIndex: 10,
          background: "#f6f8fa",
          border: "1px solid #d0d7de",
          borderRadius: 12,
          padding: 12,
          marginBottom: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            gap: 8,
            alignItems: "flex-start",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
              flex: 1,
              minWidth: 0,
            }}
          >
            <select
              value={selectedFieldId}
              onChange={(e) => setSelectedFieldId(e.target.value)}
            >
              <option value="all">
                全フィールド（{overallStat.rate}%・残{overallStat.uncollected}）
              </option>
              {fieldStats.map((f) => (
                <option key={f.fieldId} value={f.fieldId}>
                  {f.fieldName}（{f.rate}%・残{f.uncollected}）
                </option>
              ))}
            </select>

            <select
              value={selectedSleepType}
              onChange={(e) =>
                setSelectedSleepType(e.target.value as "all" | SleepType)
              }
            >
              <option value="all">全睡眠タイプ</option>
              {SLEEP_TYPE_LIST.map((st) => (
                <option key={st} value={st}>
                  {SLEEP_TYPE_LABELS[st]}
                </option>
              ))}
            </select>

            <select
              value={selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                if (e.target.value === "none") setOnlyEventTargets(false);
              }}
            >
              <option value="none">イベント未選択</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>

            <label className="sleepdex-switch">
              <input
                type="checkbox"
                role="switch"
                className="sleepdex-switch__input"
                checked={onlyUncollected}
                onChange={(e) => setOnlyUncollected(e.target.checked)}
              />
              <span className="sleepdex-switch__track" aria-hidden="true">
                <span className="sleepdex-switch__thumb" />
              </span>
              <span>未収集ありのみ</span>
            </label>

            {activeEvent && (
              <label className="sleepdex-switch">
                <input
                  type="checkbox"
                  role="switch"
                  className="sleepdex-switch__input"
                  checked={onlyEventTargets}
                  onChange={(e) => setOnlyEventTargets(e.target.checked)}
                />
                <span className="sleepdex-switch__track" aria-hidden="true">
                  <span className="sleepdex-switch__thumb" />
                </span>
                <span>PU対象のみ</span>
              </label>
            )}
          </div>

          <div className="sleepdex-menu-wrap" ref={menuContainerRef}>
            <button
              type="button"
              className="sleepdex-menu-button"
              aria-label="メニュー"
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              aria-controls={menuId}
              onClick={() => setIsMenuOpen((prev) => !prev)}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </svg>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={importJson}
              style={{ display: "none" }}
              tabIndex={-1}
              aria-hidden="true"
            />

            {isMenuOpen && (
              <div
                id={menuId}
                role="menu"
                className="sleepdex-menu-dropdown"
              >
                <button
                  type="button"
                  role="menuitem"
                  className="sleepdex-menu-item"
                  onClick={() => {
                    setIsMenuOpen(false);
                    exportJson();
                  }}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Export
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="sleepdex-menu-item"
                  onClick={() => {
                    setIsMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  Import
                </button>
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            marginTop: 8,
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 4,
            maxWidth: 420,
          }}
        >
          {sleepTypeStats.map((st) => (
            <button
              key={st.sleepType}
              type="button"
              aria-pressed={selectedSleepType === st.sleepType}
              onClick={() =>
                setSelectedSleepType((prev) =>
                  prev === st.sleepType ? "all" : st.sleepType
                )
              }
              style={{
                padding: "4px 4px",
                borderRadius: 10,
                border: "1px solid #d0d7de",
                background:
                  selectedSleepType === st.sleepType ? "#24292f" : "#fff",
                color:
                  selectedSleepType === st.sleepType ? "#fff" : "#24292f",
                lineHeight: 1.3,
                textAlign: "center",
                fontVariantNumeric: "tabular-nums",
                cursor: "pointer",
              }}
            >
              <span
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                }}
              >
                {st.label}: {st.rate}%
              </span>
              <span
                style={{
                  display: "block",
                  fontSize: 10.5,
                  opacity: selectedSleepType === st.sleepType ? 0.9 : 0.8,
                  whiteSpace: "nowrap",
                }}
              >
                {st.collected}/{st.total}・残{st.uncollected}
              </span>
            </button>
          ))}
        </div>

        <div style={{ marginTop: 8, fontSize: 13 }}>
          {currentFieldStat ? (
            <span>
              <strong>{currentFieldStat.fieldName}</strong>: {currentFieldStat.rate}%（
              {currentFieldStat.collected}/{currentFieldStat.total}、残り{" "}
              {currentFieldStat.uncollected}）
            </span>
          ) : (
            <span>
              <strong>全フィールド</strong>: {overallStat.rate}%（
              {overallStat.collected}/{overallStat.total}、残り{" "}
              {overallStat.uncollected}）
            </span>
          )}
        </div>
      </section>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        {filteredPokemon.map((pokemon) => (
          <PokemonCard
            key={pokemon.id}
            pokemon={pokemon}
            selectedFieldId={selectedFieldId}
            collectedSet={collectedSet}
            isEventTarget={eventPokemonSet.has(pokemon.id)}
            onCheck={handleCheck}
            onRequestUncheck={setPendingUncheck}
            onOpenStyleDialog={(target: PokemonDef) =>
              setActiveStyleDialogPokemonId(target.id)
            }
          />
        ))}
      </div>

      <DittoStyleDialog
        pokemon={activeStyleDialogPokemon}
        selectedFieldId={selectedFieldId}
        collectedSet={collectedSet}
        onCheck={handleCheck}
        onRequestUncheck={setPendingUncheck}
        onClose={() => setActiveStyleDialogPokemonId(null)}
      />

      <dialog
        ref={uncheckDialogRef}
        className="sleepdex-dialog sleepdex-dialog--sm"
        aria-labelledby={uncheckTitleId}
        onClose={() => setPendingUncheck(null)}
      >
        {pendingUncheck && (
          <div style={{ padding: 20 }}>
            <h1 id={uncheckTitleId} style={{ margin: "0 0 8px", fontSize: 16 }}>
              収集済みを取り消しますか？
            </h1>
            <p style={{ margin: "0 0 16px", fontSize: 14 }}>
              <strong>{pendingUncheck.pokemonName}</strong>（{pendingUncheck.pokemonId}）の{" "}
              <strong>★{pendingUncheck.star}</strong>
              {pendingUncheck.styleName ? `「${pendingUncheck.styleName}」` : ""} を未収集に戻します。
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                autoFocus
                onClick={() => setPendingUncheck(null)}
                style={{
                  padding: "6px 12px",
                  borderRadius: 6,
                  border: "1px solid #d0d7de",
                  background: "#f6f8fa",
                  color: "#24292f",
                  cursor: "pointer",
                }}
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={confirmUncheck}
                style={{
                  background: "#cf222e",
                  color: "#fff",
                  border: "none",
                  padding: "6px 12px",
                  borderRadius: 6,
                  cursor: "pointer",
                }}
              >
                未収集に戻す
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
};