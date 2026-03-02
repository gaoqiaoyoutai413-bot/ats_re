import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

/**
 * Google Docs の共有URLからドキュメントのIDを抽出し、プレーンテキストでエクスポートして返す
 */
async function fetchGoogleDocText(url: string): Promise<string> {
    // URLからドキュメントIDを抽出
    // 対応パターン：
    //   https://docs.google.com/document/d/{ID}/edit
    //   https://docs.google.com/document/d/{ID}/view
    //   https://docs.google.com/document/d/{ID}
    const match = url.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
    if (!match) {
        throw new Error('Google Docs の URL が正しくありません。URLを確認してください。');
    }
    const docId = match[1];

    // テキスト形式でエクスポート（"リンクを知っている人全員が閲覧可能" の設定が必要）
    const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=txt`;

    const res = await fetch(exportUrl, { redirect: 'follow' });

    if (!res.ok) {
        if (res.status === 403) {
            throw new Error('ドキュメントにアクセスできません。Google ドキュメントの共有設定を「リンクを知っている人全員が閲覧可能」に変更してください。');
        }
        throw new Error(`Google Docs の取得に失敗しました (status: ${res.status})`);
    }

    const text = await res.text();
    if (!text || text.trim() === '') {
        throw new Error('ドキュメントの内容が空です。');
    }
    return text;
}

export async function POST(req: NextRequest) {
    if (!GEMINI_API_KEY) {
        return NextResponse.json({ error: 'GEMINI_API_KEY が設定されていません。.env.local を確認してください。' }, { status: 503 });
    }

    try {
        const body = await req.json();
        let transcript: string = body.transcript || '';

        // Google Docs URL が渡された場合はそちらを優先してテキスト取得
        if (body.googleDocsUrl && body.googleDocsUrl.trim() !== '') {
            try {
                transcript = await fetchGoogleDocText(body.googleDocsUrl.trim());
            } catch (e: any) {
                return NextResponse.json({ error: e.message }, { status: 400 });
            }
        }

        if (!transcript || transcript.trim() === '') {
            return NextResponse.json({ error: 'テキストが空です' }, { status: 400 });
        }

        const prompt = `
あなたは優秀な採用担当者です。以下は1次面接の文字起こしテキストです。
このテキストを読み込み、以下の評価項目を"できる限り"埋めてください。
判断できない・情報が不足している項目は空文字列 "" にしてください。

必ず以下のJSON形式のみで返答してください（余分な説明文・マークダウン記法は不要です）：
{
  "grade": "学年（例: 大学3年、M1など）",
  "graduate_year": "卒業予定年（例: 2026年）",
  "motivation": "原動力の強さと方向性についての評価コメント（軸・主体性）",
  "grit": "グリット力（粘り強さ・やり抜く力）についての評価コメント",
  "client_aptitude": "クライアントワーク適性についての評価コメント",
  "intelligence_ai": "地頭の良さとAIへの感度・関心についての評価コメント",
  "vexum_fit": "VEXUM（AI活用・コンサル会社）へのカルチャーフィットについての評価コメント"
}

面接の文字起こし：
---
${transcript.slice(0, 12000)}
---
`;

        const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        temperature: 0.3,
                        maxOutputTokens: 2048,
                    }
                }),
            }
        );

        if (!res.ok) {
            const errText = await res.text();
            return NextResponse.json({ error: 'Gemini API エラー: ' + errText }, { status: 500 });
        }

        const geminiData = await res.json();
        const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

        // JSONを抽出（余分な文字が含まれている場合に対応）
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            return NextResponse.json({ error: 'AIの返答からJSONを抽出できませんでした', raw: rawText }, { status: 500 });
        }

        const parsed = JSON.parse(jsonMatch[0]);
        return NextResponse.json({ result: parsed });

    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
