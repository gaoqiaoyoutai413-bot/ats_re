"use client";

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
    ChevronLeft, ChevronRight, Clock, Video,
    CheckCircle2, Calendar, User, X, Check, Ban, Copy, Globe, Youtube, Music2
} from 'lucide-react';

// ─────────────────────────────────────────────────────────
// 定数・型定義
// ─────────────────────────────────────────────────────────
const SLOT_DURATION = 30; // 分 (面接自体の時間)
const PADDING_DURATION = 15; // 分 (面接前後のブロック時間)

const TIME_SLOTS: { h: number, m: number }[] = [];
for (let h = 9; h <= 21; h++) {
    for (let m of [0, 15, 30, 45]) {
        if (h === 21 && m > 30) continue; // 21:30が最終受付 (22:00終了)
        TIME_SLOTS.push({ h, m });
    }
}

type BusySlot = { start: string; end: string };
type BookingStep = 'calendar' | 'confirm' | 'done' | 'error';
type SelectedSlot = { iso: string; email: string };

// ─────────────────────────────────────────────────────────
// ヘルパー
// ─────────────────────────────────────────────────────────
function getYouTubeEmbedUrl(url: string) {
    if (!url) return "https://www.youtube.com/embed/jfKfPfyJRdk?autoplay=0&mute=1";
    const m1 = url.match(/youtu\.be\/([a-zA-Z0-9_-]+)/);
    if (m1) return `https://www.youtube.com/embed/${m1[1]}?autoplay=0&mute=1`;
    const m2 = url.match(/youtube\.com\/watch\?v=([a-zA-Z0-9_-]+)/);
    if (m2) return `https://www.youtube.com/embed/${m2[1]}?autoplay=0&mute=1`;
    return url;
}
function formatJa(date: Date, fmt: 'date' | 'time' | 'full' | 'weekday') {
    const y = date.getFullYear();
    const m = date.getMonth() + 1;
    const d = date.getDate();
    const wd = ['日', '月', '火', '水', '木', '金', '土'][date.getDay()];
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    if (fmt === 'date') return `${y}/${m}/${d}`;
    if (fmt === 'time') return `${hh}:${mm}`;
    if (fmt === 'weekday') return `${m}/${d}（${wd}）`;
    return `${y}年${m}月${d}日（${wd}） ${hh}:${mm}`;
}

function addDays(date: Date, n: number) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
}

/** 指定スロットが busy リストと重なるか判定（UTC ms で比較） */
function isSlotBusy(slotStartMs: number, slotEndMs: number, busyList: BusySlot[]): boolean {
    return busyList.some(b => {
        const bs = new Date(b.start).getTime();
        const be = new Date(b.end).getTime();
        // 重なり条件: slotStart < be AND slotEnd > bs
        return slotStartMs < be && slotEndMs > bs;
    });
}

/** 過去スロットか判定 */
function isPastSlot(slotStartMs: number): boolean {
    return slotStartMs <= Date.now() + 2 * 60 * 60 * 1000;
}

