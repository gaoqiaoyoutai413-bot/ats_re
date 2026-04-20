"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    LayoutGrid, Users, Calendar, TrendingUp, Filter, Download, ChevronLeft,
    PieChart as PieChartIcon, BarChart3, Target, ArrowUpRight, ArrowDownRight,
    Users2, ClipboardCheck, GraduationCap, Building2, List, X, Menu, FileText
} from 'lucide-react';
import { HelpButton } from '@/components/HelpButton';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, Legend
} from 'recharts';
import JapanMap from '@/components/JapanMap';

// ─── 型定義 ───────────────────────────────────────────────
interface Applicant {
    id: string;
    name: string;
    status: string;
    recruiting_channel: string;
    region?: string;
    assignee_email?: string;
    final_assignee_email?: string;
    interview_date?: string;
    final_interview_date?: string;
    created_at?: string;
}

interface MonthlyStat {
    month: string;
    counts: {
        all: number;
        res1: number;
        interview1: number;
        pass1: number;
        resFinal: number;
        interviewFinal: number;
        passFinal: number;
        fail1: number;
        failFinal: number;
        dropBefore1: number;
        channels: Record<string, number>;
    };
    goals?: Record<string, number | string>;
}

const COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444', '#6366F1'];

// ステータス分類定義
const STATUS_GROUPS = {
    PHASE_B: ['最終合格', '社員情報登録中', '研修開始待ち', '研修中', '常駐前'],
    AFTER_1ST_PASS: ['最終面接調整中', '最終面接待ち', '最終合格', '最終不合格', '最終前連絡不能', '社員情報登録中', '研修開始待ち', '研修中', '常駐前'],
    AFTER_1ST_RES: ['1次面接待ち', '最終面接調整中', '最終面接待ち', '最終合格', '最終不合格', '最終前連絡不能', '1次不合格', '社員情報登録中', '研修開始待ち', '研修中', '常駐前'],
    FINAL_RES: ['最終面接調整中', '最終面接待ち', '最終合格', '最終不合格', '最終前連絡不能', '社員情報登録中', '研修開始待ち', '研修中', '常駐前'],
    FINAL_INTERVIEW: ['最終面接待ち', '最終合格', '最終不合格', '最終前連絡不能', '社員情報登録中', '研修開始待ち', '研修中', '常駐前']
};

// ─── コンポーネント ──────────────────────────────────────────

function getISOWeekString(dateRaw: string | Date | undefined): string | null {
    if (!dateRaw) return null;
    const d = new Date(dateRaw);
    if (isNaN(d.getTime())) return null;
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
    const week1 = new Date(d.getFullYear(), 0, 4);
    const weekNum = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
    return `${d.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

function MultiSelectFilter({ label, options, selected, onChange }: {
    label: string, options: string[], selected: string[], onChange: (val: string[]) => void
}) {
    const toggle = (opt: string) => {
        if (selected.includes(opt)) {
            onChange(selected.filter(s => s !== opt));
        } else {
            onChange([...selected, opt]);
        }
    };

    return (
        <div className="space-y-2">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{label}</span>
            <div className="flex flex-wrap gap-2">
                {options.map(opt => (
                    <button
                        key={opt}
                        onClick={() => toggle(opt)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all border ${selected.includes(opt)
                            ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-100'
                            : 'bg-white border-gray-200 text-gray-500 hover:border-blue-400 hover:text-blue-500'
                            }`}
                    >
                        {opt}
                    </button>
                ))}
                {selected.length > 0 && (
                    <button
                        onClick={() => onChange([])}
                        className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all flex items-center gap-1"
                    >
                        <X className="w-3 h-3" /> クリア
                    </button>
                )}
            </div>
        </div>
    );
}

