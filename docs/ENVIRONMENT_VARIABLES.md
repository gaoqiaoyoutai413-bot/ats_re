# 環境変数・Script Properties 一覧

このドキュメントは、現行実装で参照されている設定値を

- 必須
- 推奨
- 任意

の3分類で整理したものです。

本プロジェクトでは設定値が以下の2系統に分かれます。

- Next.js 側: `.env.local`
- Google Apps Script 側: `Script Properties`

---

## 1. 必須

### 1-1. Next.js (`.env.local`)

| キー | 用途 | 未設定時の影響 |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_GAS_API_URL` | Next.js から GAS Web App を呼ぶ API URL | 画面から GAS API を使う処理が動かない |
| `NEXT_PUBLIC_INTERVIEWER_EMAIL` | 1次面接の日程調整ページで使う面接官一覧（カンマ区切り） | 1次面接の予約枠が出ない |
| `NEXT_PUBLIC_APP_NAME` | アプリケーションの名称（例: Nexus ATS） | デフォルト名が表示される |
| `NEXT_PUBLIC_COMPANY_NAME` | 運営会社名（例: Nexus Inc.） | デフォルト名が表示される |

### 1-2. GAS (`Script Properties`)

| キー | 用途 | 未設定時の影響 |
| :--- | :--- | :--- |
| `SERVICE_ACCOUNT_EMAIL` | サービスアカウントの `client_email` | Calendar / Admin SDK の認証に失敗 |
| `SERVICE_ACCOUNT_PRIVATE_KEY` | サービスアカウントの秘密鍵 | Calendar / Admin SDK の認証に失敗 |
| `GOOGLE_DOMAIN` | 自動発行する Workspace アカウントのドメイン | オンボーディング時のアカウント作成に失敗 |
| `SLACK_BOT_TOKEN` | Slack 通知送信トークン | Slack 通知が送れない |
| `SLACK_FINAL_INTERVIEW_CHANNEL` | 最終面接通知、最終面接後通知の送信先 | 最終面接系の通知が送れない |

---

## 2. 推奨

### 2-1. Next.js (`.env.local`)

| キー | 用途 | 未設定時の影響 |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_ADMIN_EMAIL` | 面接予約時の管理者招待、オンボーディング補助送信先 | 一部メール送信時のフォールバック先が無くなる |
| `NEXT_PUBLIC_ADMIN_SLACK_ID` | オンボーディング実行時に管理者 Slack ID として渡す | 管理者通知まわりで不足する可能性あり |
| `NEXT_PUBLIC_FINAL_INTERVIEWER_A` | 最終面接担当者A | 東日本側のリンク生成に影響 |
| `NEXT_PUBLIC_FINAL_INTERVIEWER_B` | 最終面接担当者B | 東日本側のリンク生成に影響 |
| `NEXT_PUBLIC_FINAL_INTERVIEWER_C` | 最終面接担当者C | 西日本側のリンク生成に影響 |
| `NEXT_PUBLIC_FINAL_INTERVIEWER_D` | 最終面接担当者D | 西日本側のリンク生成に影響 |
| `NEXT_PUBLIC_FINAL_INTERVIEWER_E` | 最終面接担当者E | 西日本側のリンク生成に影響 |
| `NEXT_PUBLIC_FINAL_INTERVIEWER_F` | 最終面接担当者F | 西日本側のリンク生成に影響 |
| `GEMINI_API_KEY` | 面接文字起こしの AI 解析 | AI 自動解析が使えない |
| `ADMIN_PASSWORD` | 管理画面ログイン用パスワード | 未設定時は `admin` になる |

### 2-2. GAS (`Script Properties`)

| キー | 用途 | 未設定時の影響 |
| :--- | :--- | :--- |
| `SLACK_FIRST_INTERVIEW_CHANNEL` | 1次面接リマインド送信先 | 未設定時は `SLACK_FINAL_INTERVIEW_CHANNEL` にフォールバック |
| `ACCOUNTANT_SLACK_ID` | `最終合格` 時の契約書送付依頼先 | 契約書依頼が自動通知されない |
| `PORTAL_URL` | オンボーディングポータル URL | 案内メールにポータル URL を出せない |
| `REGISTRATION_APP_URL` | `PORTAL_URL` の代替 URL | ポータル案内の代替先 |
| `SLACK_INVITE_URL` | Slack 招待失敗時の代替参加リンク | メール文面の代替案内が弱くなる |
| `FINAL_INTERVIEWER_A` | GAS 側の最終面接担当者A | 最終面接リンク生成に影響 |
| `FINAL_INTERVIEWER_B` | GAS 側の最終面接担当者B | 最終面接リンク生成に影響 |
| `FINAL_INTERVIEWER_C` | GAS 側の最終面接担当者C | 最終面接リンク生成に影響 |
| `FINAL_INTERVIEWER_D` | GAS 側の最終面接担当者D | 最終面接リンク生成に影響 |
| `FINAL_INTERVIEWER_E` | GAS 側の最終面接担当者E | 最終面接リンク生成に影響 |
| `FINAL_INTERVIEWER_F` | GAS 側の最終面接担当者F | 最終面接リンク生成に影響 |
| `APP_BASE_URL` | GAS でのアプリ URL 生成に利用 | 通知文面やリンク生成に影響 |
| `FINAL_SCHEDULE_BASE_URL` | 最終面接予約ページのベース URL | 最終面接リンク生成に影響 |
| `SLACK_ADMIN_TOKEN` | Slack への管理者権限招待 | Slack 自動招待が失敗しやすくなる |

