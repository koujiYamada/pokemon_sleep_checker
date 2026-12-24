# ポケモンスリープ寝顔チェッカー 引継ぎ仕様書

スプレッドシートで管理していた「ポケモンスリープの寝顔収集状況」を、サーバ不要・ローカル完結のWebアプリとして移行・運用するための仕様書です。

---

## 1. プロジェクト概要・方針

- **リポジトリ名:** `pokemon_sleep_checker`（Public）
- **ホスティング:** GitHub Pages（`https://<user>.github.io/pokemon_sleep_checker/`）
- **技術スタック:** Astro + React + TypeScript + Tailwind CSS v4 + shadcn/ui（完全静的配信）
- **データ永続化:** ブラウザの `localStorage`（＋JSONエクスポート/インポートによるバックアップ）
- **マスタ管理:** JSONファイルを `src/data/` に配置してビルド時にバンドル（キャッシュ事故防止）
- **CI/CD:** GitHub Actions でデータ検証 → Astroビルド → GitHub Pages デプロイ

---

## 2. ディレクトリ構成

```text
pokemon_sleep_checker/
├── .github/
│   └── workflows/
│       └── deploy.yml              # 検証・ビルド・GitHub Pagesデプロイ
├── scripts/
│   └── validate-data.mjs           # マスタ/イベントJSONの整合性チェック
├── src/
│   ├── components/
│   │   ├── ui/                     # shadcn/ui コンポーネント（`npx shadcn@latest add <name>` で追加）
│   │   ├── DittoStyleDialog.tsx    # 複数寝顔ポケモンの寝顔選択ダイアログ
│   │   ├── SleepTypeBadge.tsx      # 睡眠タイプの色分けバッジ
│   │   ├── PokemonCard.tsx         # 通常チップ表示 / 複数寝顔（メタモン等）展開表示
│   │   └── SleepDexApp.tsx         # メインアイランド（localStorage同期・集計・フィルタ・モーダル）
│   ├── data/
│   │   ├── events.json             # イベントピックアップ定義
│   │   └── master-sleep-styles.json # ポケモン・寝顔・フィールド定義
│   ├── hooks/
│   │   └── use-last-value.ts       # ダイアログを閉じる間の表示内容保持
│   ├── lib/
│   │   └── types.ts                # 型定義・定数・複合キー生成関数
│   ├── pages/
│   │   └── index.astro             # エントリーポイント（JSONをPropsで渡す）
│   └── styles/
│       └── global.css              # Tailwind読み込み・テーマ変数（色・フォント）
├── astro.config.mjs                # site / base 設定
├── components.json             # shadcn/ui 設定
└── package.json
```

---

## 3. データ仕様

### 3.1 ID・キー設計ルール（重要）
- **ポケモンID:** 図鑑番号（0埋め4桁）＋枝番（リージョンフォルム・イベント姿用）
  - 例: `0025-0`（ピカチュウ）、`0025-1`（ハロウィン）、`0037-1`（アローラロコン）
- **寝顔ID（`styles[].id`）:** ポケモン内の不変連番（`"1"`, `"2"`, ...）。削除・再利用しない。
- **保存・照合用の複合キー:** `${pokemon.id}:${style.id}`（例: `0025-0:1`, `0132-0:2`）
  - `src/lib/types.ts` の `makeStyleKey(pokemonId, styleId)` を必ず経由する。
- **未実装データの扱い:** JSONに定義しない（JSONに存在する＝実装済み）。

### 3.2 睡眠タイプ（`sleepType`）
将来のバトルタイプ（ほのお・みず等の `type`）と区別するため、`sleepType` を使用する。
- `"dozing"` : うとうと
- `"snoozing"` : すやすや
- `"slumbering"` : ぐっすり

### 3.3 マスタJSON（`src/data/master-sleep-styles.json`）
- 現在の規模（CSVから変換済み）: ポケモン249件 / 寝顔953件 / フィールド9件
- フィールドID一覧:
  - `wakakusa`, `cyan`, `taupe`, `snowdrop`, `lapis`, `old_gold`, `amber`, `wakakusa_ex`, `cyan_ex`
- 構造例:
```json
{
  "schemaVersion": 1,
  "dataVersion": "2026-12-22",
  "fields": [
    { "id": "wakakusa", "name": "ワカクサ本島", "isExAvailable": false }
  ],
  "pokemon": [
    {
      "id": "0025-0",
      "dexNo": 25,
      "name": "ピカチュウ",
      "sleepType": "snoozing",
      "styles": [
        { "id": "1", "star": 1, "fields": ["wakakusa", "wakakusa_ex"] }
      ]
    },
    {
      "id": "0132-0",
      "dexNo": 132,
      "name": "メタモン",
      "sleepType": "snoozing",
      "styles": [
        { "id": "1", "star": 1, "fields": ["wakakusa", "wakakusa_ex"] },
        { "id": "2", "star": 4, "name": "おなかの上寝", "fields": ["wakakusa", "cyan", "taupe"] }
      ]
    }
  ]
}
```
※ `styles[].name` はオプション。同星で複数寝顔がある場合（メタモン★4等）のみ付与する。

### 3.4 イベントJSON（`src/data/events.json`）
現状はポケモン単位（`targetPokemonIds`）でのピックアップを基本とする。将来の寝顔単位ピックアップ用に `targetStyleIds`（複合キー指定）の枠を予約済み。
```json
{
  "schemaVersion": 1,
  "events": [
    {
      "id": "event-sample",
      "name": "サンプルピックアップ",
      "targetPokemonIds": ["0025-0", "0132-0"],
      "targetStyleIds": []
    }
  ]
}
```

