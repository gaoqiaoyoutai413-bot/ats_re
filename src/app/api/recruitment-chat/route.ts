import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY || "";

const DOC_FILES = [
  "docs/CURRENT_SYSTEM_OVERVIEW.md",
  "docs/CURRENT_RECRUITMENT_FLOW_DETAILED.md",
  "docs/HR_FLOW_TRANSCRIPT_20260319.md",
];

const EMBEDDED_KNOWLEDGE = `
[システム概要]
- ATSは応募者管理、面接日程調整、Slack通知、オンボーディング連携を行う。
- 主なステータスは 1次面接調整中/待ち、最終面接調整中/待ち、最終合格、社員情報登録中、研修開始待ち、研修中、常駐前、不合格系。
- 1次面接後リマインドは cronCheckFirstInterviews（既定1時間経過・未更新時）でSlack通知。
- 前日リマインドは cronNotifyTomorrowInterviews（翌日の1次/最終）でSlack通知。
- 最終合格の後、社員情報登録中への遷移時に契約書送付依頼（経理）とチームリーダー通知を送る運用。
- 社員情報登録中ではオンボーディング（Workspace発行、Slack招待、案内メール送信）を実行する。

[採用フロー]
1. 応募受付
2. 1次面接調整・実施
3. 合格者のみ最終面接調整・実施
4. 最終合格後に契約書送付依頼
5. 社員情報登録中へ遷移
6. 各種登録案内と受け入れ準備

[人事説明(2026-03-19)]
- 媒体応募後、テンプレ送付と日程調整リンク送付。
- 1次不合格は終了、合格は次工程へ。
- 面接合格後に配属チームを決定。
- 契約書は経理がGMOサインで送付し、署名確認後に社員情報登録中へ更新。
`.trim();

async function loadKnowledgeBase(): Promise<{ knowledge: string; loadedCount: number }> {
  const root = process.cwd();
  const chunks: string[] = [];
  let loadedCount = 0;
  for (const rel of DOC_FILES) {
    const p = path.join(root, rel);
    try {
      const text = await fs.readFile(p, "utf-8");
      chunks.push(`## Source: ${rel}\n${text}`);
      loadedCount++;
    } catch (e: any) {
      // デプロイ環境で読めないケースがあるため、失敗はプロンプトに含めない
    }
  }
  if (loadedCount === 0) {
    return { knowledge: EMBEDDED_KNOWLEDGE, loadedCount: 0 };
  }
  return { knowledge: chunks.join("\n\n"), loadedCount };
}

function fallbackAnswer(question: string): string {
  const q = (question || "").toLowerCase();
  if (!q.trim()) return "質問を入力してください。";
  if (q.includes("前日") && q.includes("リマインド")) {
    return "前日リマインドは `cronNotifyTomorrowInterviews` で1次・最終の両方を通知します。実行には日次トリガー設定が必要です。";
  }
  if (q.includes("1次") && (q.includes("1時間") || q.includes("リマインド"))) {
    return "1次面接後リマインドは `cronCheckFirstInterviews` が担当し、面接時刻から既定1時間以上かつ未送信フラグ時にSlack通知します。";
  }
  if (q.includes("社員情報登録中") && (q.includes("契約書") || q.includes("経理"))) {
    return "現行では社員情報登録中への遷移時に、経理への契約書送付依頼通知とチームリーダー通知を連携します。";
  }
  return "この質問は回答根拠の抽出が必要です。`GEMINI_API_KEY` を設定すると、フロー資料を参照した詳細回答が可能になります。";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const question = String(body?.question || "").trim();
    if (!question) {
      return NextResponse.json({ error: "質問が空です。" }, { status: 400 });
    }

    const kb = await loadKnowledgeBase();
    if (!GEMINI_API_KEY) {
      return NextResponse.json({
        answer: fallbackAnswer(question),
        model: "fallback",
        loadedDocs: kb.loadedCount,
      });
    }

    const prompt = [
      "あなたはATS運用の社内チャットボットです。",
      "必ず提供された資料のみを根拠に回答してください。",
      "不明な情報は推測せず「資料上は未確認」と明示してください。",
      "回答は日本語で、まず結論を1〜2文で述べ、その後に箇条書きで根拠を示してください。",
      "参照資料が一部不足していても、与えられた内容の範囲で必ず回答してください。",
      "",
      "### 参照資料",
      kb.knowledge.slice(0, 90000),
      "",
      "### ユーザー質問",
      question,
    ].join("\n");

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 1200 },
        }),
      }
    );

    if (!geminiRes.ok) {
      const err = await geminiRes.text();
      return NextResponse.json({ error: `Gemini APIエラー: ${err}` }, { status: 500 });
    }

    const data = await geminiRes.json();
    const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!answer) {
      return NextResponse.json({ error: "AI応答が空でした。" }, { status: 500 });
    }

    return NextResponse.json({ answer, model: "gemini-2.0-flash", loadedDocs: kb.loadedCount });
  } catch (e: any) {
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
