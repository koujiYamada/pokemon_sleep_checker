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
  const uncheckDialogRef = useRef<HTMLDialogElement>(null);
  const uncheckTitleId = useId();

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
      let eventUncollected = 0;

      for (const p of master.pokemon) {
        const isTargetPokemon = eventPokemonSet.has(p.id);
        for (const s of p.styles) {
          if (!s.fields.includes(field.id)) continue;
          total += 1;
          const isDone = collectedSet.has(makeStyleKey(p.id, s.id));
          if (isDone) {
            collected += 1;
          } else if (activeEvent && isTargetPokemon) {
            eventUncollected += 1;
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
        eventUncollected,
        rate,
      };
    });
  }, [master, collectedSet, activeEvent, eventPokemonSet]);

  const eventFieldRanking = useMemo(() => {
    if (!activeEvent) return [];
    return [...fieldStats]
      .sort(
        (a, b) =>
          b.eventUncollected - a.eventUncollected ||
          b.uncollected - a.uncollected
      )
      .filter((s) => s.eventUncollected > 0);
  }, [activeEvent, fieldStats]);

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
            flexWrap: "wrap",
            gap: 8,
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <select
              value={selectedFieldId}
              onChange={(e) => setSelectedFieldId(e.target.value)}
            >
              <option value="all">全フィールド</option>
              {master.fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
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

            <label style={{ fontSize: 13 }}>
              <input
                type="checkbox"
                checked={onlyUncollected}
                onChange={(e) => setOnlyUncollected(e.target.checked)}
              />{" "}
              未収集ありのみ
            </label>

            {activeEvent && (
              <label style={{ fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={onlyEventTargets}
                  onChange={(e) => setOnlyEventTargets(e.target.checked)}
                />{" "}
                PU対象のみ
              </label>
            )}
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={exportJson}>
              Export
            </button>
            <label style={{ cursor: "pointer", fontSize: 13 }}>
              Import
              <input
                type="file"
                accept="application/json"
                onChange={importJson}
                style={{ display: "none" }}
              />
            </label>
          </div>
        </div>

        <div
          style={{
            marginTop: 8,
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            alignItems: "center",
          }}
        >
          {sleepTypeStats.map((st) => (
            <button
              key={st.sleepType}
              type="button"
              onClick={() =>
                setSelectedSleepType((prev) =>
                  prev === st.sleepType ? "all" : st.sleepType
                )
              }
              style={{
                fontSize: 12,
                padding: "2px 8px",
                borderRadius: 999,
                border: "1px solid #d0d7de",
                background:
                  selectedSleepType === st.sleepType ? "#24292f" : "#fff",
                color:
                  selectedSleepType === st.sleepType ? "#fff" : "#24292f",
                cursor: "pointer",
              }}
            >
              {st.label}: {st.rate}%（{st.collected}/{st.total}・残{st.uncollected}）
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

        {activeEvent && eventFieldRanking.length > 0 && (
          <div
            style={{
              marginTop: 8,
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: 12, color: "#57606a" }}>
              PU未収集が多い順:
            </span>
            {eventFieldRanking.map((row) => (
              <button
                key={row.fieldId}
                type="button"
                onClick={() => setSelectedFieldId(row.fieldId)}
                style={{
                  fontSize: 12,
                  padding: "2px 8px",
                  borderRadius: 999,
                  border: "1px solid #0969da",
                  background:
                    selectedFieldId === row.fieldId ? "#0969da" : "#fff",
                  color: selectedFieldId === row.fieldId ? "#fff" : "#0969da",
                  cursor: "pointer",
                }}
              >
                {row.fieldName}（残{row.eventUncollected}）
              </button>
            ))}
          </div>
        )}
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