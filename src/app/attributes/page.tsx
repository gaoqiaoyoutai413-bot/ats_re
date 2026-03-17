"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { LayoutGrid, Calendar, TrendingUp, Target, X, Menu, BarChart3 } from "lucide-react";
import { HelpButton } from "@/components/HelpButton";
import { ResponsiveContainer, BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts";

interface Applicant {
    id: string;
    name: string;
    status: string;
    created_at?: string;
    attributes?: string;
    interview_date?: string;
    final_interview_date?: string;
}

interface AttributeStat {
    attribute: string;
    applicants: number;
    firstInterviewed: number;
    finalInterviewed: number;
    hired: number;
    failed: number;
    hireRate: number;
    firstPassRate: number;
    finalPassRate: number;
    recentApplicants: number;
    recentHired: number;
    recentHireRate: number;
}

const HIRED_STATUSES = new Set(["社員情報登録中", "研修開始待ち", "研修中", "常駐前"]);
const FAILED_STATUSES = new Set(["1次不合格", "最終不合格"]);
const AFTER_FIRST_RESULT_STATUSES = new Set([
    "1次面接待ち",
    "最終面接調整中",
    "最終面接待ち",
    "最終不合格",
    "最終前連絡不能",
    "1次不合格",
    "社員情報登録中",
    "研修開始待ち",
    "研修中",
    "常駐前"
]);
const FINAL_INTERVIEW_STATUSES = new Set([
    "最終面接待ち",
    "最終不合格",
    "最終前連絡不能",
    "社員情報登録中",
    "研修開始待ち",
    "研修中",
    "常駐前"
]);

function parseAttributes(raw: unknown): string[] {
    if (Array.isArray(raw)) {
        return raw.map((v) => String(v || "").trim()).filter(Boolean);
    }
    const text = String(raw || "").trim();
    if (!text) return [];

    try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
            return parsed.map((v) => String(v || "").trim()).filter(Boolean);
        }
    } catch (_e) {
        // not JSON format
    }

    return text.split(/[,\n、]/).map((v) => v.trim()).filter(Boolean);
}

