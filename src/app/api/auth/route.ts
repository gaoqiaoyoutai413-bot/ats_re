import { NextResponse } from 'next/server';

export async function POST(request: Request) {
    const { password } = await request.json();
    const correctPassword = process.env.ADMIN_PASSWORD || 'admin';

    if (password === correctPassword) {
        const response = NextResponse.json({ success: true });
        response.cookies.set('ats_admin_auth', 'authenticated', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 60 * 60 * 24 * 7, // 7日間
            path: '/',
        });
        return response;
    }

    return NextResponse.json({ success: false, error: 'パスワードが正しくありません' }, { status: 401 });
}