---

## 3. 任意

### 3-1. Next.js (`.env.local`)

| キー | 用途 | 未設定時の影響 |
| :--- | :--- | :--- |
| `GOOGLE_GENAI_API_KEY` | 社内チャット API 用の Gemini キー代替名 | `GEMINI_API_KEY` があれば不要 |
| `NEXT_PUBLIC_REGISTER_URL` | オンボーディングポータルの社員登録リンク | ボタンが `#` になる |
| `NEXT_PUBLIC_BANK_URL` | オンボーディングポータルの口座登録リンク | ボタンが `#` になる |
| `NEXT_PUBLIC_ATTENDANCE_URL` | オンボーディングポータルの勤怠登録リンク | ボタンが `#` になる |
| `NEXT_PUBLIC_PROMO_YOUTUBE_URL` | 予約ページの動画1 | 未設定時はデフォルトURLを使用 |
| `NEXT_PUBLIC_PROMO_YOUTUBE_URL_2` | 予約ページの動画2 | 未設定時はデフォルトURLを使用 |
| `NEXT_PUBLIC_PROMO_YOUTUBE_URL_3` | 予約ページの動画3 | 未設定時はデフォルトURLを使用 |
| `NEXT_PUBLIC_PROMO_WEBSITE_URL` | 予約ページの会社サイトリンク | 未設定時は既定URLを使用 |
| `NEXT_PUBLIC_PROMO_TIKTOK_URL` | 予約ページの TikTok リンク | 未設定時は既定URLを使用 |

### 3-2. GAS (`Script Properties`)

| キー | 用途 | 未設定時の影響 |
| :--- | :--- | :--- |
| `INTERVIEWER_EMAILS` | デバッグ・診断表示 | 実運用への影響は小さい |
| `AD_MEDIA_SPREADSHEET_ID` | 広告媒体レポート元シートID | 広告レポート機能が使えない |
| `AD_MEDIA_SHEET_NAME` | 広告媒体レポートのシート名 | 広告レポート機能が使えない |
| `FIRST_INTERVIEW_REMINDER_HOURS` | 1次面接後リマインドのしきい値 | 未設定時は `1` 時間 |
| `FIRST_INTERVIEW_REMINDER_INTERVAL_MINUTES` | 1次面接後リマインドの間隔 | 未設定時は `15` 分 |
| `SLACK_BUSINESS_CARD_CHANNEL` | 名刺発行依頼通知先 | 未設定時は別チャンネルへフォールバック |
| `SLACK_APPLICANT_CONFIRM_CHANNEL` | 応募者確認系通知先 | 未設定時は他チャンネルへフォールバック |
| `GEMINI_API_KEY` | GAS 側 AI 処理 | 未設定時は GAS 内の AI 処理が使えない |
| `GOOGLE_GENAI_API_KEY` | GAS 側 AI 処理の代替キー名 | `GEMINI_API_KEY` があれば不要 |
| `ORG_UNIT_PATH` | 新規 Workspace ユーザーの組織部門 | 未設定時は `/` |
| `DEFAULT_PASSWORD_LENGTH` | 初期パスワード長 | 未設定時は `12` |
| `APP_NAME` | GAS側のアプリケーション名 | `ATS` がデフォルト |
| `DEFAULT_TEAM_NAMES` | ダッシュボード等で使うチーム一覧（カンマ区切り） | コード内のデフォルト値を使用 |

---

## 4. 優先順位・補足

### GAS の最終面接担当者設定

GAS 側の最終面接担当者は、以下の順で参照されます。

1. `FINAL_INTERVIEWER_A`〜`F`
2. `NEXT_PUBLIC_FINAL_INTERVIEWER_A`〜`F`

そのため、GAS の Script Properties に設定があれば、Next.js 側の `.env.local` が空でも GAS 側リンク生成は動く可能性があります。

### オンボーディングに特に重要な設定

オンボーディング機能において特に重要なのは以下です。

- `SERVICE_ACCOUNT_EMAIL`
- `SERVICE_ACCOUNT_PRIVATE_KEY`
- `GOOGLE_DOMAIN`
- `NEXT_PUBLIC_ADMIN_EMAIL`
- `PORTAL_URL` または `REGISTRATION_APP_URL`
- `SLACK_ADMIN_TOKEN` または `SLACK_INVITE_URL`

### AI 解析系の設定

AI 系機能は本体業務とは分離されているため、未設定でも ATS 全体は利用可能です。

---

## 5. 参考

- [README.md](../README.md)
- [docs/SETUP_GUIDE.md](./SETUP_GUIDE.md)
- [gas/Code.gs](../gas/Code.gs)
