"use client";

import React, { useEffect, useState } from 'react';
import Head from 'next/head';

export default function OnboardingPortal() {
    const [isSetupMode, setIsSetupMode] = useState(false);
    const [slackId, setSlackId] = useState('');
    const [email, setEmail] = useState('');
    const [copied, setCopied] = useState<string | null>(null);
    const [showSlackGuide, setShowSlackGuide] = useState(false);

    // TODO: 管理画面や環境変数でURLを設定できるようにしても良いですが、
    // ここではデモ的に.envから読み込むか、適当なデフォルト値を入れておきます。

    const registerUrl = process.env.NEXT_PUBLIC_REGISTER_URL || "#";
    const bankUrl = process.env.NEXT_PUBLIC_BANK_URL || "#";
    const attendanceUrl = process.env.NEXT_PUBLIC_ATTENDANCE_URL || "#";

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const sid = params.get('slackId') || params.get('slack_id') || '';
        const em = params.get('email') || '';

        setSlackId(sid);
        setEmail(em);
        setIsSetupMode(true);
    }, []);

    const buildUrl = (baseUrl: string) => {
        if (!baseUrl || baseUrl === '#' || baseUrl === '') return '#';
        try {
            const url = new URL(baseUrl);
            if (slackId) url.searchParams.set('slack_id', slackId);
            if (email) url.searchParams.set('email', email);
            return url.toString();
        } catch (e) {
            return baseUrl;
        }
    };

    const copyToClipboard = (text: string, id: string) => {
        if (!text || text === '-') return;
        navigator.clipboard.writeText(text).then(() => {
            setCopied(id);
            setTimeout(() => setCopied(null), 2000);
        });
    };

    return (
        <div className="min-h-screen bg-[#0a0e1a] text-[#f1f5f9] font-sans relative overflow-x-hidden selection:bg-indigo-500/30">
            {/* Background effects */}
            <div className="fixed inset-0 pointer-events-none z-0">
                <div className="absolute rounded-full blur-[80px] opacity-30 w-[500px] h-[500px] bg-indigo-500 -top-[10%] -right-[5%] animate-[float_20s_ease-in-out_infinite]" />
                <div className="absolute rounded-full blur-[80px] opacity-30 w-[400px] h-[400px] bg-violet-500 -bottom-[10%] -left-[5%] animate-[float_20s_ease-in-out_infinite_-7s]" />
                <div className="absolute rounded-full blur-[80px] opacity-15 w-[300px] h-[300px] bg-cyan-500 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-[float_20s_ease-in-out_infinite_-14s]" />
            </div>

            {/* Grid pattern overlay */}
            <div
                className="fixed inset-0 pointer-events-none z-0"
                style={{
                    backgroundImage: `
                        linear-gradient(rgba(99, 102, 241, 0.03) 1px, transparent 1px),
                        linear-gradient(90deg, rgba(99, 102, 241, 0.03) 1px, transparent 1px)
                    `,
                    backgroundSize: '60px 60px'
                }}
            />

            <div className="relative z-10 max-w-[960px] mx-auto px-6 py-10 md:py-16">

                {/* User badge */}
                {isSetupMode && (
                    <div className="text-center mb-8 animate-[fadeInDown_0.6s_ease]">
                        <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[13px] text-indigo-400 backdrop-blur-md">
                            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-[pulse-dot_2s_ease-in-out_infinite]" />
                            <span>{email ? decodeURIComponent(email) : 'ログイン中'}</span>
                        </div>
                    </div>
                )}

                {/* Phase banner */}
                <div className={`flex items-center gap-3 px-5 py-4 rounded-xl mb-10 text-[13px] leading-relaxed animate-[fadeInDown_0.6s_ease] ${isSetupMode
                    ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-500'
                    : 'bg-indigo-500/10 border border-indigo-500/25 text-indigo-400'
                    }`}>
                    <span className="text-lg">{isSetupMode ? '✅' : '👋'}</span>
                    <span>
                        {isSetupMode
                            ? 'アカウント連携が完了しました。以下のステップを順番に進めてください。'
                            : <p>まずは下のフォームから情報を入力してください。<br />送信後、Slack 招待メールが届きます。</p>}
                    </span>
                </div>

                {/* Hero */}
                <div className="text-center mb-14 animate-[fadeInUp_0.8s_ease]">
                    <div className="text-[56px] mb-5 inline-block animate-[bounce-in_1s_ease_0.3s_both]">🚀</div>
                    <h1 className="text-3xl md:text-[42px] font-extrabold leading-tight mb-4 text-transparent bg-clip-text bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500">
                        オンボーディングポータル
                    </h1>
                    <p className="text-base text-slate-400 max-w-[520px] mx-auto leading-relaxed">
                        ようこそ！以下のステップを順番に完了して、セットアップを進めましょう。
                    </p>
                </div>

                {/* User Info Card */}
                {isSetupMode && (
                    <div className="bg-[#111827]/70 border border-indigo-500/20 rounded-2xl p-6 md:p-8 mb-10 backdrop-blur-xl animate-[fadeInUp_0.6s_ease_0.1s_both]">
                        <div className="text-[13px] font-semibold uppercase tracking-[1.5px] text-slate-500 mb-5">👤 あなたの情報</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="flex flex-col gap-1.5 justify-center">
                                <span className="text-xs text-slate-500 font-medium">Slack ID</span>
                                <button
                                    onClick={() => setShowSlackGuide(true)}
                                    className="px-4 py-2.5 bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 border border-indigo-500/30 hover:border-indigo-500/50 rounded-xl text-sm font-semibold transition-all w-full text-center"
                                >
                                    SlackメンバーIDの取得手順を見る
                                </button>
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <span className="text-xs text-slate-500 font-medium">メールアドレス</span>
                                <div className="flex items-center gap-2 p-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-mono text-slate-200 break-all">
                                    <span className="flex-1">{email ? decodeURIComponent(email) : '-'}</span>
                                    <button
                                        onClick={() => copyToClipboard(decodeURIComponent(email), 'email')}
                                        className={`shrink-0 px-2 py-1 text-[11px] rounded-md transition-all border ${copied === 'email'
                                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-500'
                                            : 'bg-transparent border-white/10 text-slate-400 hover:bg-indigo-500/15 hover:border-indigo-500 hover:text-indigo-400'
                                            }`}
                                    >
                                        {copied === 'email' ? '✓ コピー済' : 'コピー'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Steps label */}
                <div className="flex items-center gap-3 mb-7 animate-[fadeInUp_0.8s_ease_0.2s_both]">
                    <span className="text-[13px] font-semibold uppercase tracking-[1.5px] text-slate-500">Setup Steps</span>
                    <div className="flex-1 h-px bg-gradient-to-r from-indigo-500/30 to-transparent" />
                </div>

                {/* Cards */}
                <div className="flex flex-col gap-5">
                    {/* Step 1: Register */}
                    <Card
                        id="cardRegister"
                        href={buildUrl(registerUrl)}
                        locked={false}
                        step="Step 1"
                        title="社員登録"
                        desc="氏名・連絡先などの基本情報を登録します"
                        icon="📋"
                        colorClass="indigo"
                        delay="0.35s"
                    />

                    {/* Step 2: Bank */}
                    <Card
                        id="cardBank"
                        href={buildUrl(bankUrl)}
                        locked={false}
                        step="Step 2"
                        title="口座登録"
                        desc="給与振込先の銀行口座を登録します"
                        icon="🏦"
                        colorClass="emerald"
                        delay="0.5s"
                    />

                    {/* Step 3: Attendance */}
                    <Card
                        id="cardAttendance"
                        href={buildUrl(attendanceUrl)}
                        locked={false}
                        step="Step 3"
                        title="勤怠管理"
                        desc="出退勤の打刻と勤務時間の確認を行います"
                        icon="⏰"
                        colorClass="amber"
                        delay="0.65s"
                    />
                </div>

                {/* Footer */}
                <div className="mt-12 text-center animate-[fadeInUp_0.8s_ease_0.8s_both]">
                    <div className="inline-flex items-center gap-2 px-5 py-3 bg-white/5 border border-white/10 rounded-xl text-[13px] text-slate-400">
                        <span>❓</span>
                        <span>不明な点があれば、Slack で担当者にお問い合わせください</span>
                    </div>
                </div>

            </div>

            {/* Slack Guide Modal */}
            {showSlackGuide && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-[fadeIn_0.3s_ease]">
                    <div className="bg-[#1e293b] border border-indigo-500/30 rounded-3xl p-8 max-w-[600px] w-full max-h-[90vh] overflow-y-auto shadow-2xl">
                        <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
                            <span>📱</span> SlackメンバーIDの取得手順
                        </h2>

                        <div className="space-y-6 text-slate-300 text-sm leading-relaxed">
                            <div className="bg-white/5 p-4 rounded-xl border border-white/10">
                                <h3 className="text-indigo-400 font-bold mb-2">PC（Mac/Windows）の場合</h3>
                                <ol className="list-decimal pl-5 space-y-1.5">
                                    <li>Slackの画面左下、または右上にある「自分のアイコン（プロフィール画像）」をクリック</li>
                                    <li>メニューから「プロフィール」を選択</li>
                                    <li>画面右側に表示されたプロフィールの「その他（︙）」ボタンをクリック</li>
                                    <li>「メンバーIDをコピー」をクリック（Uから始まる文字列がコピーされます）</li>
                                    <li>各種登録フォームのSlack ID欄に貼り付けてください</li>
                                </ol>
                            </div>

                            <div className="bg-white/5 p-4 rounded-xl border border-white/10">
                                <h3 className="text-indigo-400 font-bold mb-2">スマートフォン（アプリ）の場合</h3>
                                <ol className="list-decimal pl-5 space-y-1.5">
                                    <li>画面下部の「あなた」タブをタップ</li>
                                    <li>画面右上の「プロフィールを表示（または編集）」をタップ</li>
                                    <li>画面下部の「メンバーIDをコピー」をタップ</li>
                                </ol>
                            </div>
                        </div>

                        <div className="mt-8 text-center flex gap-4 justify-center">
                            <button
                                onClick={() => setShowSlackGuide(false)}
                                className="px-6 py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors shadow-lg shadow-slate-900/50 flex items-center gap-2"
                            >
                                戻る
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style dangerouslySetInnerHTML={{
                __html: `
                @keyframes float {
                    0%, 100% { transform: translate(0, 0) scale(1); }
                    25% { transform: translate(30px, -30px) scale(1.05); }
                    50% { transform: translate(-20px, 20px) scale(0.95); }
                    75% { transform: translate(10px, -10px) scale(1.02); }
                }
                @keyframes bounce-in {
                    0% { opacity: 0; transform: scale(0.3); }
                    50% { opacity: 1; transform: scale(1.1); }
                    70% { transform: scale(0.9); }
                    100% { transform: scale(1); }
                }
                @keyframes pulse-dot {
                    0%, 100% { opacity: 1; transform: scale(1); }
                    50% { opacity: 0.6; transform: scale(0.8); }
                }
                @keyframes fadeInUp {
                    from { opacity: 0; transform: translateY(20px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes fadeInDown {
                    from { opacity: 0; transform: translateY(-10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            `}} />
        </div >
    );
}

function Card({ href, locked, step, title, desc, icon, colorClass, delay, id }: any) {
    const isIndigo = colorClass === 'indigo';
    const isEmerald = colorClass === 'emerald';
    const isAmber = colorClass === 'amber';

    const colorClasses = {
        indigo: { text: 'text-indigo-500', bg: 'bg-indigo-500', light: 'bg-indigo-500/15' },
        emerald: { text: 'text-emerald-500', bg: 'bg-emerald-500', light: 'bg-emerald-500/15' },
        amber: { text: 'text-amber-500', bg: 'bg-amber-500', light: 'bg-amber-500/15' },
    }[colorClass as 'indigo' | 'emerald' | 'amber'];

    return (
        <a
            id={id}
            href={href}
            className={`group relative flex items-center gap-6 p-6 md:p-8 bg-[#111827]/70 border border-indigo-500/20 rounded-2xl transition-all duration-300 backdrop-blur-xl overflow-hidden
                ${locked
                    ? 'opacity-40 pointer-events-none grayscale-[0.5]'
                    : `hover:bg-slate-800/80 hover:border-indigo-500/50 hover:-translate-y-0.5 hover:shadow-[0_0_40px_rgba(99,102,241,0.15)]`
                }
            `}
            style={{ animation: `fadeInUp 0.6s ease ${delay} both` }}
        >
            <div className={`absolute inset-y-0 left-0 w-1 ${colorClasses.bg} opacity-0 ${locked ? '' : 'group-hover:opacity-100'} transition-opacity`} />
            <div className={`shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-xl flex items-center justify-center text-[22px] md:text-[26px] ${colorClasses.light} ${colorClasses.text} transition-transform duration-300 ${locked ? '' : 'group-hover:scale-110 group-hover:-rotate-3'}`}>
                {icon}
            </div>
            <div className="flex-1 min-w-0">
                <div className={`text-[11px] font-bold uppercase tracking-[1.5px] ${colorClasses.text} mb-1`}>{step}</div>
                <div className="text-base md:text-lg font-bold mb-1">{title}</div>
                <div className="text-[13px] text-slate-400 leading-relaxed">{desc}</div>
            </div>

            {locked ? (
                <div className="text-xl opacity-60">🔒</div>
            ) : (
                <div className="hidden md:flex shrink-0 w-9 h-9 rounded-full bg-white/5 items-center justify-center transition-all duration-300 group-hover:bg-indigo-500/15 group-hover:translate-x-1">
                    <ArrowIcon className="w-4 h-4 stroke-slate-500 transition-colors group-hover:stroke-indigo-500" />
                </div>
            )}
        </a>
    );
}

function ArrowIcon(props: React.SVGProps<SVGSVGElement>) {
    return (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
            <path d="M5 12h14M12 5l7 7-7 7" />
        </svg>
    );
}

