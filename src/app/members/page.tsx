"use client";

import React, { useCallback, useEffect, useState } from "react";
import { LayoutGrid, Calendar, TrendingUp, Target, X, Menu, BarChart3, Users } from "lucide-react";

type TeamInfo = {
  teamName: string;
  leader: string;
  subLeader: string;
  members: string[];
};

export default function MembersPage() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [teams, setTeams] = useState<TeamInfo[]>([]);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/gas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get_members" }),
      });
      const data = await res.json();
      if (data.error) {
        setError(String(data.error));
        setTeams([]);
      } else {
        setTeams(Array.isArray(data.teams) ? data.teams : []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "メンバー情報の取得に失敗しました");
      setTeams([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50/30">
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
      <aside className={`fixed left-0 top-0 h-full w-64 bg-[#1A1C1E] flex flex-col px-5 py-8 z-50 transform transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between mb-10 px-2">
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
            { icon: <BarChart3 className="w-4 h-4" />, label: "現状分析", href: "/attributes" },
            { icon: <Users className="w-4 h-4" />, label: "メンバー詳細", href: "/members", active: true },
          ].map(({ icon, label, href, active }) => (
            <a key={label} href={href} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${active ? "bg-blue-500/20 text-white" : "text-gray-400 hover:text-gray-200 hover:bg-white/5"}`}>
              {icon}{label}
            </a>
          ))}
        </nav>
      </aside>

      <main className="lg:ml-64 p-4 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">メンバー詳細</h1>
          <p className="text-gray-500 text-sm mt-1">Members シートの内容を表示しています</p>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-sm text-gray-500">読み込み中...</div>
        ) : error ? (
          <div className="bg-red-50 text-red-700 rounded-2xl border border-red-100 p-5 text-sm">{error}</div>
        ) : teams.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-sm text-gray-500">表示できるチームデータがありません。</div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {teams.map((team) => (
              <section key={team.teamName} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                <h2 className="text-lg font-extrabold text-gray-900 mb-3">{team.teamName}</h2>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold text-xs">リーダー</span>
                    <span className="text-gray-800">{team.leader || "-"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-xs">副リーダー</span>
                    <span className="text-gray-800">{team.subLeader || "-"}</span>
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">メンバー ({team.members.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {team.members.length === 0 ? (
                      <span className="text-sm text-gray-400">-</span>
                    ) : team.members.map((name, idx) => (
                      <span key={`${team.teamName}-${name}-${idx}`} className="px-2.5 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-sm">
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

