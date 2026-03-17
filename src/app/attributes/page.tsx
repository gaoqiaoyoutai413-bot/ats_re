"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { LayoutGrid, Calendar, TrendingUp, Target, X, Menu, BarChart3 } from "lucide-react";
import { HelpButton } from "@/components/HelpButton";

interface Applicant {
    id: string;
    name: string;
    status: string;
    created_at?: string;
    attributes?: string;
}

interface AttributeStat {
    attribute: string;
    hired: number;
    failed: number;
    total: number;
}

const HIRED_STATUSES = new Set(["社員情報登録中", "研修開始待ち", "研修中", "常駐前"]);
const FAILED_STATUSES = new Set(["1次不合格", "最終不合格"]);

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
        const now = new Date();
        return `${now.getFullYear()}年${now.getMonth() + 1}月`;
    }, []);

    const scopedRows = useMemo(() => rows.filter((r) => isCurrentMonth(r.created_at)), [rows]);

    const stats = useMemo(() => {
        const map = new Map<string, AttributeStat>();
        let totalHired = 0;
        let totalFailed = 0;

        scopedRows.forEach((row) => {
            const attrs = parseAttributes(row.attributes);
            const normalized = attrs.length ? Array.from(new Set(attrs)) : ["未設定"];
            const isHired = HIRED_STATUSES.has(String(row.status || "").trim());
            const isFailed = FAILED_STATUSES.has(String(row.status || "").trim());

            if (isHired) totalHired += 1;
            if (isFailed) totalFailed += 1;

            normalized.forEach((attr) => {
                const key = attr || "未設定";
                if (!map.has(key)) {
                    map.set(key, { attribute: key, hired: 0, failed: 0, total: 0 });
                }
                const item = map.get(key)!;
                item.total += 1;
                if (isHired) item.hired += 1;
                if (isFailed) item.failed += 1;
            });
        });

        const list = Array.from(map.values()).sort((a, b) => {
            if (b.hired !== a.hired) return b.hired - a.hired;
            if (b.failed !== a.failed) return b.failed - a.failed;
            return b.total - a.total;
        });

        return {
            list,
            applicantsInMonth: scopedRows.length,
            totalHired,
            totalFailed
        };
    }, [scopedRows]);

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
                                    "対象は今月応募（created_atが今月）の応募者です",
                                    "属性ごとに採用数・不合格数・対象人数を表示します",
                                    "採用は『社員情報登録中/研修開始待ち/研修中/常駐前』として集計します",
                                    "不合格は『1次不合格/最終不合格』として集計します"
                                ]}
                            />
                        </div>
                        <p className="text-gray-400 text-xs sm:text-sm mt-1 uppercase font-bold tracking-widest">{monthLabel} Attribute Outcome Summary</p>
                    </div>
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

                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="px-5 py-4 border-b border-gray-100">
                                <p className="text-sm font-black text-gray-900">属性別サマリー（{monthLabel}）</p>
                                <p className="text-xs text-gray-500 mt-1">集計基準: created_at が今月の応募者</p>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[620px]">
                                    <thead>
                                        <tr className="bg-gray-50">
                                            <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">属性</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">採用数</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">不合格数</th>
                                            <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">対象人数</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {stats.list.length === 0 ? (
                                            <tr>
                                                <td colSpan={4} className="px-4 py-10 text-center text-sm text-gray-400">
                                                    今月対象のデータがありません
                                                </td>
                                            </tr>
                                        ) : stats.list.map((item) => (
                                            <tr key={item.attribute} className="border-t border-gray-100">
                                                <td className="px-4 py-3 text-sm font-semibold text-gray-900">{item.attribute}</td>
                                                <td className="px-4 py-3 text-sm text-right font-bold text-emerald-600">{item.hired}</td>
                                                <td className="px-4 py-3 text-sm text-right font-bold text-rose-600">{item.failed}</td>
                                                <td className="px-4 py-3 text-sm text-right font-semibold text-gray-700">{item.total}</td>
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
