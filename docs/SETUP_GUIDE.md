# ATS セットアップガイド (ドメイン全体の委任)

このシステムは Google Workspace のドメイン全体の委任を行い、サービスアカウントが指定したユーザーになりすまして Google カレンダーを操作します。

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
   ```
2. `npm install` を実行し、`npm run dev` で起動します。
