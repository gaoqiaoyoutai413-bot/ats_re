"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
    Calendar, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock, Copy,
    Globe, Music2, Star, User, Video, X
} from 'lucide-react';

function getYouTubeEmbedUrl(url: string) {
    if (!url) return "https://www.youtube.com/embed/jfKfPfyJRdk?autoplay=0&mute=1";
    const m1 = url.match(/youtu\.be\/([a-zA-Z0-9_-]+)/);
    if (m1) return `https://www.youtube.com/embed/${m1[1]}?autoplay=0&mute=1`;
    const m2 = url.match(/youtube\.com\/watch\?v=([a-zA-Z0-9_-]+)/);
    if (m2) return `https://www.youtube.com/embed/${m2[1]}?autoplay=0&mute=1`;
    return url;
}

const SLOT_DURATION = 30;
const PADDING_DURATION = 15;

const TIME_SLOTS: { h: number, m: number }[] = [];
for (let h = 9; h <= 21; h++) {
    for (const m of [0, 30]) {
        if (h === 21 && m > 30) continue;
        TIME_SLOTS.push({ h, m });
    }
}

type BusySlot = { start: string; end: string };
type BookingStep = 'calendar' | 'confirm' | 'done' | 'error';
type SelectedSlot = { iso: string; email: string };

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

function toJSTString(date: Date): string {
    const y = date.getFullYear();
    const mo = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const h = String(date.getHours()).padStart(2, '0');
    const mi = String(date.getMinutes()).padStart(2, '0');
    const s = String(date.getSeconds()).padStart(2, '0');
    return `${y}-${mo}-${d}T${h}:${mi}:${s}+09:00`;
}

function isSlotBusy(slotStartMs: number, slotEndMs: number, busyList: BusySlot[]): boolean {
    return busyList.some(b => {
        const bs = new Date(b.start).getTime();
        const be = new Date(b.end).getTime();
        return slotStartMs < be && slotEndMs > bs;
    });
}

function isPastSlot(slotStartMs: number): boolean {
    const now = new Date();
    const earliest = new Date(now);
    earliest.setDate(now.getDate() + 1); // 翌日
    earliest.setHours(9, 0, 0, 0); // 翌朝9:00以降
    return slotStartMs < earliest.getTime();
}

