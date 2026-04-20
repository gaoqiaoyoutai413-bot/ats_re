# ATS セットアップガイド

このシステムは Google Calendar / Google Sheets / Slack / Gemini API などの外部連携を前提に動作します。公開リポジトリには実運用の設定値は含めず、以下は再構築用の一般化した手順としてまとめています。

## 1. Google Cloud コンソールの設定

1. [Google Cloud Console](https://console.cloud.google.com/) にアクセスします。
2. 新しいプロジェクトを作成するか、既存のプロジェクトを選択します。
3. **API とサービス > 有効な API とサービス** から以下の API を有効にします：
   - Google Sheets API
   - Google Calendar API
4. **IAM と管理 > サービス アカウント** に移動し、「サービス アカウントを作成」をクリックします。
5. サービスアカウント名を入力し、「完了」をクリックします。
6. 作成したサービスアカウントをクリックし、**キー** タブを選択します。
7. **鍵を追加 > 新しい鍵を作成** をクリックし、**JSON** 形式でダウンロードします。
   - この JSON ファイルに含まれる `client_id`, `client_email`, `private_key` を使用します。
8. サービスアカウントの **一意の ID (Unique ID / Client ID)** をメモしておきます。これはドメイン全体の委任設定で使用します。

## 2. Google Workspace 管理コンソールの設定

1. [Google Workspace 管理コンソール](https://admin.google.com/) (admin.google.com) に特権管理者でログインします。
2. **セキュリティ > アクセスとデータ管理 > API コントロール** に移動します。
3. **ドメイン全体の委任を管理** をクリックします。
4. **新しく追加** をクリックします。
5. **クライアント ID** フィールドに、先ほどメモしたサービスアカウントの「一意の ID」を入力します。
6. **OAuth スコープ** に以下の URL をカンマ区切りで入力します：
   - `https://www.googleapis.com/auth/calendar`
   - `https://www.googleapis.com/auth/calendar.events`
   - `https://www.googleapis.com/auth/calendar.freebusy`
   - `https://www.googleapis.com/auth/spreadsheets`
7. **承認** をクリックします。

## 3. Google Apps Script (GAS) の設定

1. スプレッドシートを作成し、**拡張機能 > Apps Script** を開きます。
2. `Code.gs` に提供されたコードを貼り付けます。
3. **プロジェクトの設定** (歯車アイコン) を開きます。
4. **スクリプト プロパティ** に以下を追加します：
   - `SERVICE_ACCOUNT_EMAIL`: ダウンロードした JSON の `client_email`
   - `SERVICE_ACCOUNT_PRIVATE_KEY`: ダウンロードした JSON の `private_key` ( `\n` をそのまま含める)
5. `setup` 関数を実行して、シートを初期化します。
6. **デプロイ > 新しいデプロイ** を選択し、種類を「ウェブアプリ」にします。
   - 実行ユーザー: `自分`
   - アクセスできるユーザー: `全員` (APIとして使用するため)
7. 発行された **ウェブアプリ URL** を Next.js の `.env.local` に `NEXT_PUBLIC_GAS_API_URL` として設定します。

## 4. Next.js の設定

1. ルートディレクトリに `.env.local` を作成します。
   ```env
   NEXT_PUBLIC_GAS_API_URL=あなたのGASウェブアプリURL
   GEMINI_API_KEY=あなたのGemini APIキー
   NEXT_PUBLIC_ADMIN_EMAIL=管理者メールアドレス
   NEXT_PUBLIC_ADMIN_SLACK_ID=管理者のSlackユーザーID
   NEXT_PUBLIC_FINAL_INTERVIEWER_A=最終面接担当者Aのメールアドレス
   ```
2. `npm install` を実行し、`npm run dev` で起動します。

## 5. Slack Botの設定

### 5.1 Slack Appの作成とトークン取得
1. [Slack API](https://api.slack.com/apps) でBotアプリを作成します。
2. **OAuth & Permissions** で以下のBot Token Scopesを追加します：
   - `chat:write` - メッセージ送信
   - `commands` - スラッシュコマンド（任意）
3. ワークスペースにインストールし、**Bot User OAuth Token** を取得します。
4. GASのスクリプトプロパティに以下を追加します：
   - `SLACK_BOT_TOKEN`: Bot User OAuth Token
   - `SLACK_FINAL_INTERVIEW_CHANNEL`: 通知先チャンネルID

### 5.2 Interactivity の設定（Slackモーダル用）
1. Slack API管理画面 → 左メニュー **「Interactivity & Shortcuts」** を開きます。
2. Interactivity を **「On」** にします。
3. **Request URL** に GASの **Web App URL** を貼り付けて保存します。

> ⚠️ この設定がないと、Slackのボタンを押してもモーダルが開きません。

### 5.3 通知先チャンネルへのBot追加
1. 通知先Slackチャンネルを開きます。
2. メッセージ入力欄で `/invite @ボット名` を入力して送信します。

## 6. GASトリガーの設定

最終面接の1時間後に自動でSlack通知を送るためのトリガーを設定します。

1. GASエディタの左メニューから **時計アイコン（トリガー）** を開きます。
2. **「トリガーを追加」** をクリックします。
3. 以下のように設定して保存します：
   - 実行する関数: **`cronCheckFinalInterviews`**
   - イベントのソース: **時間主導型**
   - 時間ベースのトリガーのタイプ: **分ベースのタイマー**
   - 時間の間隔: **30分おき**

## 7. スプレッドシートの追加シート

### Teams シート
配属チームとリーダーの Slack ID を管理するシートです。手動で作成してください。

| team_name | leader_slack_id |
|:---|:---|
| Team Alpha | U01XXXXXX |
| Team Bravo | U02XXXXXX |
| Team Charlie | U03XXXXXX |
| Team Delta | U04XXXXXX |
| Team Echo | U05XXXXXX |

> チームの追加・変更・リーダーIDの更新はスプレッドシート上で行うだけでOKです（コード変更不要）。