function isCurrentMonth(createdAt?: string): boolean {
    if (!createdAt) return false;
    const d = new Date(createdAt);
    if (Number.isNaN(d.getTime())) return false;
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

function parseYearMonth(ym: string): { year: number; month: number } | null {
    const m = String(ym || "").match(/^(\d{4})-(\d{2})$/);
    if (!m) return null;
    const year = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    if (Number.isNaN(year) || Number.isNaN(month) || month < 1 || month > 12) return null;
    return { year, month };
}

function isTargetMonth(createdAt: string | undefined, targetYm: string): boolean {
    if (!createdAt) return false;
    const d = new Date(createdAt);
    if (Number.isNaN(d.getTime())) return false;
    const parsed = parseYearMonth(targetYm);
    if (!parsed) return false;
    return d.getFullYear() === parsed.year && d.getMonth() + 1 === parsed.month;
}

function isInRecentMonths(createdAt?: string, monthCount = 3): boolean {
    if (!createdAt) return false;
    const d = new Date(createdAt);
    if (Number.isNaN(d.getTime())) return false;
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - (monthCount - 1), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return d >= start && d < end;
}

function isInRecentMonthsFromTarget(createdAt: string | undefined, targetYm: string, monthCount = 3): boolean {
    if (!createdAt) return false;
    const d = new Date(createdAt);
    if (Number.isNaN(d.getTime())) return false;
    const parsed = parseYearMonth(targetYm);
    if (!parsed) return false;
    const targetStart = new Date(parsed.year, parsed.month - 1, 1);
    const start = new Date(parsed.year, parsed.month - monthCount, 1);
    const end = new Date(parsed.year, parsed.month, 1);
    return d >= start && d < end;
}

function hasValidDate(value: unknown): boolean {
    if (!value) return false;
    const d = new Date(String(value));
    return !Number.isNaN(d.getTime());
}

function pct(num: number, den: number): number {
    if (!den) return 0;
    return (num / den) * 100;
}

function StatCard({
    title,
    value,
    color
}: {
    title: string;
    value: number;
    color: string;
}) {
    return (
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 relative overflow-hidden">
            <div className={`absolute top-0 right-0 w-24 h-24 -mr-12 -mt-12 rounded-full opacity-10 ${color}`} />
            <div className="text-3xl font-black text-gray-900">{value}</div>
            <div className="text-xs font-bold text-gray-400 mt-1 uppercase tracking-wider">{title}</div>
        </div>
    );
}

export default function AttributeSummaryPage() {
    const [rows, setRows] = useState<Applicant[]>([]);
    const [loading, setLoading] = useState(true);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [targetByAttribute, setTargetByAttribute] = useState<Record<string, string>>({});
    const [selectedMonth, setSelectedMonth] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    });

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/gas", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "get_applicants" })
            });
            const data = await res.json();
            const applicants = data.applicants || (Array.isArray(data) ? data : []);
            setRows(Array.isArray(applicants) ? applicants : []);
        } catch (e) {
            console.error("属性レポート取得失敗", e);
            setRows([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const monthLabel = useMemo(() => {
        const parsed = parseYearMonth(selectedMonth);
        if (!parsed) return selectedMonth;
        return `${parsed.year}年${parsed.month}月`;
    }, [selectedMonth]);

    const scopedRows = useMemo(
        () => rows.filter((r) => isTargetMonth(r.created_at, selectedMonth)),
        [rows, selectedMonth]
    );
    const recentRows = useMemo(
        () => rows.filter((r) => isInRecentMonthsFromTarget(r.created_at, selectedMonth, 3)),
        [rows, selectedMonth]
    );

    const stats = useMemo(() => {
        const currentMap = new Map<string, {
            applicants: number;
            firstInterviewed: number;
            finalInterviewed: number;
            hired: number;
            failed: number;
        }>();
        const recentMap = new Map<string, { applicants: number; hired: number }>();
        let totalHired = 0;
        let totalFailed = 0;

        scopedRows.forEach((row) => {
            const attrs = parseAttributes(row.attributes);
            const normalized = attrs.length ? Array.from(new Set(attrs)) : ["未設定"];
            const status = String(row.status || "").trim();
            const isHired = HIRED_STATUSES.has(status);
            const isFailed = FAILED_STATUSES.has(status);
            const hasFirst = hasValidDate(row.interview_date) || AFTER_FIRST_RESULT_STATUSES.has(status);
            const hasFinal = hasValidDate(row.final_interview_date) || FINAL_INTERVIEW_STATUSES.has(status);

            if (isHired) totalHired += 1;
            if (isFailed) totalFailed += 1;

            normalized.forEach((attr) => {
                const key = attr || "未設定";
                if (!currentMap.has(key)) {
                    currentMap.set(key, {
                        applicants: 0,
                        firstInterviewed: 0,
                        finalInterviewed: 0,
                        hired: 0,
                        failed: 0
                    });
                }
                const item = currentMap.get(key)!;
                item.applicants += 1;
                if (hasFirst) item.firstInterviewed += 1;
                if (hasFinal) item.finalInterviewed += 1;
                if (isHired) item.hired += 1;
                if (isFailed) item.failed += 1;
            });
        });

        recentRows.forEach((row) => {
            const attrs = parseAttributes(row.attributes);
            const normalized = attrs.length ? Array.from(new Set(attrs)) : ["未設定"];
            const status = String(row.status || "").trim();
            const isHired = HIRED_STATUSES.has(status);

            normalized.forEach((attr) => {
                const key = attr || "未設定";
                if (!recentMap.has(key)) {
                    recentMap.set(key, { applicants: 0, hired: 0 });
                }
                const item = recentMap.get(key)!;
                item.applicants += 1;
                if (isHired) item.hired += 1;
            });
        });

        const allAttrs = new Set<string>([
            ...Array.from(currentMap.keys()),
            ...Array.from(recentMap.keys())
        ]);

        const list: AttributeStat[] = Array.from(allAttrs).map((attr) => {
            const current = currentMap.get(attr) || {
                applicants: 0,
                firstInterviewed: 0,
                finalInterviewed: 0,
                hired: 0,
                failed: 0
            };
            const recent = recentMap.get(attr) || { applicants: 0, hired: 0 };
            return {
                attribute: attr,
                applicants: current.applicants,
                firstInterviewed: current.firstInterviewed,
                finalInterviewed: current.finalInterviewed,
                hired: current.hired,
                failed: current.failed,
                hireRate: pct(current.hired, current.applicants),
                firstPassRate: pct(current.finalInterviewed, current.firstInterviewed),
                finalPassRate: pct(current.hired, current.finalInterviewed),
                recentApplicants: recent.applicants,
                recentHired: recent.hired,
                recentHireRate: pct(recent.hired, recent.applicants)
            };
        }).sort((a, b) => {
            if (b.hired !== a.hired) return b.hired - a.hired;
            if (b.failed !== a.failed) return b.failed - a.failed;
            return b.applicants - a.applicants;
        });

        return {
            list,
            applicantsInMonth: scopedRows.length,
            totalHired,
            totalFailed,
            monthHireRate: pct(totalHired, scopedRows.length)
        };
    }, [scopedRows, recentRows]);

    const simulationRows = useMemo(() => {
        return stats.list.map((row) => {
            const targetRaw = targetByAttribute[row.attribute];
            const target = parseInt(targetRaw || "0", 10);
            const safeTarget = Number.isNaN(target) || target < 0 ? 0 : target;
            const baseRate = row.recentHireRate > 0 ? row.recentHireRate : row.hireRate;
            const requiredApplicants = baseRate > 0 ? Math.ceil(safeTarget / (baseRate / 100)) : null;
            return {
                ...row,
                targetHires: safeTarget,
                requiredApplicants,
                baseRate
            };
        });
    }, [stats.list, targetByAttribute]);

    const topRowsForChart = useMemo(() => stats.list.slice(0, 8), [stats.list]);

    return (
        <div className="min-h-screen bg-[#F8FAFC]">
            <div className="lg:hidden bg-white px-4 py-3 flex items-center justify-between border-b border-gray-100 shadow-sm sticky top-0 z-30">
                <div className="flex items-center gap-2">
                    <div className="bg-gray-900 p-1.5 rounded-lg">
                        <img src="/logo.png" alt="VEXUM Logo" className="h-4 w-auto grayscale invert" />
                    </div>
                    <span className="font-black text-lg tracking-tighter uppercase text-gray-900">ATS</span>
                </div>
                <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                    {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
            </div>

            <div className={`fixed inset-0 bg-black/50 z-40 transition-opacity lg:hidden ${isSidebarOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`} onClick={() => setIsSidebarOpen(false)} />
            <aside className={`fixed left-0 top-0 h-full w-60 bg-[#1A1C1E] flex flex-col px-5 py-8 z-50 transform transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
                <div className="flex items-center justify-between mb-10 px-2 lg:justify-start">
                    <div className="flex items-center gap-3">
                        <div className="bg-white p-2 rounded-xl shadow-lg shadow-black/20">
                            <img src="/logo.png" alt="VEXUM Logo" className="h-6 w-auto" />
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
                        { icon: <LayoutGrid className="w-4 h-4" />, label: "ダッシュボード", href: "/" },
                        { icon: <Calendar className="w-4 h-4" />, label: "面接カレンダー", href: "/calendar" },
                        { icon: <TrendingUp className="w-4 h-4" />, label: "レポート", href: "/reports" },
                        { icon: <Target className="w-4 h-4" />, label: "月間目標設定", href: "/kpi" },
                        { icon: <BarChart3 className="w-4 h-4" />, label: "広告レポート", href: "/ad-media" },
                        { icon: <BarChart3 className="w-4 h-4" />, label: "属性レポート", href: "/attributes", active: true }
                    ].map(({ icon, label, href, active }) => (
                        <a key={label} href={href} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${active ? "bg-blue-500/20 text-white" : "text-gray-400 hover:text-gray-200 hover:bg-white/5"}`}>
                            {icon}{label}
                        </a>
                    ))}
                </nav>
            </aside>

            <main className="lg:ml-60 p-4 sm:p-8">
                <div className="flex justify-between items-start mb-6 sm:mb-8">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">属性レポート</h1>
                            <HelpButton
                                title="属性レポートの使い方"
                                steps={[
                                    "対象は選択月応募（created_atが対象月）の応募者です",
                                    "属性ごとに応募数・ファネル通過・採用数・不合格数を表示します",
                                    "対象月より前3ヶ月の採用率を使って、対象月の必要応募数を試算できます",
                                    "採用は『社員情報登録中/研修開始待ち/研修中/常駐前』として集計します",
                                    "不合格は『1次不合格/最終不合格』として集計します"
                                ]}
                            />
                        </div>
                        <p className="text-gray-400 text-xs sm:text-sm mt-1 uppercase font-bold tracking-widest">{monthLabel} Attribute Outcome Summary</p>
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6">
                    <label className="block text-xs font-bold text-gray-500 mb-2">対象月</label>
                    <input
                        type="month"
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        className="bg-white border border-gray-200 rounded-lg p-2.5 text-sm font-semibold text-gray-800"
                    />
                </div>

                {loading ? (
                    <div className="h-64 bg-white border border-gray-100 rounded-2xl flex items-center justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                            <StatCard title="今月応募者数" value={stats.applicantsInMonth} color="bg-blue-500" />
                            <StatCard title="今月採用数" value={stats.totalHired} color="bg-emerald-500" />
                            <StatCard title="今月不合格数" value={stats.totalFailed} color="bg-rose-500" />
                        </div>
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6">
                            <p className="text-sm font-black text-gray-900">今月採用率</p>
                            <p className="text-2xl font-black text-blue-600 mt-1">{stats.monthHireRate.toFixed(1)}%</p>
                            <p className="text-xs text-gray-500 mt-1">採用率 = 対象月採用数 / 対象月応募者数</p>
                        </div>

                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
                            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
                                <h3 className="text-sm font-black text-gray-800 mb-4">属性別 採用/不合格（上位8属性）</h3>
                                <div className="h-72">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={topRowsForChart}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                            <XAxis dataKey="attribute" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={60} />
                                            <YAxis tick={{ fontSize: 11 }} />
                                            <Tooltip />
                                            <Bar dataKey="hired" name="採用数" fill="#10b981" radius={[6, 6, 0, 0]} />
                                            <Bar dataKey="failed" name="不合格数" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
                                <h3 className="text-sm font-black text-gray-800 mb-4">属性別 採用率（上位8属性）</h3>
                                <div className="h-72">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={topRowsForChart}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                            <XAxis dataKey="attribute" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={60} />
                                            <YAxis tick={{ fontSize: 11 }} unit="%" />
                                            <Tooltip formatter={(value) => `${Number(value || 0).toFixed(1)}%`} />
                                            <Bar dataKey="hireRate" name="採用率" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="px-5 py-4 border-b border-gray-100">
                                <p className="text-sm font-black text-gray-900">属性別サマリー（{monthLabel}）</p>
                                <p className="text-xs text-gray-500 mt-1">集計基準: created_at が対象月の応募者</p>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[980px]">
                                    <thead>
                                        <tr className="bg-gray-50">
                                            <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">属性</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">応募数</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">1次実施</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">最終実施</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">採用数</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">不合格数</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">採用率</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">1次→最終率</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">最終→採用率</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {stats.list.length === 0 ? (
                                            <tr>
                                                <td colSpan={9} className="px-4 py-10 text-center text-sm text-gray-400">
                                                    今月対象のデータがありません
                                                </td>
                                            </tr>
                                        ) : stats.list.map((item) => (
                                            <tr key={item.attribute} className="border-t border-gray-100">
                                                <td className="px-4 py-3 text-sm font-semibold text-gray-900">{item.attribute}</td>
                                                <td className="px-4 py-3 text-sm text-right font-semibold text-gray-700">{item.applicants}</td>
                                                <td className="px-4 py-3 text-sm text-right font-semibold text-gray-700">{item.firstInterviewed}</td>
                                                <td className="px-4 py-3 text-sm text-right font-semibold text-gray-700">{item.finalInterviewed}</td>
                                                <td className="px-4 py-3 text-sm text-right font-bold text-emerald-600">{item.hired}</td>
                                                <td className="px-4 py-3 text-sm text-right font-bold text-rose-600">{item.failed}</td>
                                                <td className="px-4 py-3 text-sm text-right font-bold text-blue-600">{item.hireRate.toFixed(1)}%</td>
                                                <td className="px-4 py-3 text-sm text-right font-semibold text-gray-700">{item.firstPassRate.toFixed(1)}%</td>
                                                <td className="px-4 py-3 text-sm text-right font-semibold text-gray-700">{item.finalPassRate.toFixed(1)}%</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden mt-6">
                            <div className="px-5 py-4 border-b border-gray-100">
                                <p className="text-sm font-black text-gray-900">採用目標シミュレーション</p>
                                <p className="text-xs text-gray-500 mt-1">
                                    直近3ヶ月採用率（なければ今月採用率）を使って、目標採用数に必要な応募数を試算
                                </p>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[820px]">
                                    <thead>
                                        <tr className="bg-gray-50">
                                            <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">属性</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">直近3ヶ月応募数</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">直近3ヶ月採用数</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">採用率(基準)</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">今月目標採用数</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">必要応募数(試算)</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {simulationRows.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">
                                                    シミュレーション対象データがありません
                                                </td>
                                            </tr>
                                        ) : simulationRows.map((row) => (
                                            <tr key={`sim-${row.attribute}`} className="border-t border-gray-100">
                                                <td className="px-4 py-3 text-sm font-semibold text-gray-900">{row.attribute}</td>
                                                <td className="px-4 py-3 text-sm text-right font-semibold text-gray-700">{row.recentApplicants}</td>
                                                <td className="px-4 py-3 text-sm text-right font-semibold text-gray-700">{row.recentHired}</td>
                                                <td className="px-4 py-3 text-sm text-right font-bold text-blue-600">{row.baseRate.toFixed(1)}%</td>
                                                <td className="px-4 py-3 text-sm text-right">
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        value={targetByAttribute[row.attribute] || ""}
                                                        onChange={(e) =>
                                                            setTargetByAttribute((prev) => ({
                                                                ...prev,
                                                                [row.attribute]: e.target.value
                                                            }))
                                                        }
                                                        className="w-20 text-right border border-gray-200 rounded-lg px-2 py-1 text-sm font-semibold"
                                                        placeholder="0"
                                                    />
                                                </td>
                                                <td className="px-4 py-3 text-sm text-right font-black text-gray-900">
                                                    {row.requiredApplicants === null ? "-" : row.requiredApplicants}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}
