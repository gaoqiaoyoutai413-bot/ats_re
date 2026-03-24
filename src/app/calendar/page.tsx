"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, MapPin, User, Mail, Sparkles, ChevronLeft, ChevronRight, Menu, CheckCircle2, Video, TrendingUp, LayoutGrid, Target, Filter, Star, X, BarChart3, Users, FileText } from 'lucide-react';
import { HelpButton } from '@/components/HelpButton';

// ─────────────────────────────────────────────────────────
// 型定義
// ─────────────────────────────────────────────────────────
interface Applicant {
    id: string;
    name: string;
    email: string;
    status: string;
    interview_date: string;
    meet_url: string;
    assignee_email: string;
    final_interview_date: string;
    final_meet_url: string;
    final_assignee_email: string;
}

interface CalendarEvent {
    applicant: Applicant;
    type: 'first' | 'final';
    dateIso: string;
}

// ─────────────────────────────────────────────────────────
// ヘルパー
// ─────────────────────────────────────────────────────────
function formatJa(date: Date, fmt: 'date' | 'time' | 'full') {
    const y = date.getFullYear();
    const m = date.getMonth() + 1;
    const d = date.getDate();
    const wd = ['日', '月', '火', '水', '木', '金', '土'][date.getDay()];
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    if (fmt === 'date') return `${y}/${m}/${d}`;
    if (fmt === 'time') return `${hh}:${mm}`;
    return `${y}年${m}月${d}日（${wd}） ${hh}:${mm}`;
}

function isSameDay(a: Date, b: Date) {
    return a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate();
}

