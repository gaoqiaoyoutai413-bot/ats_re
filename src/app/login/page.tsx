'use client';

import React, { useState } from 'react';
import { Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function LoginForm() {
    const searchParams = useSearchParams();
    const from = searchParams.get('from') || '/';

    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const res = await fetch('/api/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password }),
            });
            const data = await res.json();
            if (data.success) {
                window.location.href = from;
            } else {
                setError(data.error || 'ログインに失敗しました');
            }
        } catch {
            setError('通信エラーが発生しました');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                {/* Logo */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center bg-white/10 backdrop-blur-sm p-4 rounded-2xl mb-4">
                        <img src="/logo.png" alt="VEXUM" className="h-8 w-auto" />
                    </div>
                    <h1 className="text-2xl font-black text-white tracking-tight">ATS 管理システム</h1>
                    <p className="text-blue-300/60 text-sm mt-1 font-medium">認証が必要です</p>
                </div>

                {/* Login Card */}
                <form onSubmit={handleLogin} className="bg-white/5 backdrop-blur-md border border-white/10 rounded-3xl p-8 shadow-2xl">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center">
                            <Lock className="w-5 h-5 text-blue-400" />
                        </div>
                        <div>
                            <p className="text-white font-bold text-sm">管理者ログイン</p>
                            <p className="text-blue-300/50 text-xs">パスワードを入力してください</p>
                        </div>
                    </div>

                    <div className="mb-6">
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="パスワード"
                            autoFocus
                            className="w-full bg-white/5 border border-white/10 text-white rounded-xl px-4 py-4 text-sm font-medium placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-transparent transition-all"
                        />
                    </div>

                    {error && (
                        <div className="mb-4 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-sm font-bold flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4" /> {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading || !password}
                        className={`w-full py-4 rounded-xl font-bold text-white flex items-center justify-center gap-2 transition-all ${loading || !password
                                ? 'bg-gray-600 cursor-not-allowed'
                                : 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/25 hover:-translate-y-0.5'
                            }`}
                    >
                        {loading ? (
                            <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> 認証中...</>
                        ) : (
                            <>ログイン <ArrowRight className="w-4 h-4" /></>
                        )}
                    </button>
                </form>

                <p className="text-center text-white/20 text-xs mt-6">
                    © VEXUM Inc. All rights reserved.
                </p>
            </div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white" />
            </div>
        }>
            <LoginForm />
        </Suspense>
    );
}