// ─────────────────────────────────────────────────────────
// メインページ（Suspenseの内側）
// ─────────────────────────────────────────────────────────
function SchedulePage() {
    const searchParams = useSearchParams();
    const applicantId = searchParams.get('applicant_id') ?? '';
    const applicantName = searchParams.get('name') ?? '';
    const applicantEmail = searchParams.get('email') ?? '';

    // .env.local の NEXT_PUBLIC_INTERVIEWER_EMAIL からカンマ区切りで面接官リストを生成
    const interviewersFromEnv = (process.env.NEXT_PUBLIC_INTERVIEWER_EMAIL ?? '')
        .split(',')
        .map(e => e.trim())
        .filter(e => e.length > 0);

    const [weekOffset, setWeekOffset] = useState(0);
    const [interviewers] = useState<string[]>(interviewersFromEnv); // .envから固定
    const [busyByInterviewer, setBusyByInterviewer] = useState<Record<string, BusySlot[]>>({});
    const [loading, setLoading] = useState(false);

    // 選択中の「時間のみ」（面接官未確定）
    const [selectedHourIso, setSelectedHourIso] = useState<string | null>(null);
    // 選択中の「時間 + 面接官」（確定済み）
    const [selectedSlot, setSelectedSlot] = useState<SelectedSlot | null>(null);

    const [step, setStep] = useState<BookingStep>('calendar');
    const [meetUrl, setMeetUrl] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [booking, setBooking] = useState(false);
    const [copied, setCopied] = useState(false);

    // 週の開始日（月曜日起点）
    const getWeekStart = useCallback(() => {
        const now = new Date();
        const day = now.getDay();
        const diff = day === 0 ? -6 : 1 - day;
        const monday = new Date(now);
        monday.setDate(now.getDate() + diff + weekOffset * 7);
        monday.setHours(0, 0, 0, 0);
        return monday;
    }, [weekOffset]);

    const weekStart = getWeekStart();
    const weekEnd = addDays(weekStart, 6);
    const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

    // FreeBusyデータ取得
    const fetchBusy = useCallback(async () => {
        if (interviewersFromEnv.length === 0) return;
        setLoading(true);
        setSelectedHourIso(null);
        setSelectedSlot(null);
        try {
            const res = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'get_slots',
                    emails: interviewersFromEnv, // .envから渡す
                    timeMin: weekStart.toISOString(),
                    timeMax: addDays(weekEnd, 1).toISOString(),
                }),
            });
            const data = await res.json();
            console.log('[fetchBusy] received:', data);
            if (data.busySlots) {
                setBusyByInterviewer(data.busySlots);
            }
        } catch (e) {
            console.error('FreeBusy取得失敗', e);
        } finally {
            setLoading(false);
        }
    }, [weekStart.toISOString()]);

    useEffect(() => { fetchBusy(); }, [fetchBusy]);

    // 選択された時間に対する各面接官の対応可否
    const availabilityForSelected = useCallback((iso: string): Record<string, boolean> => {
        const result: Record<string, boolean> = {};
        const slotStartMs = new Date(iso).getTime();
        const checkStartMs = slotStartMs - PADDING_DURATION * 60000;
        const checkEndMs = slotStartMs + SLOT_DURATION * 60000 + PADDING_DURATION * 60000;
        interviewers.forEach(email => {
            const busy = busyByInterviewer[email] || [];
            result[email] = !isSlotBusy(checkStartMs, checkEndMs, busy);
        });
        return result;
    }, [interviewers, busyByInterviewer]);

    // 時間帯タップ時の処理
    const handleHourClick = (iso: string) => {
        if (isPastSlot(new Date(iso).getTime())) return;
        // 誰か一人でも空いているか確認
        const avail = availabilityForSelected(iso);
        const anyAvailable = Object.values(avail).some(v => v);
        if (!anyAvailable) return; // 全員埋まっている場合は無視
        setSelectedHourIso(iso);
        setSelectedSlot(null); // 面接官選択をリセット
    };

    // 面接官選択
    const handleSelectInterviewer = (email: string) => {
        if (!selectedHourIso) return;
        setSelectedSlot({ iso: selectedHourIso, email });
    };

    // 予約確定
    const handleBook = async () => {
        if (!selectedSlot) return;
        setBooking(true);
        try {
            const startTime = selectedSlot.iso;
            const endTime = new Date(new Date(selectedSlot.iso).getTime() + SLOT_DURATION * 60000).toISOString();
            const res = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'book_event',
                    applicant_id: applicantId,
                    assignee_email: selectedSlot.email,
                    startTime,
                    endTime,
                    applicant_info: { name: applicantName, email: applicantEmail },
                    admin_email: process.env.NEXT_PUBLIC_ADMIN_EMAIL
                }),
            });
            const data = await res.json();
            if (data?.error) throw new Error(data.error);
            setMeetUrl(data.meet_url ?? '');
            setStep('done');
        } catch (e: any) {
            setErrorMsg(e.message);
            setStep('error');
        } finally {
            setBooking(false);
        }
    };

    // ─── 完了画面 ─────────────────────────────────────────
    if (step === 'done') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-[#0066FF] via-[#0044CC] to-[#003399] flex items-center justify-center p-6 lg:p-12">
                <div className="bg-white rounded-3xl shadow-2xl p-8 lg:p-12 max-w-5xl w-full text-center lg:text-left transition-all">
                    <div className="flex flex-col lg:flex-row gap-10 lg:gap-16">

                        {/* 左カラム：面接情報 */}
                        <div className="flex-[0.9] flex flex-col justify-center">
                            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center text-center mx-auto lg:mx-0 mb-6 shrink-0">
                                <CheckCircle2 className="w-10 h-10 text-green-500" />
                            </div>
                            <h2 className="text-2xl font-extrabold text-gray-900 mb-2">面接日程が確定しました！</h2>
                            <p className="text-gray-400 text-sm mb-6">確認メールをお送りしました</p>

                            <div className="bg-gray-50 rounded-2xl p-5 text-left space-y-3 mb-6">
                                <div className="flex items-center gap-3 text-sm font-semibold text-gray-800">
                                    <Calendar className="w-4 h-4 text-blue-500 flex-shrink-0" />
                                    {selectedSlot && formatJa(new Date(selectedSlot.iso), 'full')}〜
                                    {selectedSlot && formatJa(new Date(new Date(selectedSlot.iso).getTime() + SLOT_DURATION * 60000), 'time')}
                                </div>
                                <div className="flex items-center gap-3 text-sm text-gray-600">
                                    <User className="w-4 h-4 text-gray-400 flex-shrink-0" />
                                    担当: {selectedSlot?.email}
                                </div>
                            </div>

                            {meetUrl && (
                                <button onClick={() => {
                                    navigator.clipboard.writeText(meetUrl);
                                    setCopied(true);
                                    setTimeout(() => setCopied(false), 3000);
                                }}
                                    className="flex items-center justify-center gap-2 w-full bg-blue-600 text-white py-4 rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200 mb-3">
                                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                                    {copied ? 'リンクをコピーしました' : 'Meetのリンクをコピーする'}
                                </button>
                            )}
                            <p className="text-xs text-center lg:text-left text-gray-400">当日は上記のMeetリンクからご参加ください</p>
                        </div>

                        {/* 右カラム：コンテンツ宣伝セクション (新聞風デザイン) */}
                        <div className="flex-[1.1] border-t-4 lg:border-t-0 lg:border-l-4 border-double border-gray-900 pt-8 lg:pt-0 lg:pl-10 text-left relative z-10 w-full flex flex-col justify-center">
                            {/* ヘッダー部分 */}
                            <div className="flex items-end justify-between border-b-2 border-gray-900 pb-2 mb-6">
                                <h3 className="font-serif text-3xl font-black text-gray-900 tracking-tighter uppercase">
                                    The VEXUM Times
                                </h3>
                                <span className="text-xs font-bold text-gray-500 uppercase tracking-widest hidden sm:inline-block">
                                    SPECIAL EDITION
                                </span>
                            </div>

                            {/* メイン記事 (動画) */}
                            <div className="mb-6">
                                <p className="font-bold text-sm text-gray-900 mb-2 font-serif leading-tight flex items-center gap-2">
                                    <span className="bg-gray-900 text-white px-2 py-0.5 text-[10px] whitespace-nowrap">PICK UP</span>
                                    面接前にチェックしたい最新トピック
                                </p>
                                <div className="w-full aspect-video bg-[#ebe7e0] border border-gray-400 p-1.5 shadow-sm relative">
                                    <iframe
                                        className="absolute inset-[6px] w-[calc(100%-12px)] h-[calc(100%-12px)]"
                                        src={getYouTubeEmbedUrl(process.env.NEXT_PUBLIC_PROMO_YOUTUBE_URL || '')}
                                        title="Company Introduction Video"
                                        frameBorder="0"
                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                        allowFullScreen
                                    ></iframe>
                                </div>
                            </div>

                            {/* サブ記事 (リンク) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-gray-300 pt-6">
                                <a href={process.env.NEXT_PUBLIC_PROMO_WEBSITE_URL || "https://vexum.co.jp"} target="_blank" rel="noreferrer" className="block group">
                                    <div className="flex items-center gap-2 mb-2 text-gray-900">
                                        <Globe className="w-4 h-4 flex-shrink-0 text-blue-500" />
                                        <h4 className="font-black text-sm font-serif group-hover:underline decoration-2 underline-offset-2">公式WEBサイト</h4>
                                    </div>
                                    <p className="text-xs text-gray-600 leading-relaxed text-balance">
                                        株式会社VEXUMの事業内容や、個性豊かなメンバー紹介、私たちが目指すミッションやビジョンを詳しく掲載しています。ぜひ面接前にご覧いただき、私たちのカルチャーに触れてみてください。
                                    </p>
                                </a>
                                <a href={process.env.NEXT_PUBLIC_PROMO_TIKTOK_URL || "https://www.tiktok.com"} target="_blank" rel="noreferrer" className="block group sm:border-l border-gray-300 sm:pl-6 border-t sm:border-t-0 pt-4 sm:pt-0">
                                    <div className="flex items-center gap-2 mb-2 text-gray-900">
                                        <Music2 className="w-4 h-4 flex-shrink-0" />
                                        <h4 className="font-black text-sm font-serif group-hover:underline decoration-2 underline-offset-2">TikTok公式</h4>
                                    </div>
                                    <p className="text-xs text-gray-600 leading-relaxed text-balance">
                                        社内のリアルな雰囲気や、日常の様子をショート動画でお届け中！社員のインタビューや、オフィスでのちょっとした裏話なども随時更新しています。フォロー＆いいねをお待ちしております。
                                    </p>
                                </a>
                            </div>
                        </div>

                    </div>
                </div>
            </div>
        );
    }

    // ─── エラー画面 ───────────────────────────────────────
    if (step === 'error') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-[#0066FF] to-[#003399] flex items-center justify-center p-6">
                <div className="bg-white rounded-3xl p-10 max-w-md w-full text-center">
                    <p className="text-4xl mb-4">⚠️</p>
                    <h2 className="text-xl font-bold text-gray-900 mb-3">予約に失敗しました</h2>
                    <p className="text-red-500 text-sm mb-6">{errorMsg}</p>
                    <button onClick={() => setStep('calendar')} className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold">
                        やり直す
                    </button>
                </div>
            </div>
        );
    }

    // ─── メインカレンダー ─────────────────────────────────
    const selectedAvailability = selectedHourIso ? availabilityForSelected(selectedHourIso) : null;

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#0055DD] via-[#0044BB] to-[#003399] relative overflow-hidden">


            <div className="relative z-10 font-sans">
                {/* ヘッダーセクション */}
                <div className="pt-16 pb-12 px-6 text-center text-white">
                    <div className="flex justify-center mb-8">
                        <div className="bg-white p-4 rounded-[1.5rem] shadow-2xl shadow-blue-900/40">
                            <img src="/logo.png" alt="VEXUM Logo" className="h-10 w-auto" />
                        </div>
                    </div>
                    <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest mb-6 border border-white/20">
                        <Calendar className="w-3 h-3" /> Interview Scheduling
                    </div>
                    <h1 className="text-2xl md:text-4xl font-black mb-3 leading-tight tracking-tight">面接日程のご選択</h1>
                    <p className="text-blue-100 text-sm max-w-md mx-auto leading-relaxed font-medium">
                        {applicantName && <span className="font-bold underline decoration-blue-400 underline-offset-4">{applicantName} さん、</span>}
                        ご都合の良い日時を下記カレンダーからお選びください。
                    </p>
                </div>

                <div className="max-w-6xl mx-auto px-4 py-6 flex gap-5">

                    {/* ─ 左: カレンダー ─ */}
                    <div className="flex-1 min-w-0">
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            {/* 週ナビ */}
                            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
                                <button
                                    onClick={() => setWeekOffset(w => w - 1)}
                                    disabled={weekOffset <= 0}
                                    className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 disabled:opacity-30 transition-colors"
                                >
                                    <ChevronLeft className="w-4 h-4 text-gray-500" />
                                </button>
                                <div className="text-center">
                                    <p className="text-sm font-bold text-gray-900">
                                        {formatJa(weekStart, 'weekday')} 〜 {formatJa(weekEnd, 'weekday')}
                                    </p>
                                    <p className="text-[10px] text-gray-400">時間帯をクリックして担当者の空きを確認</p>
                                </div>
                                <button
                                    onClick={() => setWeekOffset(w => w + 1)}
                                    className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
                                >
                                    <ChevronRight className="w-4 h-4 text-gray-500" />
                                </button>
                            </div>

                            {/* 凡例 */}
                            <div className="flex items-center gap-4 px-5 py-2 bg-gray-50 border-b border-gray-100 text-[10px] text-gray-500">
                                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-blue-100 border border-blue-200 inline-block" /> 空きあり</span>
                                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-blue-600 inline-block" /> 選択中</span>
                                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-gray-100 inline-block" /> 全員埋まり</span>
                            </div>

                            {/* グリッド */}
                            <div className="p-4 overflow-x-auto">
                                <div className="grid grid-cols-7 gap-1 min-w-[560px]">
                                    {/* 曜日ヘッダー */}
                                    {days.map(d => {
                                        const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                                        const isToday = formatJa(d, 'date') === formatJa(new Date(), 'date');
                                        return (
                                            <div key={d.toISOString()} className="text-center pb-2 border-b border-gray-100">
                                                <div className={`text-[10px] font-bold mb-1 ${isWeekend ? 'text-blue-500' : 'text-gray-400'}`}>
                                                    {['日', '月', '火', '水', '木', '金', '土'][d.getDay()]}
                                                </div>
                                                <div className={`w-6 h-6 rounded-full flex items-center justify-center mx-auto text-[11px] font-bold ${isToday ? 'bg-blue-600 text-white' : isWeekend ? 'text-blue-600' : 'text-gray-700'}`}>
                                                    {d.getDate()}
                                                </div>
                                            </div>
                                        );
                                    })}

                                    {/* スロットグリッド */}
                                    {days.map(d => (
                                        <div key={d.toISOString()} className="space-y-1 pt-2">
                                            {TIME_SLOTS.map(({ h, m }) => {
                                                const slotStart = new Date(d);
                                                slotStart.setHours(h, m, 0, 0);
                                                const slotStartMs = slotStart.getTime();
                                                const checkStartMs = slotStartMs - PADDING_DURATION * 60000;
                                                const checkEndMs = slotStartMs + SLOT_DURATION * 60000 + PADDING_DURATION * 60000;
                                                const iso = slotStart.toISOString();
                                                const past = isPastSlot(slotStartMs);

                                                // 誰か一人でも空いているか
                                                const anyAvailable = !past && interviewers.some(email => {
                                                    const busy = busyByInterviewer[email] || [];
                                                    return !isSlotBusy(checkStartMs, checkEndMs, busy);
                                                });

                                                const availableCount = past ? 0 : interviewers.filter(email => {
                                                    const busy = busyByInterviewer[email] || [];
                                                    return !isSlotBusy(checkStartMs, checkEndMs, busy);
                                                }).length;

                                                const isSelectedHour = selectedHourIso === iso;

                                                if (loading) {
                                                    return <div key={`${h}-${m}`} className="h-6 bg-gray-50 rounded animate-pulse" />;
                                                }

                                                return (
                                                    <button
                                                        key={`${h}-${m}`}
                                                        onClick={() => handleHourClick(iso)}
                                                        disabled={!anyAvailable}
                                                        className={`w-full rounded-lg text-[9px] font-bold transition-all leading-tight py-1 px-0.5 ${isSelectedHour
                                                            ? 'bg-blue-600 text-white shadow-md shadow-blue-200 ring-2 ring-blue-400'
                                                            : anyAvailable
                                                                ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-100'
                                                                : 'bg-gray-50 text-gray-200 cursor-not-allowed border border-transparent'
                                                            }`}
                                                    >
                                                        <div>{String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}</div>
                                                        {anyAvailable && (
                                                            <div className={`text-[7px] ${isSelectedHour ? 'opacity-80' : 'opacity-60'}`}>
                                                                {availableCount}/{interviewers.length}人
                                                            </div>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {interviewers.length === 0 && !loading && (
                            <div className="mt-4 text-center text-sm text-amber-600 bg-amber-50 rounded-xl p-4 border border-amber-100">
                                ⚠️ <code>.env.local</code> の <code>NEXT_PUBLIC_INTERVIEWER_EMAIL</code> に面接官のメールアドレスを設定してください。
                            </div>
                        )}
                    </div>

                    {/* ─ 右: サイドパネル ─ */}
                    <div className="w-64 flex-shrink-0 space-y-4">
                        {/* 担当者リスト */}
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
                                <p className="text-xs font-bold text-gray-600 flex items-center gap-1.5">
                                    <User className="w-3.5 h-3.5" /> 担当者リスト
                                </p>
                                {!selectedHourIso && (
                                    <p className="text-[10px] text-gray-400 mt-0.5">← 時間帯を選ぶと空きが表示されます</p>
                                )}
                            </div>

                            <div className="p-3 space-y-2">
                                {interviewers.length === 0 && loading && (
                                    Array.from({ length: 3 }, (_, i) => (
                                        <div key={i} className="h-12 bg-gray-50 rounded-xl animate-pulse" />
                                    ))
                                )}
                                {interviewers.map((email, idx) => {
                                    const isAvailable = selectedAvailability ? selectedAvailability[email] : null;
                                    const isChosen = selectedSlot?.email === email && selectedSlot?.iso === selectedHourIso;
                                    const avatarColors = [
                                        'from-blue-500 to-cyan-400',
                                        'from-violet-500 to-purple-400',
                                        'from-emerald-500 to-teal-400',
                                    ];
                                    return (
                                        <div key={email}>
                                            <div className={`rounded-xl p-3 border transition-all ${isChosen
                                                ? 'border-blue-500 bg-blue-50 shadow-sm shadow-blue-100'
                                                : isAvailable === true
                                                    ? 'border-green-200 bg-green-50'
                                                    : isAvailable === false
                                                        ? 'border-gray-100 bg-gray-50 opacity-60'
                                                        : 'border-gray-100 bg-white'
                                                }`}>
                                                <div className="flex items-center gap-2 mb-2">
                                                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 bg-gradient-to-br ${avatarColors[idx % 3]}`}>
                                                        {email.split('@')[0].substring(0, 2).toUpperCase()}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-[10px] text-gray-400">担当者 {idx + 1}</p>
                                                        <p className="text-xs font-semibold text-gray-800 truncate">{email.split('@')[0]}</p>
                                                    </div>
                                                    {/* 対応可否バッジ */}
                                                    {isAvailable === true && (
                                                        <span className="flex-shrink-0 flex items-center gap-0.5 text-[9px] font-bold text-green-600 bg-green-100 px-1.5 py-0.5 rounded-full">
                                                            <Check className="w-2.5 h-2.5" /> 対応可
                                                        </span>
                                                    )}
                                                    {isAvailable === false && (
                                                        <span className="flex-shrink-0 flex items-center gap-0.5 text-[9px] font-bold text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded-full">
                                                            <Ban className="w-2.5 h-2.5" /> 予定あり
                                                        </span>
                                                    )}
                                                </div>

                                                {/* 対応可の場合は「この人で予約」ボタン */}
                                                {isAvailable === true && !isChosen && (
                                                    <button
                                                        onClick={() => handleSelectInterviewer(email)}
                                                        className="w-full py-1.5 text-[10px] font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                                                    >
                                                        この人で予約する
                                                    </button>
                                                )}
                                                {isChosen && (
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-[10px] font-bold text-blue-600 flex items-center gap-1">
                                                            <CheckCircle2 className="w-3 h-3" /> 選択中
                                                        </span>
                                                        <button
                                                            onClick={() => setSelectedSlot(null)}
                                                            className="text-[10px] text-gray-400 hover:text-gray-600"
                                                        >
                                                            変更
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 予約確定パネル */}
                        {selectedSlot && (
                            <div className="bg-white rounded-2xl shadow-sm border border-blue-100 p-4">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">予約内容</p>
                                <div className="space-y-2 mb-4">
                                    <div className="flex items-start gap-2">
                                        <Calendar className="w-3.5 h-3.5 text-blue-500 mt-0.5 flex-shrink-0" />
                                        <div>
                                            <p className="text-xs font-bold text-gray-900">{formatJa(new Date(selectedSlot.iso), 'full')}</p>
                                            <p className="text-[10px] text-gray-400">
                                                〜 {formatJa(new Date(new Date(selectedSlot.iso).getTime() + SLOT_DURATION * 60000), 'time')}（{SLOT_DURATION}分）
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <User className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                                        <p className="text-xs font-semibold text-gray-900 truncate">{selectedSlot.email}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Video className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                                        <p className="text-[10px] text-gray-600">Google Meet（自動発行）</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setStep('confirm')}
                                    className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold text-xs hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200"
                                >
                                    予約を確定する →
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* 確認モーダル */}
                {step === 'confirm' && selectedSlot && (
                    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-6">
                        <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8">
                            <div className="flex justify-between items-start mb-6">
                                <h3 className="text-lg font-extrabold text-gray-900">予約内容の確認</h3>
                                <button onClick={() => setStep('calendar')} className="text-gray-400 hover:text-gray-600">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="bg-gray-50 rounded-2xl p-5 space-y-3 mb-6">
                                <div className="flex items-start gap-3">
                                    <Calendar className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                                    <div>
                                        <p className="text-xs text-gray-400 font-medium">日時</p>
                                        <p className="text-sm font-bold text-gray-900">{formatJa(new Date(selectedSlot.iso), 'full')}</p>
                                        <p className="text-xs text-gray-400">〜 {formatJa(new Date(new Date(selectedSlot.iso).getTime() + SLOT_DURATION * 60000), 'time')}（{SLOT_DURATION}分）</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <User className="w-4 h-4 text-blue-500 flex-shrink-0" />
                                    <div>
                                        <p className="text-xs text-gray-400 font-medium">担当面接官</p>
                                        <p className="text-sm font-semibold text-gray-900">{selectedSlot.email}</p>
                                    </div>
                                </div>
                                {applicantName && (
                                    <div className="flex items-center gap-3">
                                        <User className="w-4 h-4 text-blue-500 flex-shrink-0" />
                                        <div>
                                            <p className="text-xs text-gray-400 font-medium">お名前</p>
                                            <p className="text-sm font-semibold text-gray-900">{applicantName}</p>
                                        </div>
                                    </div>
                                )}
                                <div className="flex items-center gap-3">
                                    <Video className="w-4 h-4 text-blue-500 flex-shrink-0" />
                                    <div>
                                        <p className="text-xs text-gray-400 font-medium">形式</p>
                                        <p className="text-sm font-semibold text-gray-900">Google Meet（オンライン）</p>
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={handleBook}
                                disabled={booking}
                                className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 transition-colors disabled:opacity-60 shadow-lg shadow-blue-200"
                            >
                                {booking ? (
                                    <>
                                        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                                        </svg>
                                        予約中...
                                    </>
                                ) : (
                                    <>✅ 予約を確定する</>
                                )}
                            </button>
                            <p className="text-center text-xs text-gray-400 mt-3">確定後、Google カレンダーに追加されます</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────
// エクスポート（Suspenseラップ必須 for useSearchParams）
// ─────────────────────────────────────────────────────────
export default function SchedulePageWrapper() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-[#F0F2F5] flex items-center justify-center">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
            </div>
        }>
            <SchedulePage />
        </Suspense>
    );
}
