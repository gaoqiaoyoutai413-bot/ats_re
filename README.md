# Portfolio ATS

応募受付、選考管理、日程調整、AI評価、オンボーディングまでを一気通貫で扱う ATS のサンプル実装です。就活用の公開を前提に、実在企業名・実名メモ・固有ロゴ・機密設定値は repo から切り離した状態に整えています。

## Features

- Next.js 14 + TypeScript による採用管理ダッシュボード
- Google Apps Script をバックエンドにした Google Sheets / Calendar 連携
- 面接文字起こしの AI 評価補助
- Slack 通知、面接リマインド、オンボーディング自動化
- レポート / KPI / 媒体分析 UI

## Stack

- Frontend: Next.js 14, React 18, TypeScript, Tailwind CSS
- Backend: Google Apps Script
- Data: Google Sheets
- Integrations: Google Calendar API, Slack API, Gemini API

## Local Setup

1. 依存関係を入れます。

```bash
npm install
```

2. `.env.example` をもとに `.env.local` を作ります。

3. 開発サーバーを起動します。

```bash
npm run dev
```

## Environment Variables

公開リポジトリには実値を含めず、サンプルだけを `.env.example` に置いています。主な設定値は次のとおりです。

- `NEXT_PUBLIC_GAS_API_URL`
- `GEMINI_API_KEY`
- `ADMIN_PASSWORD`
- `NEXT_PUBLIC_INTERVIEWER_EMAIL`
- `NEXT_PUBLIC_FINAL_INTERVIEWER_A` 〜 `F`

詳細は [docs/ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md) を参照してください。

## Documents

- [docs/TECHNICAL_DESIGN.md](docs/TECHNICAL_DESIGN.md)
- [docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md)
- [docs/ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md)
- [docs/LOCAL_START.md](docs/LOCAL_START.md)

## Notes For Public Release

- 実在企業名・社内向け運用メモ・文字起こし要約は削除済みです。
- 画像や環境変数は公開用ダミーに差し替えています。
- Google / Slack / GAS の連携には各自の環境で再設定が必要です。

## License

MIT
