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
| `motivation_score` 〜 `vexum_fit_score` | 各5段階スコア（AI自動採点 or 手動入力） |
| `attributes` | 属性タグ（JSON形式: コア層/育成層/即戦力層/ライト層） |
| `assigned_team` | 配属候補チーム（Slackモーダルから入力） |
| `final_notification_sent` | 最終面接1時間後通知送信済みフラグ |

### 2.2 チームデータ（Teams シート）

| カラム名 | 説明 |
| :--- | :--- |
| `team_name` | チーム名（例: チーム尾山） |
| `leader_slack_id` | チームリーダーのSlackユーザーID |

> Teamsシートは Slackモーダルの配属チーム選択肢と、採用決定時のリーダーDM通知に使用されます。

---

## 3. API 設計 (GAS側)

GASの `doPost(e)` をエンドポイントとして、JSONペイロードの `action` パラメータによって以下の処理を振り分けます。

| アクション | 説明 |
| :--- | :--- |
| `create_applicant` | 外部フォームからの新規登録 |
| `get_applicants` | 全応募者一覧の取得（ステータス自動補正ロジック含む） |
| `update_applicant` | 評価内容やステータスの更新 |
| `get_slots` | Calendar APIを使用した空き枚の取得。終日予定の排除ロジックを含む。 |
| `book_event` | Google カレンダーへの予定登録と Google Meet 作成 |
| `notify_final_interview` | 最終面接調整中のSlack通知（応募者情報+リンク付き） |
| `start_onboarding` | オンボーディング処理（GWS作成・Slack招待・メール送信） |
| `send_rejection_email` | 不合格通知メールの自動送信 |

### 3.2 Slack インタラクティブ処理

`doPost` は Slackからの `payload` パラメータも受付けます（Interactivity）。

| タイプ | 処理 |
| :--- | :--- |
| `block_actions` (`btn_evaluate_final`) | 最終面接結果入力モーダルを開く |
| `view_submission` (`modal_evaluate_final`) | 合否・配属チームをスプレッドシートに反映 |

### 3.3 定期実行トリガー

| 関数名 | 概要 |
| :--- | :--- |
| `cronCheckFinalInterviews` | 最終面接開始から1時間経過した応募者を検出し、Slackに合否入力ボタン付き通知を送信 |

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

### 4.4 AI自動解析・スコアリング
- Gemini APIを使用した応募者評価のAI解析機能。
- 各評価項目（原動力・グリット・クライアント適性・地頭/AI・VEXUM適正）に対して詳細なコメントと**5段階スコア**を自動生成。
- `maxOutputTokens: 4096` で詳細な評価文を生成可能。

### 4.5 Slack通知・モーダルインタラクション
- **最終面接調整中通知**: ステータス変更時に応募者情報・スコア・面接リンク付きのBlock KitメッセージをSlackチャンネルに送信。
- **1時間後自動通知**: `cronCheckFinalInterviews` トリガーにより、最終面接終了1時間後に合否入力ボタン付き通知を自動送信。
- **Slackモーダル**: ボタンクリックでSlack内にポップアップフォームが開き、合否（内定/不合格）・配属チーム（Teamsシートから動的取得）・コメントを入力可能。
- **リーダーDM**: 採用決定時のみ、配属先チームリーダーにSlack DMで自動通知。

---

## 5. セキュリティ
- **環境変数の分離**: 秘密鍵やAPI URLは `.env.local` および GAS の プロパティサービスで管理。
- **CORS・認可**: GASのウェブアプリ設定によるアクセス制限。

## 6. 外部サービス連携

| サービス | 用途 |
| :--- | :--- |
| Google Calendar API | 面接日程調整・予約・空き枚取得 |
| Google Meet | ビデオ会議URL自動発行 |
| Google Admin SDK | Google Workspaceアカウント作成 |
| Slack API | チャンネル通知・DM・モーダル・ワークスペース招待 |
| Gemini API | AIによる応募者評価解析・スコアリング |
| MailApp (GAS) | 自動メール送信（日程調整・不合格・オンボーディング） |

## 7. 拡張性についての考慮
- **Phase A/B/C の区分**: 採用（A）から研修（B）、クローズ（C）へとPHASEを分けることで、将来的に研修管理ツールとしての拡張も容易な設計。
- **統計データの拡張**: `/reports` ページに `recharts` を導入済み。新しい指標の追加は、GAS側で集計するかフロントエンドで `useMemo` を追加するだけで対応可能。
- **Teamsシートによるチーム管理**: コードを変更せずにスプレッドシート上でチームの追加・変更・リーダーIDの更新が可能。
