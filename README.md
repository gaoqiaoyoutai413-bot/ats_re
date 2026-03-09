# VEXUM ATS — 次世代採用管理システム

> 応募受付から面接調整、AI評価、内定、オンボーディングまでを一気通貫で自動化する採用管理プラットフォーム

---

## ✨ 主な機能

### 📋 採用管理ダッシュボード
- **カンバンボード / テーブルビュー** — フェーズ別（選考中 / 入社・研修中 / クローズ）に応募者を管理
- **詳細ドロワー** — 応募者の評価コメント、5段階スコア、属性タグ（コア層/育成層/即戦力層/ライト層）を一画面で管理
- **インラインステータス変更** — リスト上で直接ステータスをプルダウンから変更可能
- **ファジー検索** — 名前・メール・ステータスで即座にフィルタリング

### 🤖 AI 自動解析
- **Gemini API 連携** — ワンクリックで面接内容をAIが自動解析
- **5段階スコアリング** — 原動力・グリット・クライアント適性・地頭/AI・VEXUM適正の5項目を自動採点
- **詳細コメント生成** — 面接中の発言を根拠にした3〜5文以上の評価文を各項目に自動入力

### 📅 面接日程調整
- **リアルタイム空き枠取得** — Google Calendar API で面接官のスケジュールを自動取得
- **Google Meet 自動発行** — 予約確定時にビデオ会議URLを自動生成＆カレンダー登録
- **1次/最終面接対応** — 面接タイプ別に担当者を自動振り分け（地域ベース）

### 💬 Slack 連携通知
- **最終面接調整中通知** — ステータス変更時に応募者情報・スコア・面接リンク付きのリッチ通知を自動送信
- **1時間後自動通知** — 最終面接終了1時間後に合否入力ボタン付き通知を自動送信（GASトリガー）
- **Slack モーダル評価** — Slack上のポップアップフォームから合否・配属チーム・コメントを直接入力→ATS即時反映
- **チームリーダーDM** — 採用決定時、配属先リーダーにSlack DMで自動通知

### 🚀 オンボーディング自動化
- **Google Workspace アカウント自動作成** — ドメイン全体の委任でアカウントを自動生成
- **Slack ワークスペース自動招待** — 内定者をSlackに自動招待
- **オンボーディングポータル** — 社員情報登録・銀行口座登録・シフト管理を一画面で完結

### 📊 レポート・KPI
- **選考ファネル** — 応募→面接→合格の歩留まりをグラフ化
- **媒体別分析** — 採用媒体ごとの応募数を円グラフで可視化
- **月間KPI目標管理** — 月ごとの目標設定と達成率の自動計算
- **CSV出力** — 月次実績データのエクスポート対応

---

## 🏗️ 技術スタック

| レイヤー | 技術 |
|:---|:---|
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS |
| **UI** | Lucide React (Icons), Recharts (Charts) |
| **Backend** | Google Apps Script (Web App) |
| **Database** | Google Sheets (Spreadsheet API) |
| **AI** | Gemini API (Google Generative Language) |
| **Calendar** | Google Calendar API, Google Meet |
| **Notification** | Slack API (Block Kit, Modals, Interactivity) |
| **Auth** | Service Account + Domain-Wide Delegation |

---

## 📁 プロジェクト構成

```
ATS/
├── src/
│   └── app/
│       ├── page.tsx              # メインダッシュボード
│       ├── calendar/page.tsx     # 面接カレンダー
│       ├── reports/page.tsx      # レポート・分析
│       ├── kpi/page.tsx          # KPI目標管理
│       ├── schedule/page.tsx     # 1次面接日程調整
│       ├── schedule/final/       # 最終面接日程調整
│       ├── login/page.tsx        # ログイン
│       ├── onboarding/page.tsx   # オンボーディングポータル
│       ├── entry-*/page.tsx      # 応募フォーム
│       └── api/
│           ├── gas/route.ts      # GAS APIプロキシ
│           ├── ai-analyze/       # AI解析APIルート
│           └── auth/route.ts     # 認証
├── gas/
│   └── Code.gs                   # Google Apps Script（バックエンド全般）
├── docs/
│   ├── TECHNICAL_DESIGN.md       # 技術設計書
│   ├── RECRUITMENT_FLOW.md       # 採用フロードキュメント
│   ├── SETUP_GUIDE.md            # セットアップガイド
│   ├── OPERATIONS_MANUAL.md      # 操作・運用マニュアル
│   └── USER_MANUAL.md            # ユーザーマニュアル
└── package.json
```