// ─────────────────────────────────────────────────────────
// メインページ
// ─────────────────────────────────────────────────────────
export default function CalendarPage() {
    const [applicants, setApplicants] = useState<Applicant[]>([]);
    const [loading, setLoading] = useState(true);
    const [monthOffset, setMonthOffset] = useState(0); // 0=今月
    const [selectedDay, setSelectedDay] = useState<Date | null>(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'get_applicants' }),
            });
            const data = await res.json();
            const list = data.applicants || (Array.isArray(data) ? data : []);
            setApplicants(list);
        } catch (e) {
            console.error('データ取得失敗', e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    // 表示月の計算
    const today = new Date();
    const displayDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    const year = displayDate.getFullYear();
    const month = displayDate.getMonth();

    // カレンダーグリッド（前後の月の日も含む 42マス）
    const firstDay = new Date(year, month, 1);
    const startDay = new Date(firstDay);
    // 月曜始まり
    const dayOfWeek = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
    startDay.setDate(startDay.getDate() - dayOfWeek);

    const cells: Date[] = Array.from({ length: 42 }, (_, i) => {
        const d = new Date(startDay);
        d.setDate(startDay.getDate() + i);
        return d;
    });

    // 全面接イベントを生成
    const allEvents: CalendarEvent[] = [];
    applicants.forEach(a => {
        if (a.interview_date) {
            const d = new Date(a.interview_date);
            if (!isNaN(d.getTime())) {
                allEvents.push({ applicant: a, type: 'first', dateIso: a.interview_date });
            }
        }
        if (a.final_interview_date) {
            const d = new Date(a.final_interview_date);
            if (!isNaN(d.getTime())) {
                allEvents.push({ applicant: a, type: 'final', dateIso: a.final_interview_date });
            }
        }
    });

    // 特定日のイベント取得
    const eventsForDay = (day: Date) =>
        allEvents.filter(e => isSameDay(new Date(e.dateIso), day))
            .sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime());

    // 選択日のイベント
    const selectedEvents = selectedDay ? eventsForDay(selectedDay) : [];

    return (
        <div className="min-h-screen bg-[#F0F2F5] relative overflow-hidden">


            <div className="relative z-10">
                {/* モバイル用ヘッダー */}
                <div className="lg:hidden bg-white px-4 py-3 flex items-center justify-between border-b border-gray-100 shadow-sm sticky top-0 z-30">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center text-white font-extrabold text-sm shadow-md">A</div>
                        <span className="font-black text-lg tracking-tighter uppercase text-gray-900">ATS</span>
                    </div>
                    <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                        {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                    </button>
                </div>

                {/* サイドバー */}
                <div className={`fixed inset-0 bg-black/50 z-40 transition-opacity lg:hidden ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsSidebarOpen(false)} />
                <aside className={`fixed left-0 top-0 h-full w-64 bg-[#1A1C1E] flex flex-col px-5 py-8 z-50 transform transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                    <div className="flex items-center justify-between mb-10 px-2 lg:justify-start">
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center text-white font-extrabold text-base shadow-lg shadow-blue-900/30">A</div>
                            <span className="text-white font-extrabold text-lg tracking-tight"><span className="text-blue-400">A</span>TS</span>
                        </div>
                        <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden p-1 text-gray-400 hover:text-white">
                            <X className="w-6 h-6" />
                        </button>
                    </div>
                    <nav className="space-y-1">
                        <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest px-2 mb-2">メインメニュー</p>
                        {[
                            { icon: <LayoutGrid className="w-4 h-4" />, label: 'ダッシュボード', href: '/' },
                            { icon: <Calendar className="w-4 h-4" />, label: '面接カレンダー', href: '/calendar', active: true },
                            { icon: <TrendingUp className="w-4 h-4" />, label: 'レポート', href: '/reports' },
                            { icon: <Target className="w-4 h-4" />, label: '月間目標設定', href: '/kpi' },
                            { icon: <BarChart3 className="w-4 h-4" />, label: '広告レポート', href: '/ad-media' },
                            { icon: <BarChart3 className="w-4 h-4" />, label: '現状分析', href: '/attributes' },
                            { icon: <Users className="w-4 h-4" />, label: 'メンバー詳細', href: '/members' },
                            { icon: <FileText className="w-4 h-4" />, label: '各種依頼', href: '/requests' },
                        ].map(({ icon, label, href, active }) => (
                            <a key={label} href={href} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${active ? 'bg-blue-500/20 text-white' : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'}`}>
                                {icon}{label}
                            </a>
                        ))}
                    </nav>
                    <div className="mt-auto space-y-1">
                        <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest px-2 mb-2">設定</p>
                        <a href="#" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-400 hover:text-gray-200 hover:bg-white/5 transition-all">
                            <Filter className="w-4 h-4" />システム設定
                        </a>
                    </div>
                </aside>

                {/* メインコンテンツ */}
                <main className="lg:ml-64 p-4 sm:p-8">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 sm:mb-8 gap-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-2xl font-extrabold text-gray-900">面接カレンダー</h1>
                                <HelpButton
                                    title="面接カレンダーの使い方"
                                    steps={[
                                        'カレンダーに1次面接（青）と最終面接（紫）の予定が表示されます',
                                        '左右の矢印ボタンで月を切り替えられます',
                                        '日付をクリックすると、その日の面接一覧が右側に表示されます',
                                        '各イベントにはGoogle Meetリンクが付いており、クリックで直接参加できます',
                                        '担当者名も表示されるので、誰がどの面接を担当するか一目で確認できます',
                                    ]}
                                />
                            </div>
                            <p className="text-gray-400 text-sm mt-1">1次・最終面接の日程を月次で確認できます</p>
                        </div>
                        {/* 凡例 */}
                        <div className="flex items-center gap-4 text-xs">
                            <span className="flex items-center gap-1.5">
                                <span className="w-3 h-3 rounded-full bg-blue-500 inline-block" />
                                1次面接
                            </span>
                            <span className="flex items-center gap-1.5">
                                <span className="w-3 h-3 rounded-full bg-violet-500 inline-block" />
                                最終面接
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-col lg:flex-row gap-6">
                        {/* カレンダー本体 */}
                        <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden w-full overflow-x-auto">
                            {/* ナビ */}
                            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-gray-100 min-w-[500px]">
                                <button
                                    onClick={() => { setMonthOffset(m => m - 1); setSelectedDay(null); }}
                                    className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
                                >
                                    <ChevronLeft className="w-4 h-4 text-gray-500" />
                                </button>
                                <div className="text-center">
                                    <h2 className="text-base font-extrabold text-gray-900">
                                        {year}年 {month + 1}月
                                    </h2>
                                    <button
                                        onClick={() => { setMonthOffset(0); setSelectedDay(null); }}
                                        className="text-[10px] text-blue-500 hover:underline"
                                    >
                                        今月へ戻る
                                    </button>
                                </div>
                                <button
                                    onClick={() => { setMonthOffset(m => m + 1); setSelectedDay(null); }}
                                    className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
                                >
                                    <ChevronRight className="w-4 h-4 text-gray-500" />
                                </button>
                            </div>

                            {/* 曜日ヘッダー */}
                            <div className="grid grid-cols-7 border-b border-gray-50 min-w-[500px]">
                                {['月', '火', '水', '木', '金', '土', '日'].map((w, i) => (
                                    <div key={w} className={`py-2 text-center text-[10px] font-bold ${i >= 5 ? 'text-blue-500' : 'text-gray-400'}`}>{w}</div>
                                ))}
                            </div>

                            {/* 日付グリッド */}
                            {loading ? (
                                <div className="h-96 flex items-center justify-center min-w-[500px]">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
                                </div>
                            ) : (
                                <div className="grid grid-cols-7 min-w-[500px]">
                                    {cells.map((day, idx) => {
                                        const isCurrentMonth = day.getMonth() === month;
                                        const isToday = isSameDay(day, today);
                                        const isSelected = selectedDay ? isSameDay(day, selectedDay) : false;
                                        const isWeekend = idx % 7 >= 5;
                                        const dayEvents = eventsForDay(day);
                                        const firstEvents = dayEvents.filter(e => e.type === 'first');
                                        const finalEvents = dayEvents.filter(e => e.type === 'final');

                                        return (
                                            <div
                                                key={day.toISOString()}
                                                onClick={() => setSelectedDay(day)}
                                                className={`min-h-[100px] p-2 border-b border-r border-gray-50 cursor-pointer transition-all
                                                ${!isCurrentMonth ? 'bg-gray-50/50' : ''}
                                                ${isSelected ? 'bg-blue-50 ring-2 ring-inset ring-blue-300' : 'hover:bg-gray-50'}
                                            `}
                                            >
                                                <div className="flex justify-end mb-1">
                                                    <span className={`w-6 h-6 flex items-center justify-center text-xs font-bold rounded-full
                                                    ${isToday ? 'bg-blue-600 text-white' : ''}
                                                    ${!isToday && isWeekend ? 'text-blue-400' : ''}
                                                    ${!isToday && !isWeekend && isCurrentMonth ? 'text-gray-700' : ''}
                                                    ${!isCurrentMonth ? 'text-gray-300' : ''}
                                                `}>
                                                        {day.getDate()}
                                                    </span>
                                                </div>

                                                {/* 1次面接バッジ */}
                                                {firstEvents.slice(0, 2).map((ev, i) => (
                                                    <div key={i} className="text-[9px] bg-blue-100 text-blue-700 font-bold px-1.5 py-0.5 rounded-md mb-0.5 truncate">
                                                        {formatJa(new Date(ev.dateIso), 'time')} {ev.applicant.name}
                                                    </div>
                                                ))}
                                                {firstEvents.length > 2 && (
                                                    <div className="text-[9px] text-blue-500 font-bold">+{firstEvents.length - 2}件</div>
                                                )}

                                                {/* 最終面接バッジ */}
                                                {finalEvents.slice(0, 2).map((ev, i) => (
                                                    <div key={i} className="text-[9px] bg-violet-100 text-violet-700 font-bold px-1.5 py-0.5 rounded-md mb-0.5 truncate">
                                                        <Star className="w-2 h-2 inline mr-0.5" />
                                                        {formatJa(new Date(ev.dateIso), 'time')} {ev.applicant.name}
                                                    </div>
                                                ))}
                                                {finalEvents.length > 2 && (
                                                    <div className="text-[9px] text-violet-500 font-bold">+{finalEvents.length - 2}件</div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* 右サイドパネル: 選択日の詳細 */}
                        <div className="w-full lg:w-72 flex-shrink-0">
                            {selectedDay ? (
                                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden sticky top-8">
                                    <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
                                        <p className="text-xs font-bold text-gray-500">
                                            {selectedDay.getFullYear()}年{selectedDay.getMonth() + 1}月{selectedDay.getDate()}日（{['日', '月', '火', '水', '木', '金', '土'][selectedDay.getDay()]}）
                                        </p>
                                        <p className="text-sm font-extrabold text-gray-900 mt-0.5">
                                            {selectedEvents.length === 0 ? '面接なし' : `${selectedEvents.length}件の面接`}
                                        </p>
                                    </div>

                                    {selectedEvents.length === 0 ? (
                                        <div className="p-8 text-center">
                                            <Calendar className="w-8 h-8 text-gray-200 mx-auto mb-2" />
                                            <p className="text-xs text-gray-300">この日に面接はありません</p>
                                        </div>
                                    ) : (
                                        <div className="p-3 space-y-2 max-h-[60vh] overflow-y-auto">
                                            {selectedEvents.map((ev, i) => {
                                                const isFinal = ev.type === 'final';
                                                const meetUrl = isFinal ? ev.applicant.final_meet_url : ev.applicant.meet_url;
                                                const assignee = isFinal ? ev.applicant.final_assignee_email : ev.applicant.assignee_email;
                                                return (
                                                    <div key={i} className={`rounded-xl p-3 border ${isFinal ? 'bg-violet-50 border-violet-100' : 'bg-blue-50 border-blue-100'}`}>
                                                        <div className="flex items-center gap-1.5 mb-2">
                                                            {isFinal ? (
                                                                <span className="text-[9px] font-extrabold bg-violet-200 text-violet-700 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                                                                    <Star className="w-2 h-2" /> 最終
                                                                </span>
                                                            ) : (
                                                                <span className="text-[9px] font-extrabold bg-blue-200 text-blue-700 px-1.5 py-0.5 rounded-full">1次</span>
                                                            )}
                                                            <span className={`text-xs font-extrabold ${isFinal ? 'text-violet-800' : 'text-blue-800'}`}>
                                                                {formatJa(new Date(ev.dateIso), 'time')}〜
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <User className={`w-3 h-3 flex-shrink-0 ${isFinal ? 'text-violet-400' : 'text-blue-400'}`} />
                                                            <p className="text-xs font-bold text-gray-900 truncate">{ev.applicant.name}</p>
                                                        </div>
                                                        {assignee && (
                                                            <p className="text-[10px] text-gray-500 mb-1.5 pl-5 truncate">担当: {assignee.split('@')[0]}</p>
                                                        )}
                                                        {meetUrl && (
                                                            <a
                                                                href={meetUrl}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className={`flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg ${isFinal ? 'bg-violet-200 text-violet-700 hover:bg-violet-300' : 'bg-blue-200 text-blue-700 hover:bg-blue-300'} transition-colors`}
                                                            >
                                                                <Video className="w-2.5 h-2.5" /> Meet に参加
                                                            </a>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center sticky top-8">
                                    <Calendar className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                                    <p className="text-sm text-gray-400 font-medium">日付を選ぶと<br />その日の面接が表示されます</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 月次サマリー */}
                    {!loading && (
                        <div className="mt-6 bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5 overflow-x-auto">
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">{month + 1}月の面接サマリー</p>
                            <div className="flex items-center justify-between sm:justify-start sm:gap-6 min-w-max">
                                <div className="text-center">
                                    <div className="text-2xl font-extrabold text-blue-600">
                                        {allEvents.filter(e => {
                                            const d = new Date(e.dateIso);
                                            return e.type === 'first' && d.getMonth() === month && d.getFullYear() === year;
                                        }).length}
                                    </div>
                                    <div className="text-[10px] text-gray-400 mt-0.5">1次面接</div>
                                </div>
                                <div className="w-px bg-gray-100" />
                                <div className="text-center">
                                    <div className="text-2xl font-extrabold text-violet-600">
                                        {allEvents.filter(e => {
                                            const d = new Date(e.dateIso);
                                            return e.type === 'final' && d.getMonth() === month && d.getFullYear() === year;
                                        }).length}
                                    </div>
                                    <div className="text-[10px] text-gray-400 mt-0.5">最終面接</div>
                                </div>
                                <div className="w-px bg-gray-100" />
                                <div className="text-center">
                                    <div className="text-2xl font-extrabold text-gray-800">
                                        {allEvents.filter(e => {
                                            const d = new Date(e.dateIso);
                                            return d.getMonth() === month && d.getFullYear() === year;
                                        }).length}
                                    </div>
                                    <div className="text-[10px] text-gray-400 mt-0.5">合計</div>
                                </div>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