### 3.5 `localStorage` 保存データ（キー: `sleepdex_collected_v1`）
```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-22T10:00:00.000Z",
  "collectedKeys": ["0025-0:1", "0132-0:2"]
}
```
- マスタ更新等で未定義になったIDが `collectedKeys` に含まれていても、勝手に削除せず保持し、集計だけ除外する。

---

## 4. UI / UX 仕様

### 4.1 画面構成（`SleepDexApp.tsx`）
1. **上部フィルタ＆進捗バー（sticky）**
   - フィールド切替（全フィールド / 各フィールド）
   - 睡眠タイプ切替（全睡眠タイプ / うとうと / すやすや / ぐっすり）
   - イベント切替（イベント未選択 / 登録済みイベント）
   - トグル: `未収集ありのみ`、`PU対象のみ`（イベント選択時）
   - JSONバックアップ: `Export` / `Import` ボタン
   - 集計表示:
     - 選択中フィールドの達成率・収集数・残り数
     - 睡眠タイプ別の達成率・収集数・残り数（クリックで絞り込みトグル）
     - イベント選択時: PU対象の未収集数が多い順のフィールドランキング（同数時はフィールド全体未収集数でタイブレーク、クリックで該当フィールドへ絞り込み）
2. **ポケモン一覧グリッド（`PokemonCard.tsx`）**
   - 通常ポケモン: `★1` `★2` などのトグルチップを横並び配置
   - 同星重複あり、または `name` 付き寝顔が2件以上のポケモン（メタモン等）: 展開/閉じる可能な縦リスト表示（`★{star} {name}` ＋出現フィールドラベル）
3. **解除確認モーダル**
   - **未収集 → 収集済み:** 確認なしで即反映＆保存
   - **収集済み → 未収集:** 確認モーダルを表示してから解除

### 4.2 ハイドレーション対策
- SSR/SSGの初期HTMLと `localStorage` の差分で警告が出ないよう、`SleepDexApp` 内の `useEffect` で `localStorage` を再読込してから保存処理を有効化する。

---

## 5. CI / デプロイ設定

### 5.1 `astro.config.mjs`
```js
import { defineConfig } from "astro/config";
import react from "@astrojs/react";

export default defineConfig({
  integrations: [react()],
  site: "https://<user>.github.io",
  base: "/pokemon_sleep_checker/",
});
```

### 5.2 データ検証（`scripts/validate-data.mjs`）
`npm run validate:data`（および `npm run build` の前段）で以下を検証する。
- `fields` / `pokemon` / `styles` / `events` の重複ID
- `pokemon.sleepType` が `dozing` / `snoozing` / `slumbering` のいずれかであること
- `style.star` が 1〜5 の数値であること
- `style.fields` が実在する `field.id` を参照していること（空配列はWARN）
- `event.targetPokemonIds` / `event.targetStyleIds` が実在するID・複合キーを参照していること

### 5.3 GitHub Actions（`.github/workflows/deploy.yml`）
- トリガ: `main` ブランチへの push / `workflow_dispatch`
- 手順: checkout → Node 22 → `npm ci` → `node scripts/validate-data.mjs` → `npm run build` → `upload-pages-artifact` (`./dist`) → `deploy-pages`

---

## 6. 現在の状態・今後の残タスク

### 完了済み
- 全体アーキテクチャ設計（Astro + React + GitHub Pages）
- 型定義・複合キー設計・`sleepType`（睡眠タイプ）の仕様追加
- `SleepDexApp.tsx` / `PokemonCard.tsx` の最小実装案作成
- CSVから `master-sleep-styles.json`（249ポケモン / 953寝顔）の生成
- データ検証スクリプト・GitHub Actionsワークフロー作成
- リポジトリ作成・ローカル起動確認

### 残タスク・要確認事項
1. **CSV変換時の要補完データ:**
   - **メタモン（`0132-0`）:** CSV上で寝顔列が1構成だったため `styles: []` になっている。ゲーム内の★1〜★4（変身寝顔群）を `name` 付きで個別登録する。
   - **★5寝顔の出現フィールド:** ミュウツー、ラティアス、ラティオスの★5はCSVにフィールド列がなかったため `fields: []`。必要に応じて追記する。
   - **イベント限定/特殊ポケモン:** ピカチュウ（ハロウィン/ホリデー/キャプテン）、イーブイ（ホリデー/ハロウィン）、ミュウ、ダークライは `fields: []` のままなので、仕様に合わせて扱う。
2. **既存スプレッドシートの収集済みデータの移行:**
   - スプレッドシートの `TRUE` 行を `collectedKeys`（`["0001-0:1", ...]`）に変換して、`Import` 機能で取り込む。
3. **UI/UXのブラッシュアップ:**
   - フィールド絞り込み時に、該当フィールドに出ない星チップを隠すか薄く表示するかの調整
   - 検索ボックス（ポケモン名・図鑑番号での絞り込み）の追加
   - 解除確認モーダルのキーボード操作（Escapeで閉じる等）やUndoトースト検討
4. **本番デプロイ確認:**
   - GitHubリポジトリの `Settings > Pages > Source` を `GitHub Actions` に設定し、デプロイ完了を確認する。