function FinalSchedulePage() {
    const searchParams = useSearchParams();
    const applicantId = searchParams.get('applicant_id') ?? '';
    const applicantName = searchParams.get('name') ?? '';
    const applicantEmail = searchParams.get('email') ?? '';
    const interviewerEmailsParam = searchParams.get('interviewer_emails') ?? '';
    const legacyInterviewerEmail = searchParams.get('interviewer_email') ?? '';

    const interviewers = useMemo(() => {
        const parsed = interviewerEmailsParam
            .split(',')
            .map(email => email.trim())
            .filter(Boolean);
        if (parsed.length > 0) return parsed;
        return legacyInterviewerEmail ? [legacyInterviewerEmail] : [];
    }, [interviewerEmailsParam, legacyInterviewerEmail]);

    const [weekOffset, setWeekOffset] = useState(0);
    const [busyByInterviewer, setBusyByInterviewer] = useState<Record<string, BusySlot[]>>({});
    const [interviewerStats, setInterviewerStats] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(false);
    const [selectedHourIso, setSelectedHourIso] = useState<string | null>(null);
    const [selectedSlot, setSelectedSlot] = useState<SelectedSlot | null>(null);
    const [step, setStep] = useState<BookingStep>('calendar');
    const [meetUrl, setMeetUrl] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [booking, setBooking] = useState(false);
    const [copied, setCopied] = useState(false);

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

    const fetchBusy = useCallback(async () => {
        if (interviewers.length === 0) return;
        setLoading(true);
        setSelectedHourIso(null);
        setSelectedSlot(null);
        try {
            const res = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'get_slots',
                    emails: interviewers,
                    timeMin: weekStart.toISOString(),
                    timeMax: addDays(weekEnd, 1).toISOString(),
                }),
            });
            const data = await res.json();
            setBusyByInterviewer(data.busySlots || {});
            setInterviewerStats(data.stats || {});
        } catch (e) {
            console.error('FreeBusy取得失敗', e);
        } finally {
            setLoading(false);
        }
    }, [interviewers, weekStart.toISOString()]);

    useEffect(() => { fetchBusy(); }, [fetchBusy]);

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

    const handleHourClick = (iso: string) => {
        if (isPastSlot(new Date(iso).getTime())) return;
        const availability = availabilityForSelected(iso);
        const availableEmails = Object.entries(availability).filter(([_, ok]) => ok).map(([email]) => email);
        if (availableEmails.length === 0) return;

        let selectedEmail = availableEmails[0];
        let minCount = Infinity;
        availableEmails.forEach(email => {
            const count = interviewerStats[email] || 0;
            if (count < minCount) {
                minCount = count;
                selectedEmail = email;
            }
        });

        setSelectedHourIso(iso);
        setSelectedSlot({ iso, email: selectedEmail });
    };

    const handleSelectInterviewer = (email: string) => {
        if (!selectedHourIso) return;
        setSelectedSlot({ iso: selectedHourIso, email });
    };

    const handleBook = async () => {
        if (!selectedSlot) return;
        setBooking(true);
        try {
            const startTime = toJSTString(new Date(selectedSlot.iso));
            const endDate = new Date(new Date(selectedSlot.iso).getTime() + SLOT_DURATION * 60000);
            const endTime = toJSTString(endDate);
            const res = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'book_event',
                    interview_type: 'final',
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

    if (interviewers.length === 0) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-[#7C3AED] to-[#4C1D95] relative overflow-hidden flex items-center justify-center p-6">
                <div className="bg-white rounded-3xl p-10 max-w-md w-full text-center relative z-10 shadow-2xl">
                    <p className="text-4xl mb-4">⚠️</p>
                    <h2 className="text-xl font-bold text-gray-900 mb-3">設定エラー</h2>
                    <p className="text-gray-500 text-sm">
                        URLパラメータ <code>interviewer_emails</code> に担当者のメールアドレス一覧を指定してください。<br />
                        例: <code>?interviewer_emails=a@vexum-ai.com,b@vexum-ai.com</code>
                    </p>
                </div>
            </div>
        );
    }

    if (step === 'done') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-900 flex items-center justify-center p-6 lg:p-12">
                <div className="max-w-[1400px] w-full flex flex-col lg:flex-row items-stretch justify-center gap-10 lg:gap-16 transition-all">
                    <div className="bg-white rounded-3xl shadow-2xl p-8 lg:p-10 lg:w-[420px] shrink-0 flex flex-col justify-center text-center lg:text-left self-center h-fit border border-gray-100">
                        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center text-center mx-auto lg:mx-0 mb-6 shrink-0">
                            <CheckCircle2 className="w-10 h-10 text-green-500" />
                        </div>
                        <h2 className="text-2xl font-extrabold text-gray-900 mb-2">最終面接の日程が<br />確定しました！</h2>
                        <p className="text-gray-400 text-sm mb-6">確認メールをお送りしました</p>

                        <div className="bg-gray-50 rounded-2xl p-5 text-left space-y-4 mb-6 border border-gray-200">
                            <div className="flex items-center gap-3 text-sm font-semibold text-gray-800">
                                <Calendar className="w-5 h-5 text-blue-500 flex-shrink-0" />
                                <div className="flex flex-col">
                                    <span className="text-[10px] text-gray-500 mb-0.5">予約日時</span>
                                    <span>
                                        {selectedSlot ? formatJa(new Date(selectedSlot.iso), 'full') : ''}〜
                                        {selectedSlot ? formatJa(new Date(new Date(selectedSlot.iso).getTime() + SLOT_DURATION * 60000), 'time') : ''}
                                    </span>
                                </div>
                            </div>
                            <div className="flex items-center gap-3 text-sm text-gray-600">
                                <User className="w-5 h-5 text-gray-400 flex-shrink-0" />
                                <div className="flex flex-col">
                                    <span className="text-[10px] text-gray-500 mb-0.5">担当者</span>
                                    <span className="font-medium text-gray-900">{selectedSlot?.email}</span>
                                </div>
                            </div>
                        </div>

                        {meetUrl && (
                            <button
                                onClick={() => {
                                    navigator.clipboard.writeText(meetUrl);
                                    setCopied(true);
                                    setTimeout(() => setCopied(false), 3000);
                                }}
                                className="flex items-center justify-center gap-2 w-full bg-violet-600 hover:bg-violet-700 shadow-violet-200 text-white py-4 rounded-xl font-bold text-sm transition-colors shadow-lg mb-4"
                            >
                                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                                {copied ? 'リンクをコピーしました' : 'Meetのリンクをコピーする'}
                            </button>
                        )}
                        <p className="text-xs text-center lg:text-left text-gray-500 bg-gray-50 p-3 rounded-lg border border-gray-100">当日は上記のMeetリンクからご参加ください</p>
                    </div>

                    <div className="flex-[1.2] w-full lg:w-[680px] relative" style={{ filter: 'drop-shadow(0px 15px 35px rgba(0,0,0,0.25)) drop-shadow(0px 4px 6px rgba(0,0,0,0.15))' }}>
                        <svg width="0" height="0" className="absolute pointer-events-none">
                            <filter id="torn-edge" x="-5%" y="-5%" width="110%" height="110%">
                                <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="4" result="noise" />
                                <feDisplacementMap in="SourceGraphic" in2="noise" scale="4" xChannelSelector="R" yChannelSelector="G" />
                            </filter>
                        </svg>

                        <div className="absolute inset-0 bg-[#F4F1EA] border border-[#d6cfbe]" style={{ filter: 'url(#torn-edge)' }}>
                            <div className="absolute inset-0 pointer-events-none mix-blend-multiply opacity-[0.25]" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 200 200\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noiseFilter\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.015 0.05\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noiseFilter)\'/%3E%3C/svg%3E")' }}></div>
                            <div className="absolute inset-0 pointer-events-none mix-blend-multiply opacity-[0.35]" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 400 400\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noiseFilter2\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.8\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noiseFilter2)\'/%3E%3C/svg%3E")' }}></div>
                        </div>

                        <div className="relative z-10 h-full p-8 lg:p-12 text-left flex flex-col justify-center text-gray-900 border border-transparent">
                            <div className="flex flex-col items-center justify-center border-b-[3px] border-gray-900 pb-3 mb-6 relative">
                                <img src="/logo.png" alt="VEXUM Logo" className="h-[28px] md:h-[35px] object-contain grayscale mix-blend-multiply opacity-80 mb-1" />
                                <h3 className="font-serif text-4xl xl:text-5xl font-black text-gray-900 tracking-tighter uppercase mt-1 text-center">
                                    The VEXUM Times
                                </h3>
                                <div className="w-full flex justify-between items-center text-[10px] md:text-xs font-bold text-gray-800 uppercase tracking-widest mt-3 border-t border-b border-gray-400 py-1.5">
                                    <span>Vol. 1</span>
                                    <span>株式会社VEXUMのご紹介</span>
                                    <span>SPECIAL EDITION</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 border-b border-gray-400 pb-6 mb-6">
                                <div className="md:col-span-8 flex flex-col gap-5 md:pr-6 md:border-r border-gray-400">
                                    <div>
                                        <h4 className="font-serif font-black text-2xl xl:text-[26px] leading-[1.3] mb-3 text-gray-900 tracking-tight">
                                            「AI×ベーシックインカム」で<br />すべての人に挑戦の自由を
                                        </h4>
                                        <p className="text-[13px] leading-[1.8] text-justify text-gray-800 font-serif first-letter:text-4xl first-letter:font-black first-letter:float-left first-letter:mr-2">
                                            私たちは、AIによって圧倒的な生産性向上を実現し、それによって生み出された富を原資として、将来的に「企業内ベーシックインカム」のような安心できる土台を築くことを目指しています。失敗を恐れずに誰もが新しい目標に挑戦できる社会を、技術の力で実現するのが私たちのミッションです。
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 pt-4 border-t border-gray-300">
                                        <div>
                                            <span className="bg-gray-900 text-[#F4F1EA] px-2 py-[2px] text-[10px] font-sans font-bold uppercase mb-2 inline-block">事業内容</span>
                                            <h5 className="font-serif font-bold text-base mb-2 leading-[1.3]">現場に入り込む<br />AI実装支援「Aris」</h5>
                                            <p className="text-xs leading-[1.7] text-justify text-gray-800 font-serif">
                                                主力事業の「Aris」は、単なるツールの提供ではなく、AIに強い専門人材がクライアント企業に「常駐」するBPOサービスです。現場の課題を直接見つけ出し、自動化や社員教育までを一気通貫で伴走します。
                                            </p>
                                        </div>
                                        <div>
                                            <span className="bg-gray-900 text-[#F4F1EA] px-2 py-[2px] text-[10px] font-sans font-bold uppercase mb-2 inline-block">組織文化</span>
                                            <h5 className="font-serif font-bold text-base mb-2 leading-[1.3]">20代が主役の<br />フラットな環境</h5>
                                            <p className="text-xs leading-[1.7] text-justify text-gray-800 font-serif">
                                                メンバーの平均年齢は20代で、役職や年齢に関係なく意見を戦わせることができる非常にフラットな社風です。リモートワークを併用しつつも、オフィスに集まってアイデアを出し合う活発なコミュニケーションが特徴です。
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="md:col-span-4 flex flex-col gap-3 justify-center">
                                    <div className="w-full">
                                        <div className="flex justify-between items-end mb-1">
                                            <span className="bg-red-600 text-white px-2 py-[1px] text-[9px] font-sans font-bold uppercase tracking-wider">Play Video #1</span>
                                        </div>
                                        <div className="w-full aspect-video border-[1.5px] border-gray-600 p-1 shadow-sm relative mb-0.5 opacity-90 hover:opacity-100 transition-opacity">
                                            <iframe
                                                className="absolute inset-[4px] w-[calc(100%-8px)] h-[calc(100%-8px)] grayscale hover:grayscale-0 transition-all duration-300"
                                                src={getYouTubeEmbedUrl(process.env.NEXT_PUBLIC_PROMO_YOUTUBE_URL || '')}
                                                title="Company Introduction Video 1"
                                                frameBorder="0"
                                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                allowFullScreen
                                            ></iframe>
                                        </div>
                                        <p className="text-[10px] font-serif text-center italic text-gray-600 leading-tight mt-1">事業・ビジョンについて</p>
                                    </div>

                                    <div className="w-full">
                                        <div className="flex justify-between items-end mb-1">
                                            <span className="bg-red-600 text-white px-2 py-[1px] text-[9px] font-sans font-bold uppercase tracking-wider">Play Video #2</span>
                                        </div>
                                        <div className="w-full aspect-video border-[1.5px] border-gray-600 p-1 shadow-sm relative mb-0.5 opacity-90 hover:opacity-100 transition-opacity">
                                            <iframe
                                                className="absolute inset-[4px] w-[calc(100%-8px)] h-[calc(100%-8px)] grayscale hover:grayscale-0 transition-all duration-300"
                                                src={getYouTubeEmbedUrl(process.env.NEXT_PUBLIC_PROMO_YOUTUBE_URL_2 || '')}
                                                title="Company Introduction Video 2"
                                                frameBorder="0"
                                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                allowFullScreen
                                            ></iframe>
                                        </div>
                                        <p className="text-[10px] font-serif text-center italic text-gray-600 leading-tight mt-1">社員インタビュー</p>
                                    </div>

                                    <div className="w-full">
                                        <div className="flex justify-between items-end mb-1">
                                            <span className="bg-red-600 text-white px-2 py-[1px] text-[9px] font-sans font-bold uppercase tracking-wider">Play Video #3</span>
                                        </div>
                                        <div className="w-full aspect-video border-[1.5px] border-gray-600 p-1 shadow-sm relative mb-0.5 opacity-90 hover:opacity-100 transition-opacity">
                                            <iframe
                                                className="absolute inset-[4px] w-[calc(100%-8px)] h-[calc(100%-8px)] grayscale hover:grayscale-0 transition-all duration-300"
                                                src={getYouTubeEmbedUrl(process.env.NEXT_PUBLIC_PROMO_YOUTUBE_URL_3 || '')}
                                                title="Company Introduction Video 3"
                                                frameBorder="0"
                                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                allowFullScreen
                                            ></iframe>
                                        </div>
                                        <p className="text-[10px] font-serif text-center italic text-gray-600 leading-tight mt-1">オフィスツアー</p>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                                <div className="md:col-span-8 grid grid-cols-1 xl:grid-cols-2 gap-5 md:pr-6 md:border-r border-gray-400">
                                    <div>
                                        <h4 className="font-serif font-black text-base mb-2 border-l-[3px] border-gray-900 pl-2 leading-[1.3]">学生を「アシスタント」<br />扱いにしない</h4>
                                        <p className="text-[11px] leading-[1.7] text-justify text-gray-800 font-serif">
                                            VEXUMのインターンは、資料作成などの補助業務ではなく、一人の「AI担当者」として企業の経営層へ提案したり現場の仕組みを構築したりするプロの役割を担います。この実戦経験を経て、卒業生はデロイトトーマツ、PwC等へのトップファームへ多数輩出されています。
                                        </p>
                                    </div>
                                    <div className="p-4 border border-gray-400 relative font-serif" style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.03), transparent)' }}>
                                        <div className="absolute top-0 left-0 w-full h-[3px] bg-gray-900"></div>
                                        <h4 className="font-black text-center text-[15px] mb-2 leading-tight mt-1">
                                            《 応募者の皆様へ 》<br />
                                            <span className="text-[13px] font-normal text-gray-700 mt-1 block">知識よりも「主体性」</span>
                                        </h4>
                                        <p className="text-[11px] leading-[1.7] text-justify text-gray-800">
                                            入社時点でAIの専門知識があることは必須ではありません。大切なのは「未知の領域への好奇心」と、任された仕事を「やりきる力」です。社会をアップデートしたい熱意を持つ方にとって、最高の打席を用意してお待ちしています。
                                        </p>
                                    </div>
                                </div>

                                <div className="md:col-span-4 flex flex-col gap-4 justify-center">
                                    <a href={process.env.NEXT_PUBLIC_PROMO_WEBSITE_URL || "https://vexum.co.jp"} target="_blank" rel="noreferrer" className="block border-[3px] border-gray-900 p-3 hover:bg-[rgba(0,0,0,0.05)] transition-colors group relative overflow-hidden" style={{ background: 'linear-gradient(to right, rgba(0,0,0,0.02), transparent)' }}>
                                        <div className="absolute top-0 right-0 bg-gray-900 text-[#F4F1EA] text-[8px] font-sans px-1.5 py-0.5">AD</div>
                                        <div className="flex items-center gap-2 mb-1.5">
                                            <Globe className="w-5 h-5 text-gray-900 group-hover:text-blue-700 transition-colors shrink-0" />
                                            <h5 className="font-black text-[13px] uppercase font-serif tracking-wide border-b border-gray-900 pb-0.5">公式WEBサイト</h5>
                                        </div>
                                        <p className="text-[10px] leading-snug text-gray-700 font-sans mt-0.5">
                                            VEXUMの事業内容やメンバー紹介、ミッションなどを詳しく紹介しています。
                                        </p>
                                    </a>
                                    <a href={process.env.NEXT_PUBLIC_PROMO_TIKTOK_URL || "https://www.tiktok.com"} target="_blank" rel="noreferrer" className="block border border-dashed border-gray-600 p-3 hover:bg-[rgba(0,0,0,0.05)] transition-colors group relative overflow-hidden">
                                        <div className="absolute top-0 left-0 bg-gray-300 text-gray-800 text-[8px] font-sans px-1.5 py-0.5">SPONSORED</div>
                                        <div className="flex items-center gap-2 mb-1.5 mt-2">
                                            <Music2 className="w-5 h-5 text-gray-900 shrink-0" />
                                            <h5 className="font-black text-[13px] uppercase font-serif tracking-wide border-b border-gray-600 pb-0.5">TikTok公式</h5>
                                        </div>
                                        <p className="text-[10px] leading-snug text-gray-700 font-sans mt-0.5">
                                            リアルな雰囲気や日常の様子をショート動画でお届け！社員のインタビューも！
                                        </p>
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (step === 'error') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-[#7C3AED] to-[#4C1D95] relative overflow-hidden flex items-center justify-center p-6">
                <div className="bg-white rounded-3xl p-10 max-w-md w-full text-center relative z-10 shadow-2xl">
                    <p className="text-4xl mb-4">⚠️</p>
                    <h2 className="text-xl font-bold text-gray-900 mb-3">予約に失敗しました</h2>
                    <p className="text-red-500 text-sm mb-6">{errorMsg}</p>
                    <button onClick={() => setStep('calendar')} className="bg-violet-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-violet-700 transition-colors shadow-lg shadow-violet-200">
                        やり直す
                    </button>
                </div>
            </div>
        );
    }

    const selectedAvailability = selectedHourIso ? availabilityForSelected(selectedHourIso) : null;

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#6D28D9] via-[#5B21B6] to-[#4C1D95] relative overflow-hidden">
            <div className="relative z-10">
                <div className="pt-12 pb-8 px-6 text-center text-white">
                    <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-1.5 rounded-full text-xs font-medium mb-3 border border-white/20">
                        <Star className="w-3.5 h-3.5" /> 最終面接
                    </div>
                    <h1 className="text-xl font-extrabold mb-1">ご都合の良い日程を選んでください</h1>
                    <p className="text-violet-200 text-xs">
                        {applicantName && <span className="font-semibold">{applicantName} さん、</span>}
                        時間帯を押すと、その時間に対応できる最終面接担当者が表示されます
                    </p>
                </div>

                <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col lg:flex-row gap-5">
                    <div className="flex-1 min-w-0">
                        {selectedHourIso && selectedAvailability && (
                            <div className="mb-4 bg-white rounded-2xl shadow-sm border border-violet-100 p-4">
                                <div className="flex items-center justify-between gap-3 mb-3">
                                    <div>
                                        <p className="text-[10px] font-bold text-violet-500 uppercase tracking-wider">対応可能な担当者</p>
                                        <p className="text-sm font-bold text-gray-900">{formatJa(new Date(selectedHourIso), 'full')}</p>
                                    </div>
                                    <span className="text-[10px] font-bold text-violet-500 bg-violet-50 px-2 py-1 rounded-full">
                                        {Object.values(selectedAvailability).filter(Boolean).length}/{interviewers.length}人対応可
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {interviewers.map(email => {
                                        const available = selectedAvailability[email];
                                        const isSelected = selectedSlot?.email === email;
                                        return (
                                            <button
                                                key={email}
                                                onClick={() => available && handleSelectInterviewer(email)}
                                                disabled={!available}
                                                className={`text-left rounded-xl border px-3 py-3 transition-colors ${isSelected
                                                    ? 'border-violet-500 bg-violet-50'
                                                    : available
                                                        ? 'border-violet-100 bg-white hover:bg-violet-50'
                                                        : 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed'
                                                    }`}
                                            >
                                                <div className="flex items-center justify-between gap-3">
                                                    <div className="min-w-0">
                                                        <p className={`text-sm font-bold truncate ${available ? 'text-gray-900' : 'text-gray-300'}`}>
                                                            {email.split('@')[0]}
                                                        </p>
                                                        <p className={`text-[10px] ${available ? 'text-gray-500' : 'text-gray-300'}`}>
                                                            過去1ヶ月の担当回数: {interviewerStats[email] || 0}回
                                                        </p>
                                                    </div>
                                                    <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${available ? 'bg-violet-100 text-violet-700' : 'bg-gray-100 text-gray-400'}`}>
                                                        {available ? (isSelected ? '選択中' : '対応可') : '不可'}
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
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
                                    <p className="text-[10px] text-gray-400">空きのある時間帯をクリックして担当者を選択</p>
                                </div>
                                <button
                                    onClick={() => setWeekOffset(w => w + 1)}
                                    className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
                                >
                                    <ChevronRight className="w-4 h-4 text-gray-500" />
                                </button>
                            </div>

                            <div className="flex items-center gap-4 px-5 py-2 bg-gray-50 border-b border-gray-100 text-[10px] text-gray-500">
                                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-violet-100 border border-violet-200 inline-block" /> 空きあり</span>
                                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-violet-600 inline-block" /> 選択中</span>
                                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-gray-100 inline-block" /> 全員埋まり</span>
                            </div>

                            <div className="p-4 overflow-x-auto">
                                <div className="grid grid-cols-7 gap-1 min-w-[560px]">
                                    {days.map(d => {
                                        const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                                        const isToday = formatJa(d, 'date') === formatJa(new Date(), 'date');
                                        return (
                                            <div key={d.toISOString()} className="text-center pb-2 border-b border-gray-100">
                                                <div className={`text-[10px] font-bold mb-1 ${isWeekend ? 'text-violet-500' : 'text-gray-400'}`}>
                                                    {['日', '月', '火', '水', '木', '金', '土'][d.getDay()]}
                                                </div>
                                                <div className={`w-6 h-6 rounded-full flex items-center justify-center mx-auto text-[11px] font-bold ${isToday ? 'bg-violet-600 text-white' : isWeekend ? 'text-violet-600' : 'text-gray-700'}`}>
                                                    {d.getDate()}
                                                </div>
                                            </div>
                                        );
                                    })}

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
                                                const availableCount = past ? 0 : interviewers.filter(email => {
                                                    const busy = busyByInterviewer[email] || [];
                                                    return !isSlotBusy(checkStartMs, checkEndMs, busy);
                                                }).length;
                                                const available = availableCount > 0;
                                                const isSelected = selectedHourIso === iso;

                                                if (loading) {
                                                    return <div key={`${h}-${m}`} className="h-6 bg-gray-50 rounded animate-pulse" />;
                                                }

                                                return (
                                                    <button
                                                        key={`${h}-${m}`}
                                                        onClick={() => handleHourClick(iso)}
                                                        disabled={!available}
                                                        className={`w-full rounded-lg text-[9px] font-bold transition-all leading-tight py-1 px-0.5 ${isSelected
                                                            ? 'bg-violet-600 text-white shadow-md shadow-violet-200 ring-2 ring-violet-400'
                                                            : available
                                                                ? 'bg-violet-50 text-violet-700 hover:bg-violet-100 border border-violet-100'
                                                                : 'bg-gray-50 text-gray-200 cursor-not-allowed border border-transparent'
                                                            }`}
                                                    >
                                                        <div>{String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}</div>
                                                        {available && (
                                                            <div className={`text-[7px] ${isSelected ? 'opacity-80' : 'opacity-60'}`}>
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
                    </div>

                    <div className="w-full lg:w-72 flex-shrink-0 space-y-4">
                        {selectedSlot ? (
                            <div className="bg-white rounded-2xl shadow-sm border border-violet-100 p-5">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">選択中の予約内容</p>
                                <div className="space-y-2 mb-4">
                                    <div className="flex items-start gap-2">
                                        <Calendar className="w-3.5 h-3.5 text-violet-500 mt-0.5 flex-shrink-0" />
                                        <div>
                                            <p className="text-sm font-bold text-gray-900">{formatJa(new Date(selectedSlot.iso), 'full')}</p>
                                            <p className="text-[10px] text-gray-400">
                                                〜 {formatJa(new Date(new Date(selectedSlot.iso).getTime() + SLOT_DURATION * 60000), 'time')}（{SLOT_DURATION}分）
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <User className="w-3.5 h-3.5 text-violet-500 flex-shrink-0" />
                                        <p className="text-xs font-semibold text-gray-900 truncate">{selectedSlot.email.split('@')[0]}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Video className="w-3.5 h-3.5 text-violet-500 flex-shrink-0" />
                                        <p className="text-[10px] text-gray-600">Google Meet（自動発行）</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setStep('confirm')}
                                    className="w-full bg-violet-600 text-white py-3 rounded-xl font-bold text-xs hover:bg-violet-700 transition-colors shadow-lg shadow-violet-200"
                                >
                                    この日程で予約する →
                                </button>
                            </div>
                        ) : (
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 text-center">
                                <p className="text-xs font-bold text-gray-600 mb-1">カレンダーから</p>
                                <p className="text-[10px] text-gray-400">希望日時を選択してください</p>
                            </div>
                        )}
                    </div>
                </div>

                {step === 'confirm' && selectedSlot && (
                    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 sm:p-6">
                        <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 sm:p-8">
                            <div className="flex justify-between items-start mb-6">
                                <div>
                                    <div className="inline-flex items-center gap-1.5 bg-violet-50 text-violet-600 text-xs font-bold px-3 py-1 rounded-full mb-2">
                                        <Star className="w-3 h-3" /> 最終面接
                                    </div>
                                    <h3 className="text-lg font-extrabold text-gray-900">予約内容の確認</h3>
                                </div>
                                <button onClick={() => setStep('calendar')} className="text-gray-400 hover:text-gray-600">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="bg-gray-50 rounded-2xl p-5 space-y-3 mb-6">
                                <div className="flex items-start gap-3">
                                    <Calendar className="w-4 h-4 text-violet-500 mt-0.5 flex-shrink-0" />
                                    <div>
                                        <p className="text-xs text-gray-400 font-medium">日時</p>
                                        <p className="text-sm font-bold text-gray-900">{formatJa(new Date(selectedSlot.iso), 'full')}</p>
                                        <p className="text-xs text-gray-400">〜 {formatJa(new Date(new Date(selectedSlot.iso).getTime() + SLOT_DURATION * 60000), 'time')}（{SLOT_DURATION}分）</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <User className="w-4 h-4 text-violet-500 flex-shrink-0" />
                                    <div>
                                        <p className="text-xs text-gray-400 font-medium">担当面接官</p>
                                        <p className="text-sm font-semibold text-gray-900">{selectedSlot.email}</p>
                                    </div>
                                </div>
                                {applicantName && (
                                    <div className="flex items-center gap-3">
                                        <User className="w-4 h-4 text-violet-500 flex-shrink-0" />
                                        <div>
                                            <p className="text-xs text-gray-400 font-medium">お名前</p>
                                            <p className="text-sm font-semibold text-gray-900">{applicantName}</p>
                                        </div>
                                    </div>
                                )}
                                <div className="flex items-center gap-3">
                                    <Video className="w-4 h-4 text-violet-500 flex-shrink-0" />
                                    <div>
                                        <p className="text-xs text-gray-400 font-medium">形式</p>
                                        <p className="text-sm font-semibold text-gray-900">Google Meet（オンライン）</p>
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={handleBook}
                                disabled={booking}
                                className="w-full bg-violet-600 text-white py-4 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-violet-700 transition-colors disabled:opacity-60 shadow-lg shadow-violet-200"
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

export default function FinalSchedulePageWrapper() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-[#F3F0FF] flex items-center justify-center">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-violet-600" />
            </div>
        }>
            <FinalSchedulePage />
        </Suspense>
    );
}