function StatCard({ label, value, subValue, icon, color }: {
    label: string;
    value: string | number;
    subValue?: string;
    icon: React.ReactNode;
    color: string;
}) {
    return (
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 relative overflow-hidden group">
            <div className={`absolute top-0 right-0 w-32 h-32 -mr-16 -mt-16 rounded-full opacity-10 ${color} transition-transform group-hover:scale-110`} />
            <div className="flex justify-between items-start mb-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${color.replace('bg-', 'bg-opacity-10 ')}`}>
                    {icon}
                </div>
            </div>
            <div className="text-3xl font-black text-gray-900 mb-1">{value}</div>
            <div className="text-sm font-bold text-gray-400 mb-2 uppercase tracking-tight">{label}</div>
            {subValue && <div className="text-xs text-gray-500 font-medium">{subValue}</div>}
        </div>
    );
}

export default function ReportsPage() {
    const [applicants, setApplicants] = useState<Applicant[]>([]);
    const [kpiGoals, setKpiGoals] = useState<Record<string, Record<string, number | string>>>({});
    const [loading, setLoading] = useState(true);
    const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
    const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [reportMode, setReportMode] = useState<'month' | 'week'>('month');
    const [selectedPeriod, setSelectedPeriod] = useState('');

    const fetchData = useCallback(async () => {
        try {
            const res = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'get_applicants' }),
            });
            const data = await res.json();
            if (data.applicants) setApplicants(data.applicants);
            if (data.kpiGoals) setKpiGoals(data.kpiGoals);
        } catch (e) {
            console.error('Fetch error:', e);
        } finally {
            setLoading(false);
        }
    }, []);

    const downloadMonthlyCSV = useCallback((monthStr: string, statsData: any) => {
        const monthStat = statsData.monthlyStats.find((m: any) => m.month === monthStr);
        if (!monthStat) return;

        const metrics = [
            { label: '応募数', key: 'all' },
            { label: '一次予約数', key: 'res1' },
            { label: '一次面接数', key: 'interview1' },
            { label: '一次合格数', key: 'pass1' },
            { label: '最終予約数', key: 'resFinal' },
            { label: '最終面接数', key: 'interviewFinal' },
            { label: '最終合格数', key: 'passFinal' },
        ];

        let csvContent = "項目,実績値,目標値,達成率\n";

        metrics.forEach(row => {
            const actual = (monthStat.counts as any)[row.key];
            const goalRaw = monthStat.goals?.[row.label];
            const achievement = goalRaw ? Math.round((actual / Number(goalRaw)) * 100) + '%' : '-';
            csvContent += `${row.label},${actual},${goalRaw || '-'},${achievement}\n`;
        });

        const percents = [
            { label: '一次面接設定率', calc: (c: any) => c.all > 0 ? (c.res1 / c.all * 100).toFixed(1) : '0' },
            { label: '一次面接通過率', calc: (c: any) => c.interview1 > 0 ? (c.pass1 / c.interview1 * 100).toFixed(1) : '0' },
            { label: '最終面接通過率', calc: (c: any) => c.interviewFinal > 0 ? (c.passFinal / c.interviewFinal * 100).toFixed(1) : '0' },
            { label: '一次不合格率', calc: (c: any) => c.interview1 > 0 ? (c.fail1 / c.interview1 * 100).toFixed(1) : '0' },
            { label: '最終不合格率', calc: (c: any) => c.interviewFinal > 0 ? (c.failFinal / c.interviewFinal * 100).toFixed(1) : '0' },
            { label: '一次前離脱率', calc: (c: any) => c.all > 0 ? (c.dropBefore1 / c.all * 100).toFixed(1) : '0' },
        ];

        percents.forEach(row => {
            const actualPercent = row.calc(monthStat.counts);
            const goalRaw = monthStat.goals?.[row.label];
            let goalStr = '-';
            let achievement = '-';
            if (goalRaw != null && String(goalRaw) !== '') {
                let num = Number(goalRaw);
                let goalNum = isNaN(num) ? parseFloat(String(goalRaw)) : (num > 0 && num <= 1 ? num * 100 : num);
                goalStr = goalNum.toFixed(1) + '%';
                achievement = Math.round((parseFloat(actualPercent) / goalNum) * 100) + '%'
            }
            csvContent += `${row.label},${actualPercent}%,${goalStr},${achievement}\n`;
        });

        // 媒体別
        if (statsData.reportChannels && statsData.reportChannels.length > 0) {
            csvContent += `\n--- 媒体別 ---\n`;
            statsData.reportChannels.forEach((ch: string) => {
                const actual = monthStat.counts.channels ? (monthStat.counts.channels[ch] || 0) : 0;
                const goalRaw = monthStat.goals?.[ch];
                const achievement = goalRaw ? Math.round((actual / Number(goalRaw)) * 100) + '%' : '-';
                csvContent += `${ch},${actual},${goalRaw || '-'},${achievement}\n`;
            });
        }

        const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `ATS_Report_${monthStr}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // フィルタ項目の抽出
    const filterOptions = useMemo(() => {
        const channels = Array.from(new Set(applicants.map(a => a.recruiting_channel || '未設定'))).sort();
        const assignees = Array.from(new Set([
            ...applicants.map(a => a.assignee_email || '未設定'),
            ...applicants.map(a => a.final_assignee_email || '未設定')
        ].filter(e => e !== '未設定'))).sort();
        return { channels, assignees };
    }, [applicants]);

    // フィルタリング
    const filteredApplicants = useMemo(() => {
        return applicants.filter(a => {
            const channelMatch = selectedChannels.length === 0 || selectedChannels.includes(a.recruiting_channel || '未設定');
            const assigneeMatch = selectedAssignees.length === 0 ||
                (a.assignee_email && selectedAssignees.includes(a.assignee_email)) ||
                (a.final_assignee_email && selectedAssignees.includes(a.final_assignee_email));
            return channelMatch && assigneeMatch;
        });
    }, [applicants, selectedChannels, selectedAssignees]);

    const interviewerStats = useMemo(() => {
        const counts: Record<string, { first: number, final: number }> = {};
        const now = new Date();
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(now.getMonth() - 1);

        filteredApplicants.forEach(a => {
            if (a.assignee_email && a.interview_date) {
                const date = new Date(a.interview_date);
                if (!isNaN(date.getTime()) && date >= oneMonthAgo && date <= now) {
                    const email = a.assignee_email.split('@')[0];
                    if (!counts[email]) counts[email] = { first: 0, final: 0 };
                    counts[email].first++;
                }
            }
            if (a.final_assignee_email && a.final_interview_date) {
                const date = new Date(a.final_interview_date);
                if (!isNaN(date.getTime()) && date >= oneMonthAgo && date <= now) {
                    const email = a.final_assignee_email.split('@')[0];
                    if (!counts[email]) counts[email] = { first: 0, final: 0 };
                    counts[email].final++;
                }
            }
        });

        return Object.entries(counts)
            .map(([email, c]) => ({ name: email, '1次面接': c.first, '最終面接': c.final, total: c.first + c.final }))
            .sort((a, b) => b.total - a.total);
    }, [filteredApplicants]);

    const stats = useMemo(() => {
        const calculateMetrics = (list: Applicant[]) => {
            const all = list.length;
            // 応募数：全ステータス
            const res1 = list.filter(a => a.status !== '1次前連絡不能').length;
            // 一次面接数：1次面接待ち + 以降
            const interview1 = list.filter(a => !['1次面接調整中', '1次前連絡不能'].includes(a.status)).length;
            // 一次合格数：最終面接調整中 ＋ 以降
            const pass1 = list.filter(a => STATUS_GROUPS.AFTER_1ST_PASS.includes(a.status)).length;
            // 最終予約数
            const resFinal = list.filter(a => STATUS_GROUPS.FINAL_RES.includes(a.status)).length;
            // 最終面接数
            const interviewFinal = list.filter(a => STATUS_GROUPS.FINAL_INTERVIEW.includes(a.status)).length;
            // 最終合格数
            const passFinal = list.filter(a => STATUS_GROUPS.PHASE_B.includes(a.status)).length;
            const fail1 = list.filter(a => a.status === '1次不合格').length;
            const failFinal = list.filter(a => a.status === '最終不合格').length;
            const dropBefore1 = list.filter(a => a.status === '1次前連絡不能').length;

            const channels: Record<string, number> = {};
            list.forEach(a => {
                let c = a.recruiting_channel || '未設定';
                if (c === 'Wantedly(スカウト)') c = 'Wantedly';
                if (c === 'インフラ(スカウト)') c = 'インフラ';
                channels[c] = (channels[c] || 0) + 1;
            });

            return {
                all, res1, interview1, pass1, resFinal, interviewFinal, passFinal, fail1, failFinal, dropBefore1, channels
            };
        };

        // 全体KPIなどは期間フィルターがセットされていれば絞り込む
        let periodFiltered = filteredApplicants;
        if (selectedPeriod) {
            periodFiltered = filteredApplicants.filter(a => {
                const dateKey = reportMode === 'month'
                    ? (a.created_at ? a.created_at.substring(0, 7) : '')
                    : getISOWeekString(a.created_at);
                return dateKey === selectedPeriod;
            });
        }
        const overall = calculateMetrics(periodFiltered);

        // 推移集計 (月次・週次)
        const trendMap: Record<string, Applicant[]> = {};
        filteredApplicants.forEach(a => {
            let key = '';
            if (reportMode === 'month') {
                const d = a.created_at ? new Date(a.created_at) : new Date();
                key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            } else {
                key = getISOWeekString(a.created_at) || '未設定';
            }
            if (!trendMap[key]) trendMap[key] = [];
            trendMap[key].push(a);
        });

        const monthlyStats: MonthlyStat[] = Object.entries(trendMap)
            .filter(([k]) => k !== '未設定')
            .map(([month, list]) => ({
                month,
                counts: calculateMetrics(list),
                goals: reportMode === 'month' ? (kpiGoals[month] || {}) : {}
            }))
            .sort((a, b) => b.month.localeCompare(a.month)) // 新しい順
            .slice(0, 6); // 直近6件

        // ファネルデータ（全体用）
        const funnelData = [
            { name: '応募', value: overall.all, fill: '#3B82F6' },
            { name: '1次予約', value: overall.res1, fill: '#6366F1' },
            { name: '1次面接', value: overall.interview1, fill: '#8B5CF6' },
            { name: '1次合格', value: overall.pass1, fill: '#EC4899' },
            { name: '最終予約', value: overall.resFinal, fill: '#F59E0B' },
            { name: '最終面接', value: overall.interviewFinal, fill: '#F97316' },
            { name: '最終合格', value: overall.passFinal, fill: '#10B981' },
        ];

        // 媒体別
        const channels: Record<string, number> = {};
        periodFiltered.forEach(a => {
            let c = a.recruiting_channel || '未設定';
            if (c === 'Wantedly(スカウト)') c = 'Wantedly';
            if (c === 'インフラ(スカウト)') c = 'インフラ';
            channels[c] = (channels[c] || 0) + 1;
        });
        const channelData = Object.entries(channels).map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);

        const dynamicChannels = new Set<string>();
        filteredApplicants.forEach(a => {
            if (a.recruiting_channel && a.recruiting_channel !== '未設定') {
                let c = a.recruiting_channel;
                if (c === 'Wantedly(スカウト)') c = 'Wantedly';
                if (c === 'インフラ(スカウト)') c = 'インフラ';
                dynamicChannels.add(c);
            }
        });
        Object.values(kpiGoals).forEach((mGoals: any) => {
            Object.keys(mGoals).forEach(k => {
                const FUNNEL_KEYS = ['応募数', '一次予約数', '一次面接数', '一次合格数', '最終予約数', '最終面接数', '最終合格数'];
                if (!FUNNEL_KEYS.includes(k) && !k.endsWith('率') && !k.endsWith('数')) {
                    dynamicChannels.add(k);
                }
            });
        });
        const reportChannels = Array.from(dynamicChannels).sort();

        return { overall, monthlyStats, funnelData, channelData, reportChannels };
    }, [filteredApplicants, kpiGoals, reportMode, selectedPeriod]);

    if (loading) {
        return (
            <div className="ml-60 p-8 min-h-screen flex items-center justify-center bg-[#F8FAFC]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F8FAFC]">
            {/* モバイル用ヘッダー */}
            <div className="lg:hidden bg-white px-4 py-3 flex items-center justify-between border-b border-gray-100 shadow-sm sticky top-0 z-30">
                <div className="flex items-center gap-2">
                    <div className="bg-gray-900 p-1.5 rounded-lg">
                        <img src="/brand-mark.svg" alt="App logo" className="h-4 w-auto grayscale invert" />
                    </div>
                    <span className="font-black text-lg tracking-tighter uppercase text-gray-900">ATS</span>
                </div>
                <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                    {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
            </div>

            {/* サイドバー */}
            <div className={`fixed inset-0 bg-black/50 z-40 transition-opacity lg:hidden ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsSidebarOpen(false)} />
            <aside className={`fixed left-0 top-0 h-full w-60 bg-[#1A1C1E] flex flex-col px-5 py-8 z-50 transform transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="flex items-center justify-between mb-10 px-2 lg:justify-start">
                    <div className="flex items-center gap-3">
                        <div className="bg-white p-2 rounded-xl shadow-lg shadow-black/20">
                            <img src="/brand-mark.svg" alt="App logo" className="h-6 w-auto" />
                        </div>
                        <span className="text-white font-black text-xl tracking-tighter uppercase">ATS</span>
                    </div>
                    <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden p-1 text-gray-400 hover:text-white">
                        <X className="w-6 h-6" />
                    </button>
                </div>
                <nav className="space-y-1">
                    <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest px-2 mb-2">メインメニュー</p>
                    {[
                        { icon: <LayoutGrid className="w-4 h-4" />, label: 'ダッシュボード', href: '/' },

                        { icon: <TrendingUp className="w-4 h-4" />, label: 'レポート', href: '/reports', active: true },
                        { icon: <Target className="w-4 h-4" />, label: '月間目標設定', href: '/kpi' },

                        { icon: <BarChart3 className="w-4 h-4" />, label: '現状分析', href: '/attributes' },
                        { icon: <Users className="w-4 h-4" />, label: 'メンバー詳細', href: '/members' },
                        { icon: <FileText className="w-4 h-4" />, label: '各種依頼', href: '/requests' },
                    ].map(({ icon, label, href, active }) => (
                        <a key={label} href={href} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${active ? 'bg-blue-500/20 text-white' : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'}`}>
                            {icon}{label}
                        </a>
                    ))}
                </nav>
            </aside>

            {/* メインコンテンツ */}
            <main className="lg:ml-60 p-4 sm:p-8">
                {/* 背景ロゴ装飾 */}


                <div className="relative z-10">
                    <div className="flex justify-between items-start mb-6 sm:mb-8">
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">採用レポート</h1>
                                <HelpButton
                                    title="採用レポートの使い方"
                                    steps={[
                                        '採用媒体・担当者でフィルタリングできます',
                                        'KPIカードで総応募数・合格率・採用確定数が確認できます',
                                        '選考ファネルグラフで各工程の人数を可視化しています',
                                        '媒体別円グラフでどの採用媒体からの応募が多いか分かります',
                                        '月次推移テーブルで目標値との達成度を確認できます',
                                        '目標値は「月間目標設定」ページから設定可能です',
                                    ]}
                                />
                            </div>
                            <p className="text-gray-400 text-xs sm:text-sm mt-1 uppercase font-bold tracking-widest">Recruitment Performance Analytics</p>
                        </div>
                    </div>

                    {/* フィルタセクション */}
                    <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-gray-100 mb-8 space-y-4 sm:space-y-6">
                        <div className="flex items-center gap-2 mb-2">
                            <Filter className="w-4 h-4 text-blue-500" />
                            <h3 className="text-xs font-black text-gray-700 uppercase tracking-wider">レポート絞り込み</h3>
                        </div>
                        <div className="flex flex-col gap-4 mb-4 pb-4 border-b border-gray-100">
                            <div className="flex gap-2">
                                <button 
                                   onClick={() => { setReportMode('month'); setSelectedPeriod(''); }} 
                                   className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${reportMode === 'month' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                                >月間表示</button>
                                <button 
                                   onClick={() => { setReportMode('week'); setSelectedPeriod(''); }} 
                                   className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${reportMode === 'week' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                                >週間表示</button>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">対象期間 (詳細分析用)</span>
                                <input 
                                    type={reportMode === 'month' ? 'month' : 'week'} 
                                    value={selectedPeriod} 
                                    onChange={(e) => setSelectedPeriod(e.target.value)} 
                                    className="bg-white border border-gray-200 px-3 py-1.5 rounded-xl text-sm text-gray-700 outline-none focus:ring-2 focus:ring-blue-500/10 cursor-pointer h-[34px] w-40"
                                />
                                {selectedPeriod && (
                                    <button 
                                       onClick={() => setSelectedPeriod('')} 
                                       className="text-[11px] font-bold text-gray-400 hover:text-gray-600"
                                    >クリア</button>
                                )}
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <MultiSelectFilter
                                label="採用媒体"
                                options={filterOptions.channels}
                                selected={selectedChannels}
                                onChange={setSelectedChannels}
                            />
                            <MultiSelectFilter
                                label="担当者"
                                options={filterOptions.assignees}
                                selected={selectedAssignees}
                                onChange={setSelectedAssignees}
                            />
                        </div>
                    </div>

                    {/* KPI Stats */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
                        <StatCard
                            label="総応募数"
                            value={stats.overall.all}
                            icon={<Users2 className="w-6 h-6 text-blue-600" />}
                            color="bg-blue-600"
                        />
                        <StatCard
                            label="1次合格率"
                            value={stats.overall.interview1 > 0 ? `${(stats.overall.pass1 / stats.overall.interview1 * 100).toFixed(1)}%` : '0%'}
                            icon={<ClipboardCheck className="w-6 h-6 text-indigo-600" />}
                            color="bg-indigo-600"
                        />
                        <StatCard
                            label="最終合格率"
                            value={stats.overall.interviewFinal > 0 ? `${(stats.overall.passFinal / stats.overall.interviewFinal * 100).toFixed(1)}%` : '0%'}
                            icon={<Target className="w-6 h-6 text-purple-600" />}
                            color="bg-purple-600"
                        />
                        <StatCard
                            label="採用確定数"
                            value={stats.overall.passFinal}
                            icon={<Building2 className="w-6 h-6 text-emerald-600" />}
                            color="bg-emerald-600"
                            subValue={`全体決定率: ${(stats.overall.passFinal / stats.overall.all * 100).toFixed(1)}%`}
                        />
                    </div>

                    <div className="flex flex-col xl:flex-row gap-8 mb-10">
                        {/* 採用ファネル */}
                        <div className="xl:w-7/12 bg-white rounded-[2rem] p-6 sm:p-8 shadow-sm border border-gray-100">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                                <h2 className="text-lg font-black text-gray-800 flex items-center gap-2 uppercase tracking-tight">
                                    <Target className="w-5 h-5 text-blue-500" /> 選考ファネル
                                </h2>
                            </div>
                            <div className="h-[400px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart layout="vertical" data={stats.funnelData}>
                                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                                        <XAxis type="number" hide />
                                        <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: '#1f2937', fontWeight: 800, fontSize: 12 }} />
                                        <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                        <Bar dataKey="value" radius={[0, 10, 10, 0]} barSize={34}>
                                            {stats.funnelData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.fill} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* 媒体別 */}
                        <div className="xl:w-5/12 bg-white rounded-[2rem] p-6 sm:p-8 shadow-sm border border-gray-100">
                            <h2 className="text-lg font-black text-gray-800 mb-8 uppercase tracking-tight flex items-center gap-2">
                                <PieChartIcon className="w-5 h-5 text-indigo-500" /> 媒体別集計
                            </h2>
                            <div className="h-[320px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={stats.channelData} dataKey="value" innerRadius={60} outerRadius={100} paddingAngle={5}>
                                            {stats.channelData.map((_, index) => (
                                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                        <Legend iconType="circle" />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>

                    {/* 47都道府県アタック！ */}
                    <div className="mb-10">
                        <JapanMap applicants={filteredApplicants} />
                    </div>

                    {/* 担当者別 面接実施数（過去1ヶ月） */}
                    <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-gray-100 mb-10">
                        <div className="flex justify-between items-center mb-8">
                            <h2 className="text-lg font-black text-gray-800 flex items-center gap-2 uppercase tracking-tight">
                                <Users className="w-5 h-5 text-emerald-500" /> 面接担当者別 実施数（過去1ヶ月）
                            </h2>
                            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
                                直近30日の面接履歴
                            </span>
                        </div>
                        <div className="h-[320px]">
                            {interviewerStats.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={interviewerStats}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                        <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 12, fontWeight: 700 }} axisLine={false} tickLine={false} />
                                        <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                                        <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                                        <Legend iconType="circle" />
                                        <Bar dataKey="1次面接" fill="#3B82F6" radius={[4, 4, 0, 0]} barSize={24} />
                                        <Bar dataKey="最終面接" fill="#F59E0B" radius={[4, 4, 0, 0]} barSize={24} />
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                    <p className="text-sm font-bold text-gray-400">過去1ヶ月の面接実施データがありません</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 月次実績テーブル */}
                    <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-gray-100 mb-10 overflow-x-auto">
                        <div className="flex justify-between items-center mb-8">
                            <h2 className="text-lg font-black text-gray-800 flex items-center gap-3 uppercase tracking-tight">
                                <List className="w-5 h-5 text-gray-400" /> 月次選考実績レポート
                            </h2>
                            <div className="flex gap-2">
                                <div className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-[10px] font-bold">実績値</div>
                                <div className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-bold">％ 指標</div>
                            </div>
                        </div>

                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b-2 border-gray-50">
                                    <th className="py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest px-4">集計項目</th>
                                    {stats.monthlyStats.map(m => (
                                        <th key={m.month} className="py-4 text-center px-4 relative group">
                                            <div className="text-sm font-black text-gray-800">
                                                {reportMode === 'month' ? m.month.split('-')[1] + '月' : '第' + m.month.split('-W')[1] + '週'}<br />
                                                <span className="text-[10px] text-gray-400 font-normal">{reportMode === 'month' ? m.month.split('-')[0] : m.month.split('-W')[0]}</span>
                                            </div>
                                            <button
                                                onClick={() => downloadMonthlyCSV(m.month, stats)}
                                                className="mt-2 text-[10px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1 rounded-full flex items-center justify-center gap-1 mx-auto transition-colors"
                                            >
                                                <Download className="w-3 h-3" /> CSV
                                            </button>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {/* 実績セクション */}
                                <tr className="bg-gray-50/50"><td colSpan={7} className="py-2 px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">実績値（人数）</td></tr>
                                {[
                                    { label: '応募数', key: 'all' },
                                    { label: '一次予約数', key: 'res1' },
                                    { label: '一次面接数', key: 'interview1' },
                                    { label: '一次合格数', key: 'pass1' },
                                    { label: '最終予約数', key: 'resFinal' },
                                    { label: '最終面接数', key: 'interviewFinal' },
                                    { label: '最終合格数', key: 'passFinal' },
                                ].map(row => (
                                    <tr key={row.key} className="hover:bg-blue-50/30 transition-colors">
                                        <td className="py-4 px-4 text-xs font-bold text-gray-600">{row.label}</td>
                                        {stats.monthlyStats.map(m => {
                                            const actual = (m.counts as any)[row.key];
                                            const goalRaw = m.goals?.[row.label];
                                            const achievement = goalRaw ? Math.round((actual / Number(goalRaw)) * 100) : null;

                                            return (
                                                <td key={m.month} className="py-4 px-4 text-center">
                                                    <div className="text-sm font-black text-gray-900">{actual}</div>
                                                    {goalRaw ? (
                                                        <div className="text-[10px] font-bold mt-1 flex flex-col items-center gap-0.5">
                                                            <span className="text-gray-400">目標: {goalRaw}</span>
                                                            <span className={achievement && achievement >= 100 ? "text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full" : "text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full"}>
                                                                達成: {achievement}%
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div className="text-[10px] font-bold text-gray-300 mt-1">-</div>
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}

                                {/* 計算指標セクション */}
                                <tr className="bg-gray-50/50"><td colSpan={7} className="py-2 px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">計算指標（％）</td></tr>
                                {[
                                    { label: '一次面接設定率', calc: (c: any) => c.all > 0 ? (c.res1 / c.all * 100).toFixed(1) : '0' },
                                    { label: '一次面接通過率', calc: (c: any) => c.interview1 > 0 ? (c.pass1 / c.interview1 * 100).toFixed(1) : '0' },
                                    { label: '最終面接通過率', calc: (c: any) => c.interviewFinal > 0 ? (c.passFinal / c.interviewFinal * 100).toFixed(1) : '0' },
                                    { label: '一次不合格率', calc: (c: any) => c.interview1 > 0 ? (c.fail1 / c.interview1 * 100).toFixed(1) : '0' },
                                    { label: '最終不合格率', calc: (c: any) => c.interviewFinal > 0 ? (c.failFinal / c.interviewFinal * 100).toFixed(1) : '0' },
                                    { label: '一次前離脱率', calc: (c: any) => c.all > 0 ? (c.dropBefore1 / c.all * 100).toFixed(1) : '0' },
                                ].map(row => (
                                    <tr key={row.label} className="hover:bg-emerald-50/30 transition-colors">
                                        <td className="py-4 px-4 text-xs font-bold text-gray-600">{row.label}</td>
                                        {stats.monthlyStats.map(m => {
                                            const actualPercent = row.calc(m.counts);
                                            const goalRaw = m.goals?.[row.label];
                                            let goalStr = '';
                                            let achievement: number | null = null;
                                            if (goalRaw != null && String(goalRaw) !== '') {
                                                let num = Number(goalRaw);
                                                let goalNum = isNaN(num) ? parseFloat(String(goalRaw)) : (num > 0 && num <= 1 ? num * 100 : num);
                                                goalStr = goalNum.toFixed(1) + '%';
                                                achievement = Math.round((parseFloat(actualPercent) / goalNum) * 100);
                                            }

                                            return (
                                                <td key={m.month} className="py-4 px-4 text-center">
                                                    <div className="text-sm font-black text-emerald-600">{actualPercent}%</div>
                                                    {goalStr ? (
                                                        <div className="text-[10px] font-bold mt-1 flex flex-col items-center gap-0.5">
                                                            <span className="text-gray-400">目標: {goalStr}</span>
                                                            <span className={achievement && achievement >= 100 ? "text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full" : "text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full"}>
                                                                達成: {achievement}%
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div className="text-[10px] font-bold text-gray-300 mt-1">-</div>
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}

                                {/* 媒体別セクション */}
                                {stats.reportChannels && stats.reportChannels.length > 0 && (
                                    <>
                                        <tr className="bg-gray-50/50"><td colSpan={7} className="py-2 px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">媒体別実績（人数）</td></tr>
                                        {stats.reportChannels.map((ch: string) => (
                                            <tr key={`ch-${ch}`} className="hover:bg-indigo-50/30 transition-colors">
                                                <td className="py-4 px-4 text-xs font-bold text-gray-600">{ch}</td>
                                                {stats.monthlyStats.map(m => {
                                                    const actual = m.counts.channels ? (m.counts.channels[ch] || 0) : 0;
                                                    const goalRaw = m.goals?.[ch];
                                                    const achievement = goalRaw ? Math.round((actual / Number(goalRaw)) * 100) : null;

                                                    return (
                                                        <td key={`${ch}-${m.month}`} className="py-4 px-4 text-center">
                                                            <div className="text-sm font-black text-gray-900">{actual}</div>
                                                            {goalRaw ? (
                                                                <div className="text-[10px] font-bold mt-1 flex flex-col items-center gap-0.5">
                                                                    <span className="text-gray-400">目標: {goalRaw}</span>
                                                                    <span className={achievement && achievement >= 100 ? "text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full" : "text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full"}>
                                                                        達成: {achievement}%
                                                                    </span>
                                                                </div>
                                                            ) : (
                                                                <div className="text-[10px] font-bold text-gray-300 mt-1">-</div>
                                                            )}
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        ))}
                                    </>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>
        </div>
    );
}
