"use client";

import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import MovingBackground from '@/components/MovingBackground';

export default function OnboardingPortal() {
    const [isSetupMode, setIsSetupMode] = useState(false);
    const [slackId, setSlackId] = useState('');
    const [email, setEmail] = useState('');
    const [copied, setCopied] = useState<string | null>(null);
    const [showSlackGuide, setShowSlackGuide] = useState(false);
    const [petals, setPetals] = useState<any[]>([]);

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

        const newPetals = Array.from({ length: 40 }).map((_, i) => ({
            id: i,
            left: Math.random() * 100,
            animationDuration: 6 + Math.random() * 10,
            animationDelay: Math.random() * 10,
            size: 8 + Math.random() * 10,
            rotation: Math.random() * 360,
        }));
        setPetals(newPetals);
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
        <div className="min-h-screen bg-pink-50 text-slate-800 font-sans relative overflow-x-hidden selection:bg-pink-300/50">
            {/* Moving Logo Background */}
            <MovingBackground opacity={0.03} />

            {/* Stream Background */}
            <div className="stream-bg" />

            {/* Sakura Petals */}
            {petals.map(p => (
                <div
                    key={p.id}
                    className="sakura absolute pointer-events-none z-0"
                    style={{
                        left: `${p.left}%`,
                        width: `${p.size}px`,
                        height: `${p.size}px`,
                        animationDuration: `${p.animationDuration}s`,
                        animationDelay: `${p.animationDelay}s`,
                        transform: `rotate(${p.rotation}deg)`
                    }}
                />
            ))}

            {/* Background effects */}
            <div className="fixed inset-0 pointer-events-none z-0">
                <div className="absolute rounded-full blur-[80px] opacity-40 w-[500px] h-[500px] bg-pink-300 -top-[10%] -right-[5%] animate-[float_20s_ease-in-out_infinite]" />
                <div className="absolute rounded-full blur-[80px] opacity-40 w-[400px] h-[400px] bg-rose-200 -bottom-[10%] -left-[5%] animate-[float_20s_ease-in-out_infinite_-7s]" />
                <div className="absolute rounded-full blur-[80px] opacity-30 w-[300px] h-[300px] bg-blue-100 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-[float_20s_ease-in-out_infinite_-14s]" />
            </div>

            {/* Grid pattern overlay */}
            <div
                className="fixed inset-0 pointer-events-none z-0"
                style={{
                    backgroundImage: `
                        linear-gradient(rgba(244, 114, 182, 0.15) 1px, transparent 1px),
                        linear-gradient(90deg, rgba(244, 114, 182, 0.15) 1px, transparent 1px)
                    `,
                    backgroundSize: '60px 60px'
                }}
            />

            <div className="relative z-10 max-w-[960px] mx-auto px-6 py-10 md:py-16">

                {/* User badge */}
                {isSetupMode && (
                    <div className="text-center mb-8 animate-[fadeInDown_0.6s_ease]">
                        <div className="inline-flex items-center gap-2 px-4 py-2 bg-pink-500/10 border border-pink-500/20 rounded-full text-[13px] text-pink-600 backdrop-blur-md font-bold">
                            <span className="w-2 h-2 bg-pink-500 rounded-full animate-[pulse-dot_2s_ease-in-out_infinite]" />
                            <span>{email ? decodeURIComponent(email) : 'ログイン中'}</span>
                        </div>
                    </div>
                )}

                {/* Phase banner */}
                <div className={`flex items-center gap-3 px-5 py-4 rounded-xl mb-10 text-[13px] leading-relaxed animate-[fadeInDown_0.6s_ease] ${isSetupMode
                    ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 font-medium'
                    : 'bg-pink-500/10 border border-pink-500/25 text-pink-700 font-medium'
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
                    <h1 className="text-3xl md:text-[42px] font-extrabold leading-tight mb-4 text-transparent bg-clip-text bg-gradient-to-br from-pink-500 via-rose-400 to-orange-400 drop-shadow-sm">
                        オンボーディングポータル
                    </h1>
                    <p className="text-base text-slate-600 max-w-[520px] mx-auto leading-relaxed font-medium">
                        ようこそ！以下のステップを順番に完了して、新しいスタートを切りましょう。
                    </p>
                </div>

                {/* User Info Card */}
                {isSetupMode && (
                    <div className="bg-white/80 border border-pink-200/50 rounded-2xl p-6 md:p-8 mb-10 backdrop-blur-xl shadow-xl shadow-pink-100/50 animate-[fadeInUp_0.6s_ease_0.1s_both]">
                        <div className="text-[13px] font-semibold uppercase tracking-[1.5px] text-slate-400 mb-5">👤 あなたの情報</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="flex flex-col gap-1.5 justify-center">
                                <span className="text-xs text-slate-500 font-medium">Slack ID</span>
                                <button
                                    onClick={() => setShowSlackGuide(true)}
                                    className="px-4 py-2.5 bg-pink-50 text-pink-600 hover:bg-pink-100 border border-pink-200 hover:border-pink-300 rounded-xl text-sm font-bold transition-all w-full text-center shadow-sm"
                                >
                                    SlackメンバーIDの取得手順を見る
                                </button>
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <span className="text-xs text-slate-500 font-medium">メールアドレス</span>
                                <div className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-700 break-all shadow-inner">
                                    <span className="flex-1 font-semibold">{email ? decodeURIComponent(email) : '-'}</span>
                                    <button
                                        onClick={() => copyToClipboard(decodeURIComponent(email), 'email')}
                                        className={`shrink-0 px-2 py-1 text-[11px] font-bold rounded-md transition-all border ${copied === 'email'
                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                                            : 'bg-white border-slate-200 text-slate-500 hover:bg-pink-50 hover:border-pink-200 hover:text-pink-600'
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
                    <span className="text-[13px] font-bold uppercase tracking-[1.5px] text-pink-400">Setup Steps</span>
                    <div className="flex-1 h-px bg-gradient-to-r from-pink-300 to-transparent" />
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
                    <div className="inline-flex items-center gap-2 px-5 py-3 bg-white/60 border border-pink-100 rounded-xl text-[13px] text-slate-600 shadow-sm backdrop-blur-sm font-medium">
                        <span>❓</span>
                        <span>不明な点があれば、Slack で担当者にお問い合わせください</span>
                    </div>
                </div>

            </div>

            {/* Slack Guide Modal */}
            {showSlackGuide && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/40 backdrop-blur-sm animate-[fadeIn_0.3s_ease]">
                    <div className="bg-white border border-pink-100 rounded-3xl p-8 max-w-[600px] w-full max-h-[90vh] overflow-y-auto shadow-2xl">
                        <h2 className="text-2xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                            <span>📱</span> SlackメンバーIDの取得手順
                        </h2>

                        <div className="space-y-6 text-slate-600 text-sm leading-relaxed">
                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                <h3 className="text-pink-600 font-bold mb-2">PC（Mac/Windows）の場合</h3>
                                <ol className="list-decimal pl-5 space-y-1.5 font-medium">
                                    <li>Slackの画面左下、または右上にある「自分のアイコン（プロフィール画像）」をクリック</li>
                                    <li>メニューから「プロフィール」を選択</li>
                                    <li>画面右側に表示されたプロフィールの「その他（︙）」ボタンをクリック</li>
                                    <li>「メンバーIDをコピー」をクリック（Uから始まる文字列がコピーされます）</li>
                                    <li>各種登録フォームのSlack ID欄に貼り付けてください</li>
                                </ol>
                            </div>

                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                <h3 className="text-pink-600 font-bold mb-2">スマートフォン（アプリ）の場合</h3>
                                <ol className="list-decimal pl-5 space-y-1.5 font-medium">
                                    <li>画面下部の「あなた」タブをタップ</li>
                                    <li>画面右上の「プロフィールを表示（または編集）」をタップ</li>
                                    <li>画面下部の「メンバーIDをコピー」をタップ</li>
                                </ol>
                            </div>
                        </div>

                        <div className="mt-8 text-center flex gap-4 justify-center">
                            <button
                                onClick={() => setShowSlackGuide(false)}
                                className="px-6 py-3 bg-pink-500 hover:bg-pink-600 text-white font-bold rounded-xl transition-colors shadow-lg shadow-pink-200 flex items-center gap-2"
                            >
                                戻る
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style dangerouslySetInnerHTML={{
                __html: `
                .sakura {
                    background-color: #fce7f3;
                    border-radius: 100% 0 100% 0;
                    box-shadow: inset -2px -2px 4px rgba(244, 114, 182, 0.4);
                    animation-name: fall;
                    animation-timing-function: linear;
                    animation-iteration-count: infinite;
                    opacity: 0.8;
                }
                @keyframes fall {
                    0% { transform: translateY(-10vh) translateX(0) rotate(0deg); opacity: 0; }
                    10% { opacity: 1; }
                    80% { opacity: 1; }
                    100% { transform: translateY(110vh) translateX(20vw) rotate(360deg); opacity: 0; }
                }
                .stream-bg {
                    position: fixed;
                    bottom: 0;
                    left: 0;
                    width: 200vw;
                    height: 15vh;
                    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 100' preserveAspectRatio='none'%3E%3Cpath d='M0,45 C150,0 250,90 500,45 C750,0 850,90 1000,45 L1000,100 L0,100 Z' fill='%23bae6fd' opacity='0.6'/%3E%3Cpath d='M0,65 C200,15 300,100 500,65 C700,30 800,85 1000,65 L1000,100 L0,100 Z' fill='%237dd3fc' opacity='0.4'/%3E%3C/svg%3E");
                    background-repeat: repeat-x;
                    background-size: 50% 100%;
                    animation: flow 15s linear infinite;
                    pointer-events: none;
                    z-index: 0;
                }
                @keyframes flow {
                    0% { transform: translateX(0); }
                    100% { transform: translateX(-50vw); }
                }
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
    const colorClasses = {
        indigo: { text: 'text-indigo-600', bg: 'bg-indigo-500', light: 'bg-indigo-100', border: 'border-indigo-100', hoverBorder: 'hover:border-indigo-300', shadow: 'hover:shadow-indigo-100' },
        emerald: { text: 'text-emerald-600', bg: 'bg-emerald-500', light: 'bg-emerald-100', border: 'border-emerald-100', hoverBorder: 'hover:border-emerald-300', shadow: 'hover:shadow-emerald-100' },
        amber: { text: 'text-amber-600', bg: 'bg-amber-500', light: 'bg-amber-100', border: 'border-amber-100', hoverBorder: 'hover:border-amber-300', shadow: 'hover:shadow-amber-100' },
    }[colorClass as 'indigo' | 'emerald' | 'amber'];

    return (
        <a
            id={id}
            href={href}
            className={`group relative flex items-center gap-6 p-6 md:p-8 bg-white/70 border ${colorClasses.border} rounded-2xl transition-all duration-300 backdrop-blur-xl overflow-hidden
                ${locked
                    ? 'opacity-40 pointer-events-none grayscale-[0.5]'
                    : `hover:bg-white/95 ${colorClasses.hoverBorder} hover:-translate-y-0.5 hover:shadow-xl ${colorClasses.shadow}`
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
                <div className="text-base md:text-lg font-extrabold text-slate-800 mb-1">{title}</div>
                <div className="text-[13px] font-medium text-slate-500 leading-relaxed">{desc}</div>
            </div>

            {locked ? (
                <div className="text-xl opacity-60">🔒</div>
            ) : (
                <div className="hidden md:flex shrink-0 w-9 h-9 rounded-full bg-slate-50 border border-slate-100 items-center justify-center transition-all duration-300 group-hover:bg-pink-50 group-hover:border-pink-200 group-hover:translate-x-1">
                    <ArrowIcon className="w-4 h-4 stroke-slate-400 transition-colors group-hover:stroke-pink-500" />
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

