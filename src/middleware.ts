import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// 認証が必要な管理ページのパス
const PROTECTED_PATHS = ['/', '/calendar', '/reports', '/kpi', '/ad-media', '/attributes', '/requests'];

export function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // 管理ページかどうか判定（完全一致）
    const isProtected = PROTECTED_PATHS.includes(pathname);
    if (!isProtected) {
        return NextResponse.next();
    }

    // Cookie から認証トークンを確認
    const authToken = request.cookies.get('ats_admin_auth')?.value;
    if (authToken === 'authenticated') {
        return NextResponse.next();
    }

    // 未認証 → ログインページへリダイレクト
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
}

export const config = {
    matcher: ['/', '/calendar', '/reports', '/kpi', '/ad-media', '/attributes', '/requests'],
};
