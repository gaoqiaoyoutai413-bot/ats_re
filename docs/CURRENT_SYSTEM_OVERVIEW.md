# ATS 現在機能概要

最終更新: 2026-03-18
対象ブランチ: `feature/major-update-20260318`

## 1. システム構成
- フロント: Next.js 管理画面
- バックエンド: Google Apps Script（`gas/Code.gs`）
- データ: Google Spreadsheet（`Applicants` / `KPI` / `Staff` / `Teams` / `ATS_Goals` / `処理ログ`）
- 外部連携: Slack API / Google Calendar API / Gmail / Google Workspace AdminDirectory / Gemini API

## 2. バックエンド API（主要アクション）
- `create_applicant`: 応募者作成（重複上書きロジックあり）
- `get_applicants`: 応募者一覧取得（ステータス自動補正あり）
- `update_applicant`: 応募者情報更新
- `book_event`: 面接予定作成（Google Calendar 連携）
- `notify_final_interview`: 最終面接調整依頼Slack通知
- `start_onboarding`: オンボーディング実行
- `send_rejection_email`: 不合格通知メール送信
- `get_ad_media_report`: 広告レポート取得
- `sync_kpi` / `set_kpi_goals`: KPI同期・目標設定

## 3. 応募者管理（Applicants）
- `createApplicant` で応募者を登録
- 同名かつPhase1（選考中）ステータスが既存にある場合、新規行追加せず既存行を上書き
- `getApplicants` 実行時の自動補正
  - `interview_date` があり、初期ステータスの場合 `1次面接待ち` に補正
  - `final_interview_date` があり、`最終面接調整中` の場合 `最終面接待ち` に補正

## 4. 面接予約・通知
- 1次/最終面接予約は `book_event`
- Google Calendar イベント作成
- シートの面接列更新
- 応募者へ確認メール送信
- 面接後リマインド
  - 1次面接後、一定時間未更新ならSlack通知
- 前日リマインド
  - 翌日の1次/最終面接予定をSlack通知（定期実行関数あり）

## 5. Slack モーダル運用
- 1次面接モーダル
  - 選択肢: 合格（最終面接調整中）/ 不合格 / 連絡不能
  - 合格時: 最終面接調整依頼を自動通知
  - 不合格時: 不合格メール送信
- 最終面接モーダル
  - 選択肢: `最終合格` / `最終不合格`
  - 最終合格時: 契約書送付依頼Slack通知
  - 最終不合格時: 不合格メール送信
- `view_submission` 二重実行防止あり（重複送信スキップ）

## 6. オンボーディング
- `社員情報登録中` への変更時に `start_onboarding` を実行
- 実行内容
  - Workspaceアカウント作成
  - Slack招待
  - 応募者へ案内メール送信（ログイン情報）
- 契約書送付依頼Slack通知はオンボーディングから分離済み（最終合格時に送信）

## 7. 契約書運用の自動化
- 最終合格時
  - 契約書送付依頼Slack通知（`ACCOUNTANT_SLACK_ID` 宛）

## 8. ダッシュボード / 分析画面
- ダッシュボード: 応募者一覧、詳細編集、ステータス更新
- 面接カレンダー: 1次/最終面接可視化
- レポート: ファネル・媒体・KPI表示
- 月間目標設定: KPI目標管理
- 広告レポート: 媒体実績分析
- 現状分析（旧: 属性レポート）
  - 対象月フィルタ
  - 属性別ファネル
  - 採用率・目標差分アラート
  - 必要応募数シミュレーション
  - 媒体×属性マトリクス
  - 面接官×属性歩留まり
  - リードタイム
  - 媒体費入力と簡易CPA
  - 着地予測

## 9. ステータス定義（要点）
- Phase A（選考中）
  - `1次面接調整中`, `1次面接待ち`, `最終面接調整中`, `最終面接待ち`, `最終合格`
- Phase B（採用後進行）
  - `社員情報登録中`, `研修開始待ち`, `研修中`, `常駐前`
- Phase C（クローズ）
  - `1次不合格`, `最終不合格`, `1次前連絡不能`, `最終前連絡不能`

## 10. 定期実行（主要）
- 1次面接後リマインド
- 翌日面接リマインド
- 契約書完了メール監視（毎時想定）
