# VEXUM ATS システム設計書

本ドキュメントは、VEXUM ATS（Applicant Tracking System）の技術構成、データ構造、およびシステム間連携の詳細を記述します。

---

## 1. システム構成・アーキテクチャ

本システムは、サーバーレスかつ低コストで運用可能なモダンなWebアーキテクチャを採用しています。

- **Frontend**: Next.js (App Router), Tailwind CSS, Lucide React, Recharts
- **Backend/API**: Google Apps Script (GAS) - Web Appとして提供
- **Database**: Google Sheets (Spreadsheet API)
- **External Services**: Google Calendar API, Google Meet (自動生成), MailApp (自動通知)

### 3層構造の役割
1. **Presentation Layer**: Next.js上のUIコンポーネント。状態管理は React `useState`/`useMemo` を中心に実施。
2. **Logic/Proxy Layer**: GASインターフェース。認証（サービスアカウントによるドメイン委任）とビジネスロジックを実行。
3. **Data Layer**: Google スプレッドシート。履歴保持とマスターデータの管理。

---

## 2. データモデル

### 2.1 応募者データ（Applicants シート）
主なカラム構成は以下の通りです。

| カラム名 | 説明 |
| :--- | :--- |
| `created_at` | 応募日時（A列） |
| `id` | システム固有ID（APP-xxxx） |
| `name` | 姓名 |
| `email` | メールアドレス |
| `recruiting_channel` | 流入媒体（Wantedly, ゼロワン等） |
| `status` | 選考ステータス |
| `interview_date` | 1次面接日時 |
| `final_interview_date` | 最終面接日時 |
| `motivation` 〜 `vexum_fit` | 面接評価（各テキストエリア） |
| `attributes` | 属性タグ（JSON形式文字列） |

---

## 3. API 設計 (GAS側)

GASの `doPost(e)` をエンドポイントとして、JSONペイロードの `action` パラメータによって以下の処理を振り分けます。

| アクション | 説明 |
| :--- | :--- |
| `create_applicant` | 外部フォームからの新規登録 |
| `get_applicants` | 全応募者一覧の取得（ステータス自動補正ロジック含む） |
| `update_applicant` | 評価内容やステータスの更新 |
| `get_slots` | Calendar APIを使用した空き枠の取得。終日予定の排除ロジックを含む。 |
| `book_event` | Google カレンダーへの予定登録と Google Meet 作成 |

---

## 4. 特筆すべきロジック

### 4.1 日程調整のリアルタイム性
`get_slots` アクションでは、Google Calendar の `freeBusy` API と `Events` API（終日イベント用）を併用しています。
- 通常の予定：`freeBusy` で検出しブロック。
- 終日予定：`Events` APIで `start.date` を持つ予定を抽出し、その日の00:00〜24:00を強制的に「埋まり」として差し込みます。

### 4.2 ドメイン全体の委任 (Domain-Wide Delegation)
Google Cloud 上のサービスアカウントを使用。GAS側で JWT (JSON Web Token) を生成し、指定した面接官のメールアドレスになりすましてカレンダーを操作します。これにより、面接官個別のOAuth認証なしでシステムが予定を代行登録できます。

### 4.3 ステータス自動更新プロセッサ
`get_applicants` 実行時、カレンダー予約がされているがステータスが「調整中」のままのユーザーを検出し、自動的に「面接待ち」へステータスを更新する自己修復ロジックを備えています。

---

## 5. セキュリティ
- **環境変数の分離**: 秘密鍵やAPI URLは `.env.local` および GAS の プロパティサービスで管理。
- **CORS・認可**: GASのウェブアプリ設定によるアクセス制限。

## 6. 拡張性についての考慮
- **Phase A/B/C の区分**: 採用（A）から研修（B）、クローズ（C）へとPHASEを分けることで、将来的に研修管理ツールとしての拡張も容易な設計。
- **統計データの拡張**: `/reports` ページに `recharts` を導入済み。新しい指標の追加は、GAS側で集計するかフロントエンドで `useMemo` を追加するだけで対応可能。
