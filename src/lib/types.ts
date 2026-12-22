export type FieldDef = {
  id: string;
  name: string;
  isExAvailable: boolean;
};

export type SleepType = "dozing" | "snoozing" | "slumbering";

export const SLEEP_TYPE_LABELS: Record<SleepType, string> = {
  dozing: "うとうと",
  snoozing: "すやすや",
  slumbering: "ぐっすり",
};

export const SLEEP_TYPE_LIST: SleepType[] = [
  "dozing",
  "snoozing",
  "slumbering",
];

export type SleepStyleDef = {
  id: string;
  star: number;
  name?: string;
  fields: string[];
};

export type PokemonDef = {
  id: string;
  dexNo: number;
  name: string;
  sleepType: SleepType;
  styles: SleepStyleDef[];
};

export type MasterData = {
  schemaVersion: number;
  dataVersion: string;
  fields: FieldDef[];
  pokemon: PokemonDef[];
};

export type EventDef = {
  id: string;
  name: string;
  targetPokemonIds: string[];
  targetStyleIds?: string[];
};

export type StoragePayload = {
  schemaVersion: number;
  updatedAt: string;
  collectedKeys: string[];
};

export type PendingUncheck = {
  key: string;
  pokemonId: string;
  pokemonName: string;
  styleId: string;
  star: number;
  styleName?: string;
};

export const makeStyleKey = (pokemonId: string, styleId: string): string =>
  `${pokemonId}:${styleId}`;