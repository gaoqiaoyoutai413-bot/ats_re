"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    LayoutGrid, Calendar, TrendingUp, Target, Filter, X, Menu, BarChart3, Eye, Users, Bookmark, FileText
} from "lucide-react";
import { HelpButton } from "@/components/HelpButton";
import {
    ResponsiveContainer, BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip
} from "recharts";

interface AdMediaRow {
    title: string;
    region: string;
    job_type: string;
    industry: string;
    status: string;
    start_date: string;
    count_date: string;
    weekly_applications: number;
    weekly_pv: number;
    weekly_saves: number;
}

function StatCard({
    label, value, subValue, icon, color
}: {
    label: string;
    value: string | number;
    subValue?: string;
    icon: React.ReactNode;
    color: string;
}) {
    return (
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 relative overflow-hidden">
            <div className={`absolute top-0 right-0 w-28 h-28 -mr-14 -mt-14 rounded-full opacity-10 ${color}`} />
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center mb-4 ${color.replace("bg-", "bg-opacity-10 ")}`}>
                {icon}
            </div>
            <div className="text-3xl font-black text-gray-900">{value}</div>
            <div className="text-xs font-bold text-gray-400 mt-1 uppercase tracking-wider">{label}</div>
            {subValue && <div className="text-xs text-gray-500 mt-2">{subValue}</div>}
        </div>
    );
}

export default function AdMediaPage() {
    const [rows, setRows] = useState<AdMediaRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string>("");
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [selectedRegion, setSelectedRegion] = useState<string>("all");
    const [selectedStatus, setSelectedStatus] = useState<string>("all");

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const res = await fetch("/api/gas", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "get_ad_media_report" })
            });
            const data = await res.json();
            if (data?.error) {
                setError(String(data.error));
                setRows([]);
                return;
            }
            setRows(Array.isArray(data?.rows) ? data.rows : []);
        } catch (e) {
            console.error("広告レポート取得失敗", e);
            setError("広告データの取得に失敗しました。GAS設定またはシート権限を確認してください。");
            setRows([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const regions = useMemo(
        () => ["all", ...Array.from(new Set(rows.map((r) => r.region || "未設定")))],
        [rows]
    );
    const statuses = useMemo(
        () => ["all", ...Array.from(new Set(rows.map((r) => r.status || "未設定")))],
        [rows]
    );

    const filtered = useMemo(() => {
        return rows.filter((r) => {
            const regionOk = selectedRegion === "all" || (r.region || "未設定") === selectedRegion;
            const statusOk = selectedStatus === "all" || (r.status || "未設定") === selectedStatus;
            return regionOk && statusOk;
        });
    }, [rows, selectedRegion, selectedStatus]);

    const summary = useMemo(() => {
        const totalAds = filtered.length;
        const totalPv = filtered.reduce((acc, r) => acc + (Number(r.weekly_pv) || 0), 0);
        const totalApps = filtered.reduce((acc, r) => acc + (Number(r.weekly_applications) || 0), 0);
        const totalSaves = filtered.reduce((acc, r) => acc + (Number(r.weekly_saves) || 0), 0);
        const appRate = totalPv > 0 ? (totalApps / totalPv) * 100 : 0;
        const saveRate = totalPv > 0 ? (totalSaves / totalPv) * 100 : 0;
        return { totalAds, totalPv, totalApps, totalSaves, appRate, saveRate };
    }, [filtered]);

    const byRegion = useMemo(() => {
        const map: Record<string, number> = {};
        filtered.forEach((r) => {
            const key = r.region || "未設定";
            map[key] = (map[key] || 0) + (Number(r.weekly_applications) || 0);
        });
        return Object.entries(map)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 10);
    }, [filtered]);

    const byJob = useMemo(() => {
        const map: Record<string, number> = {};
        filtered.forEach((r) => {
            const key = r.job_type || "未設定";
            map[key] = (map[key] || 0) + (Number(r.weekly_pv) || 0);
        });
        return Object.entries(map)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 10);
    }, [filtered]);

    return (
        <div className="min-h-screen bg-gradient-to-b from-gray-50 via-white to-gray-50">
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
                        { icon: <BarChart3 className="w-4 h-4" />, label: "広告レポート", href: "/ad-media", active: true },
                        { icon: <BarChart3 className="w-4 h-4" />, label: "現状分析", href: "/attributes" },
                        { icon: <Users className="w-4 h-4" />, label: "メンバー詳細", href: "/members" },
                        { icon: <FileText className="w-4 h-4" />, label: "各種依頼", href: "/requests" },
                    ].map(({ icon, label, href, active }) => (
                        <a key={label} href={href} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${active ? "bg-blue-500/20 text-white" : "text-gray-400 hover:text-gray-200 hover:bg-white/5"}`}>
                            {icon}{label}
                        </a>
                    ))}
                </nav>
            </aside>

            <main className="lg:ml-60 p-4 sm:p-8">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">広告レポート</h1>
                            <HelpButton
                                title="広告レポートの使い方"
                                steps={[
                                    "固定のスプレッドシートから広告データを取得して表示します",
                                    "地域・ステータスで絞り込みできます",
                                    "応募数・PV・保存数と、応募率/保存率を確認できます",
                                    "下部の一覧で案件ごとの詳細数値を確認できます"
                                ]}
                            />
                        </div>
                        <p className="text-gray-400 text-xs sm:text-sm mt-1 uppercase font-bold tracking-widest">Ad Performance Overview</p>
                    </div>
                    <button
                        onClick={fetchData}
                        className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50"
                    >
                        再読込
                    </button>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6">
                    <div className="flex items-center gap-2 mb-3">
                        <Filter className="w-4 h-4 text-blue-500" />
                        <p className="text-xs font-black text-gray-700 uppercase tracking-wider">絞り込み</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select value={selectedRegion} onChange={(e) => setSelectedRegion(e.target.value)} className="w-full p-3 bg-white border border-gray-200 rounded-xl text-sm">
                            {regions.map((r) => <option key={r} value={r}>{r === "all" ? "全地域" : r}</option>)}
                        </select>
                        <select value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)} className="w-full p-3 bg-white border border-gray-200 rounded-xl text-sm">
                            {statuses.map((s) => <option key={s} value={s}>{s === "all" ? "全ステータス" : s}</option>)}
                        </select>
                    </div>
                </div>

                {loading ? (
                    <div className="h-64 bg-white border border-gray-100 rounded-2xl flex items-center justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
                    </div>
                ) : (
                    <>
                        {error && (
                            <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                                <p className="font-bold mb-1">データ取得エラー</p>
                                <p className="break-all">{error}</p>
                            </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                            <StatCard label="掲載案件数" value={summary.totalAds} icon={<BarChart3 className="w-5 h-5 text-blue-500" />} color="bg-blue-500" />
                            <StatCard label="週間PV合計" value={summary.totalPv.toLocaleString()} icon={<Eye className="w-5 h-5 text-indigo-500" />} color="bg-indigo-500" />
                            <StatCard label="週間応募合計" value={summary.totalApps.toLocaleString()} subValue={`応募率 ${summary.appRate.toFixed(1)}%`} icon={<Users className="w-5 h-5 text-emerald-500" />} color="bg-emerald-500" />
                            <StatCard label="週間保存合計" value={summary.totalSaves.toLocaleString()} subValue={`保存率 ${summary.saveRate.toFixed(1)}%`} icon={<Bookmark className="w-5 h-5 text-amber-500" />} color="bg-amber-500" />
                        </div>

                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
                            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
                                <h3 className="text-sm font-black text-gray-800 mb-4">地域別 応募数（Top10）</h3>
                                <div className="h-72">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={byRegion}>
                                            <CartesianGrid strokeDasharray="3 3" />
                                            <XAxis dataKey="name" interval={0} angle={-20} textAnchor="end" height={60} />
                                            <YAxis />
                                            <Tooltip />
                                            <Bar dataKey="value" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
                                <h3 className="text-sm font-black text-gray-800 mb-4">職種別 PV（Top10）</h3>
                                <div className="h-72">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={byJob}>
                                            <CartesianGrid strokeDasharray="3 3" />
                                            <XAxis dataKey="name" interval={0} angle={-20} textAnchor="end" height={60} />
                                            <YAxis />
                                            <Tooltip />
                                            <Bar dataKey="value" fill="#6366F1" radius={[6, 6, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
                            <h3 className="text-sm font-black text-gray-800 mb-4">広告データ一覧</h3>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left min-w-[1000px]">
                                    <thead>
                                        <tr className="border-b border-gray-100">
                                            {["タイトル", "地域", "職種", "業種", "ステータス", "募集開始日", "募集数計算日", "一週間応募数", "一週間PV数", "一週間保存数"].map((h) => (
                                                <th key={h} className="py-2 px-2 text-[10px] font-bold text-gray-500 uppercase tracking-wider">{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {filtered.map((r, idx) => (
                                            <tr key={`${r.title}-${idx}`} className="hover:bg-gray-50/70">
                                                <td className="py-2 px-2 text-sm font-semibold text-gray-800">{r.title}</td>
                                                <td className="py-2 px-2 text-xs text-gray-600">{r.region || "-"}</td>
                                                <td className="py-2 px-2 text-xs text-gray-600">{r.job_type || "-"}</td>
                                                <td className="py-2 px-2 text-xs text-gray-600">{r.industry || "-"}</td>
                                                <td className="py-2 px-2 text-xs text-gray-600">{r.status || "-"}</td>
                                                <td className="py-2 px-2 text-xs text-gray-600">{r.start_date || "-"}</td>
                                                <td className="py-2 px-2 text-xs text-gray-600">{r.count_date || "-"}</td>
                                                <td className="py-2 px-2 text-xs font-bold text-emerald-600">{(Number(r.weekly_applications) || 0).toLocaleString()}</td>
                                                <td className="py-2 px-2 text-xs font-bold text-indigo-600">{(Number(r.weekly_pv) || 0).toLocaleString()}</td>
                                                <td className="py-2 px-2 text-xs font-bold text-amber-600">{(Number(r.weekly_saves) || 0).toLocaleString()}</td>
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
