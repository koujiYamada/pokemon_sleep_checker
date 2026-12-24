import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChartBarIcon,
  ChevronRightIcon,
  DownloadIcon,
  MenuIcon,
  UploadIcon,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useLastValue } from "@/hooks/use-last-value";
import { cn } from "@/lib/utils";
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

const SLEEP_TYPE_TILE_CLASSES: Record<SleepType, string> = {
  dozing:
    "bg-emerald-50 text-emerald-900 hover:bg-emerald-100 aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white",
  snoozing:
    "bg-amber-50 text-amber-900 hover:bg-amber-100 aria-pressed:border-amber-700 aria-pressed:bg-amber-700 aria-pressed:text-white",
  slumbering:
    "bg-sky-50 text-sky-900 hover:bg-sky-100 aria-pressed:border-sky-700 aria-pressed:bg-sky-700 aria-pressed:text-white",
};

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
  const [collectedSet, setCollectedSet] = useState<Set<string>>(() => new Set());
  const [hydrated, setHydrated] = useState(false);
  const [selectedFieldId, setSelectedFieldId] = useState<string>("all");
  const [selectedEventId, setSelectedEventId] = useState<string>("none");
  const [onlyEventTargets, setOnlyEventTargets] = useState<boolean>(false);
  const [onlyUncollected, setOnlyUncollected] = useState<boolean>(false);
  const [rankingOpen, setRankingOpen] = useState<boolean>(false);
  const [pendingUncheck, setPendingUncheck] = useState<PendingUncheck | null>(
    null
  );
  const [activeStyleDialogPokemonId, setActiveStyleDialogPokemonId] = useState<
    string | null
  >(null);
  const [selectedSleepType, setSelectedSleepType] = useState<"all" | SleepType>("all");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const shownUncheck = useLastValue(pendingUncheck);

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

  // イベント選択時: フィールド別のPU対象未収集寝顔数（多い順）
  const eventFieldRanking = useMemo(() => {
    if (!activeEvent) return [];
    return master.fields
      .map((field) => {
        let total = 0;
        let uncollected = 0;
        for (const p of master.pokemon) {
          if (!eventPokemonSet.has(p.id)) continue;
          for (const s of p.styles) {
            if (!s.fields.includes(field.id)) continue;
            total += 1;
            if (!collectedSet.has(makeStyleKey(p.id, s.id))) uncollected += 1;
          }
        }
        return { fieldId: field.id, fieldName: field.name, total, uncollected };
      })
      .filter((row) => row.uncollected > 0)
      .sort((a, b) => b.uncollected - a.uncollected || b.total - a.total);
  }, [master, activeEvent, eventPokemonSet, collectedSet]);

  const selectFieldFromRanking = (fieldId: string) => {
    setSelectedFieldId(fieldId);
    setOnlyEventTargets(true);
    setRankingOpen(false);
  };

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

  const currentStat = currentFieldStat ?? overallStat;
  const currentFieldName = currentFieldStat?.fieldName ?? "全フィールド";

  return (
    <div className="mx-auto max-w-4xl px-3 pb-10 sm:px-4">
      <header className="flex items-center justify-between py-3">
        <h1 className="text-lg font-bold tracking-tight">
          ポケスリ寝顔トラッカー
        </h1>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label="メニュー">
              <MenuIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={exportJson}>
              <DownloadIcon />
              Export
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => fileInputRef.current?.click()}>
              <UploadIcon />
              Import
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          onChange={importJson}
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
        />
      </header>

      <section className="sticky top-2 z-10 mb-4 space-y-3 rounded-xl border bg-card/95 p-3 shadow-sm backdrop-blur">
        <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
          <Select value={selectedFieldId} onValueChange={setSelectedFieldId}>
            <SelectTrigger
              aria-label="フィールド"
              className="col-span-2 w-full sm:w-auto *:data-[slot=select-value]:flex-1"
            >
              <SelectValue>
                <span>{currentFieldName}</span>
                <span className="ml-auto tabular-nums">{currentStat.rate}%</span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="all" className="*:[span]:last:flex-1">
                <span>全フィールド</span>
                <span className="ml-auto tabular-nums">{overallStat.rate}%</span>
              </SelectItem>
              {fieldStats.map((f) => (
                <SelectItem
                  key={f.fieldId}
                  value={f.fieldId}
                  className="*:[span]:last:flex-1"
                >
                  <span>{f.fieldName}</span>
                  <span className="ml-auto tabular-nums">{f.rate}%</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedSleepType}
            onValueChange={(value) =>
              setSelectedSleepType(value as "all" | SleepType)
            }
          >
            <SelectTrigger aria-label="睡眠タイプ" className="w-full sm:w-auto">
              <SelectValue>
                {selectedSleepType === "all"
                  ? "全睡眠タイプ"
                  : SLEEP_TYPE_LABELS[selectedSleepType]}
              </SelectValue>
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="all">全睡眠タイプ</SelectItem>
              {SLEEP_TYPE_LIST.map((st) => (
                <SelectItem key={st} value={st}>
                  {SLEEP_TYPE_LABELS[st]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedEventId}
            onValueChange={(value) => {
              setSelectedEventId(value);
              if (value === "none") setOnlyEventTargets(false);
            }}
          >
            <SelectTrigger
              aria-label="イベント"
              className="w-full min-w-0 sm:w-auto"
            >
              <SelectValue>{activeEvent?.name ?? "イベント未選択"}</SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="end">
              <SelectItem value="none">イベント未選択</SelectItem>
              {events.map((ev) => (
                <SelectItem key={ev.id} value={ev.id}>
                  {ev.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <label className="flex h-8 cursor-pointer items-center gap-2 text-sm select-none">
            <Switch
              checked={onlyUncollected}
              onCheckedChange={setOnlyUncollected}
            />
            未収集ありのみ
          </label>

          {activeEvent && (
            <label className="flex h-8 cursor-pointer items-center gap-2 text-sm select-none">
              <Switch
                checked={onlyEventTargets}
                onCheckedChange={setOnlyEventTargets}
              />
              PU対象のみ
            </label>
          )}

          {activeEvent && (
            <Button
              variant="outline"
              className="col-span-2 sm:col-span-1"
              onClick={() => setRankingOpen(true)}
            >
              <ChartBarIcon />
              フィールド別PU集計
            </Button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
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
              className={cn(
                "cursor-pointer rounded-lg border px-1 py-1.5 text-center leading-tight whitespace-nowrap tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                SLEEP_TYPE_TILE_CLASSES[st.sleepType]
              )}
            >
              <span className="block text-xs font-semibold sm:text-sm">
                {st.label} {st.rate}%
              </span>
              <span className="block text-[11px] opacity-85">
                {st.collected}/{st.total}・残{st.uncollected}
              </span>
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
            <span className="font-semibold">
              {currentFieldName} {currentStat.rate}%
            </span>
            <span className="text-muted-foreground">
              {currentStat.collected}/{currentStat.total}・残
              {currentStat.uncollected}
            </span>
          </div>
          <Progress
            value={Number(currentStat.rate)}
            aria-label={`${currentFieldName}の達成率`}
          />
        </div>
      </section>

      <div className="flex flex-col gap-2">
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
        {filteredPokemon.length === 0 && (
          <p className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
            条件に合うポケモンがいません
          </p>
        )}
      </div>

      <DittoStyleDialog
        pokemon={activeStyleDialogPokemon}
        selectedFieldId={selectedFieldId}
        collectedSet={collectedSet}
        onCheck={handleCheck}
        onRequestUncheck={setPendingUncheck}
        onClose={() => setActiveStyleDialogPokemonId(null)}
      />

      <Dialog open={rankingOpen} onOpenChange={setRankingOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>フィールド別PU集計</DialogTitle>
            <DialogDescription className="sr-only">
              PU対象の未収集寝顔が多い順のフィールド一覧
            </DialogDescription>
          </DialogHeader>
          {eventFieldRanking.length > 0 ? (
            <ol className="-mx-1 max-h-[60vh] space-y-1 overflow-y-auto">
              {eventFieldRanking.map((row, i) => (
                <li key={row.fieldId}>
                  <button
                    type="button"
                    onClick={() => selectFieldFromRanking(row.fieldId)}
                    aria-current={
                      selectedFieldId === row.fieldId ? "true" : undefined
                    }
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-accent aria-[current]:font-semibold"
                  >
                    <span className="w-5 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                      {i + 1}
                    </span>
                    <span className="flex-1 truncate">{row.fieldName}</span>
                    <span className="tabular-nums">
                      残{row.uncollected}
                      <span className="text-xs text-muted-foreground">
                        /{row.total}
                      </span>
                    </span>
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">
              PU対象の寝顔はすべて収集済みです
            </p>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={pendingUncheck !== null}
        onOpenChange={(open) => {
          if (!open) setPendingUncheck(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>収集済みを取り消しますか？</AlertDialogTitle>
            {shownUncheck && (
              <AlertDialogDescription>
                <strong>{shownUncheck.pokemonName}</strong>（
                {shownUncheck.pokemonId}）の <strong>★{shownUncheck.star}</strong>
                {shownUncheck.styleName ? `「${shownUncheck.styleName}」` : ""}{" "}
                を未収集に戻します。
              </AlertDialogDescription>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmUncheck}>
              未収集に戻す
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