---

## ⚡ クイックスタート

### 前提条件
- Node.js 18+
- Google Cloud プロジェクト（Calendar API, Sheets API 有効化済み）
- Google Workspace 管理者権限（ドメイン全体の委任設定）
- Slack Bot（`chat:write` スコープ + Interactivity 有効）

### 1. インストール

```bash
git clone https://github.com/gaoqiaoyoutai413-bot/ATS_system.git
cd ATS_system
npm install
```

### 2. 環境変数の設定

`.env.local` を作成：

```env
NEXT_PUBLIC_GAS_API_URL=https://script.google.com/macros/s/xxxxx/exec
GEMINI_API_KEY=your-gemini-api-key
NEXT_PUBLIC_ADMIN_EMAIL=admin@example.com
NEXT_PUBLIC_ADMIN_SLACK_ID=U01XXXXXX
NEXT_PUBLIC_INTERVIEWER_EMAIL=interviewer1@example.com,interviewer2@example.com
NEXT_PUBLIC_FINAL_INTERVIEWER_A=final1@example.com
NEXT_PUBLIC_FINAL_INTERVIEWER_B=final2@example.com
```

### 3. GAS の設定

1. `gas/Code.gs` の内容を Google Apps Script エディタに貼り付け
2. スクリプトプロパティを設定：

| プロパティ | 値 |
|:---|:---|
| `SERVICE_ACCOUNT_EMAIL` | サービスアカウントの client_email |
| `SERVICE_ACCOUNT_PRIVATE_KEY` | サービスアカウントの private_key |
| `SLACK_BOT_TOKEN` | Slack Bot Token |
| `SLACK_FINAL_INTERVIEW_CHANNEL` | 通知先チャンネルID |
| `GOOGLE_DOMAIN` | Google Workspace ドメイン |

3. Web App としてデプロイ → URL を `.env.local` にセット

### 4. 起動

```bash
npm run dev
```

http://localhost:3000 でアクセスできます。

---

## 📖 ドキュメント

| ドキュメント | 内容 |
|:---|:---|
| [技術設計書](docs/TECHNICAL_DESIGN.md) | システム構成・データモデル・API設計・外部サービス連携 |
| [採用フロー](docs/RECRUITMENT_FLOW.md) | 応募〜入社までの全ステップ・ステータス遷移・自動化処理 |
| [セットアップガイド](docs/SETUP_GUIDE.md) | Google Cloud・GAS・Slack・トリガーの初期設定手順 |
| [操作マニュアル](docs/OPERATIONS_MANUAL.md) | 各画面のスクリーンショット付き操作手順 |
| [ユーザーマニュアル](docs/USER_MANUAL.md) | エンドユーザー向けの利用ガイド |

---

## 🔄 採用フロー概要

```
応募 ──► 1次面接調整中 ──► 1次面接待ち ──► 最終面接調整中 ──► 最終面接待ち
  │                │             │            │ Slack通知         │ 1h後Slack通知
  ▼                ▼             │            ▼                  ▼
1次前連絡不能    1次不合格       │      (リンク送付依頼)    Slackモーダル
                                │                          合否入力
                                │                              │
                                │          ┌───────────────────┤
                                │          ▼                    ▼
                                │    社員情報登録中          最終不合格
                                │    (リーダーDM通知)
                                │          │
                                ▼          ▼
                              研修開始待ち → 研修中 → 常駐前
```

---

## 📊 Google スプレッドシート構成

| シート名 | 用途 |
|:---|:---|
| **Applicants** | 応募者データ（ステータス・評価・スコア・面接日時） |
| **Staff** | 面接担当者マスタ |
| **KPI** | 月次KPI目標・実績 |
| **Teams** | チーム配属管理（チーム名・リーダーSlack ID） |

---

## 🛡️ セキュリティ

- API キー・トークンは `.env.local` と GAS スクリプトプロパティで管理（コードにハードコードしない）
- サービスアカウントによるドメイン委任でOAuth個別認証を不要に
- GAS Web App のアクセス制限による認可制御

---

## 📝 ライセンス

Private - VEXUM Inc.
