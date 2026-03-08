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
このテキストを丁寧に読み込み、以下の評価項目を"できる限り詳細に"埋めてください。
判断できない・情報が不足している項目は空文字列 "" にしてください。

【重要な記述ルール】
- 各評価コメントは最低でも3〜5文程度で、具体的なエピソードや発言を引用しながら詳細に記述してください。
- 「〜と感じた」のような曖昧な表現ではなく、面接内での具体的な発言内容や行動を根拠として記述してください。
- 評価の結論だけでなく、「なぜそう評価したか」の理由も必ず含めてください。
- 良い点と懸念点の両方があれば、両方記述してください。

必ず以下のJSON形式のみで返答してください（余分な説明文・マークダウン記法は不要です）：
{
  "grade": "大学名と学年（例: 東京大学 3年、慶應義塾大学 M1など）。面接内で言及があれば記載。",
  "graduate_year": "卒業予定年（例: 2026年）。面接内で言及があれば記載。",
  "motivation": "原動力の強さと方向性（軸・主体性）についての詳細な評価。何が本人を動かしているか、将来のビジョンや軸は明確か、主体的に行動した経験はあるか等を、面接中の具体的な発言を引用しながら3〜5文以上で記述。",
  "motivation_score": "1〜5の整数。原動力の強さと方向性のスコア。5=非常に高い、4=高い、3=普通、2=やや低い、1=低い",
  "grit": "グリット力（粘り強さ・やり抜く力）についての詳細な評価。困難に直面した際の対応や、長期間コミットした経験、挫折からの立ち直りなどを、面接中の具体的なエピソードを引用しながら3〜5文以上で記述。",
  "grit_score": "1〜5の整数。グリット力のスコア。5=非常に高い、4=高い、3=普通、2=やや低い、1=低い",
  "client_aptitude": "クライアントワーク適性についての詳細な評価。対人コミュニケーション力、傾聴力、相手のニーズを汲み取る力、プレゼン・報告の経験などを、面接中の具体的な発言やエピソードを引用しながら3〜5文以上で記述。",
  "client_aptitude_score": "1〜5の整数。クライアントワーク適性のスコア。5=非常に高い、4=高い、3=普通、2=やや低い、1=低い",
  "intelligence_ai": "地頭の良さとAIへの感度・関心についての詳細な評価。論理的思考力、構造的な説明力、AIツールの活用経験や学習意欲などを、面接中の具体的な発言を引用しながら3〜5文以上で記述。",
  "intelligence_ai_score": "1〜5の整数。地頭とAIへの感度のスコア。5=非常に高い、4=高い、3=普通、2=やや低い、1=低い",
  "vexum_fit": "VEXUM（AI活用コンサルティング会社）へのカルチャーフィットについての詳細な評価。スタートアップ志向、成長意欲、チームワーク、VEXUMの事業への共感度などを、面接中の具体的な発言を引用しながら3〜5文以上で記述。",
  "vexum_fit_score": "1〜5の整数。VEXUMカルチャーフィットのスコア。5=非常に高い、4=高い、3=普通、2=やや低い、1=低い"
}

面接の文字起こし：
---
${transcript.slice(0, 30000)}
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
                        maxOutputTokens: 4096,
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
