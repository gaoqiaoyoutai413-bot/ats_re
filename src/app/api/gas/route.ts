import { NextRequest, NextResponse } from 'next/server';

const GAS_URL = process.env.NEXT_PUBLIC_GAS_API_URL;

// キャッシュを一切行わず、常に最新データをGASから取得する
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: NextRequest) {
    if (!GAS_URL || GAS_URL.includes('YOUR_DEPLOYMENT_ID')) {
        return NextResponse.json({ error: 'GAS_API_URL が未設定です。.env.local を確認してください。' }, { status: 503 });
    }

    try {
        const body = await req.json();
        const res = await fetch(GAS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            // GAS はリダイレクトするので follow が必要
            redirect: 'follow',
        });
        const data = await res.json();
        return NextResponse.json(data);
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}

export async function GET() {
    if (!GAS_URL || GAS_URL.includes('YOUR_DEPLOYMENT_ID')) {
        return NextResponse.json({ error: 'GAS_API_URL が未設定です' }, { status: 503 });
    }
    try {
        const res = await fetch(GAS_URL, { redirect: 'follow' });
        const data = await res.json();
        return NextResponse.json(data);
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
