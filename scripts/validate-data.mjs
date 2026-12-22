import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const masterPath = path.join(rootDir, "src/data/master-sleep-styles.json");
const eventsPath = path.join(rootDir, "src/data/events.json");
const validSleepTypes = new Set(["dozing", "snoozing", "slumbering"]);

const errors = [];
const warnings = [];

const readJson = (filePath, label) => {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    errors.push(`[${label}] JSONの読み込み/パースに失敗: ${err.message}`);
    return null;
  }
};

const master = readJson(masterPath, "master");
const eventsDoc = readJson(eventsPath, "events");

if (master) {
  const fieldIds = new Set();
  for (const field of master.fields ?? []) {
    if (!field?.id) {
      errors.push("[fields] id が未設定のフィールドがあります。");
      continue;
    }
    if (fieldIds.has(field.id)) {
      errors.push(`[fields] 重複ID: "${field.id}"`);
    }
    fieldIds.add(field.id);
  }

  const pokemonIds = new Set();
  const validStyleKeys = new Set();

  for (const p of master.pokemon ?? []) {
    if (!p?.id) {
      errors.push("[pokemon] id が未設定のポケモンがあります。");
      continue;
    }
    if (pokemonIds.has(p.id)) {
      errors.push(`[pokemon] 重複ID: "${p.id}"`);
    }
    pokemonIds.add(p.id);

    if (!validSleepTypes.has(p.sleepType)) {
      errors.push(
        `[pokemon:${p.id}] sleepType は dozing / snoozing / slumbering のいずれかにしてください（現在: ${p.sleepType}）`
      );
    }

    const styleIdsInPokemon = new Set();
    for (const style of p.styles ?? []) {
      if (!style?.id) {
        errors.push(`[pokemon:${p.id}] styles に id 未設定の要素があります。`);
        continue;
      }
      if (styleIdsInPokemon.has(style.id)) {
        errors.push(`[pokemon:${p.id}] styles 内で重複ID: "${style.id}"`);
      }
      styleIdsInPokemon.add(style.id);

      if (typeof style.star !== "number" || style.star < 1 || style.star > 5) {
        errors.push(
          `[pokemon:${p.id}:${style.id}] star は 1〜5 の数値にしてください（現在: ${style.star}）`
        );
      }

      if (!Array.isArray(style.fields) || style.fields.length === 0) {
        warnings.push(`[pokemon:${p.id}:${style.id}] fields が空です。`);
      } else {
        for (const fId of style.fields) {
          if (!fieldIds.has(fId)) {
            errors.push(
              `[pokemon:${p.id}:${style.id}] 存在しない field ID を参照: "${fId}"`
            );
          }
        }
      }

      validStyleKeys.add(`${p.id}:${style.id}`);
    }
  }

  if (eventsDoc) {
    const eventIds = new Set();
    for (const ev of eventsDoc.events ?? []) {
      if (!ev?.id) {
        errors.push("[events] id が未設定のイベントがあります。");
        continue;
      }
      if (eventIds.has(ev.id)) {
        errors.push(`[events] 重複ID: "${ev.id}"`);
      }
      eventIds.add(ev.id);

      for (const pId of ev.targetPokemonIds ?? []) {
        if (!pokemonIds.has(pId)) {
          errors.push(
            `[event:${ev.id}] 存在しないポケモンIDを参照: "${pId}"`
          );
        }
      }

      for (const styleKey of ev.targetStyleIds ?? []) {
        if (!validStyleKeys.has(styleKey)) {
          errors.push(
            `[event:${ev.id}] 存在しない寝顔キーを参照: "${styleKey}"`
          );
        }
      }
    }
  }
}

for (const w of warnings) {
  console.warn(`WARN ${w}`);
}

if (errors.length > 0) {
  console.error("データ検証エラー:");
  for (const e of errors) {
    console.error(`  - ${e}`);
  }
  process.exit(1);
}

console.log("データ検証OK: master-sleep-styles.json / events.json");