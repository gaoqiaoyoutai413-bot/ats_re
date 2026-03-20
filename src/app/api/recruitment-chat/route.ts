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

async function loadKnowledgeBase(): Promise<string> {
  const root = process.cwd();
  const chunks: string[] = [];
  for (const rel of DOC_FILES) {
    const p = path.join(root, rel);
    try {
      const text = await fs.readFile(p, "utf-8");
      chunks.push(`## Source: ${rel}\n${text}`);
    } catch (e: any) {
      chunks.push(`## Source: ${rel}\n(読み込み失敗: ${String(e)})`);
    }
  }
  return chunks.join("\n\n");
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

    const knowledge = await loadKnowledgeBase();
    if (!GEMINI_API_KEY) {
      return NextResponse.json({
        answer: fallbackAnswer(question),
        model: "fallback",
      });
    }

    const prompt = [
      "あなたはATS運用の社内チャットボットです。",
      "必ず提供された資料のみを根拠に回答してください。",
      "不明な情報は推測せず「資料上は未確認」と明示してください。",
      "回答は日本語で、まず結論を1〜2文で述べ、その後に箇条書きで根拠を示してください。",
      "",
      "### 参照資料",
      knowledge.slice(0, 90000),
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

    return NextResponse.json({ answer, model: "gemini-2.0-flash" });
  } catch (e: any) {
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
