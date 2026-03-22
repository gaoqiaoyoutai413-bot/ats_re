"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { LayoutGrid, Calendar, TrendingUp, Target, X, Menu, BarChart3, Users, Search, RefreshCw } from "lucide-react";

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
  const [teamQuery, setTeamQuery] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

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
      setLastUpdatedAt(new Date());
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const normalizedTeamQuery = teamQuery.trim().toLowerCase();
  const normalizedMemberQuery = memberQuery.trim().toLowerCase();

  const filteredTeams = useMemo(() => {
    return teams.filter((team) => {
      const matchTeam = !normalizedTeamQuery || team.teamName.toLowerCase().includes(normalizedTeamQuery);
      if (!matchTeam) return false;

      if (!normalizedMemberQuery) return true;

      const allNames = [team.leader, team.subLeader, ...team.members].filter(Boolean);
      return allNames.some((name) => name.toLowerCase().includes(normalizedMemberQuery));
    });
  }, [teams, normalizedTeamQuery, normalizedMemberQuery]);

  const totalMembers = useMemo(
    () =>
      teams.reduce((acc, team) => {
        const uniqueNames = new Set([team.leader, team.subLeader, ...team.members].filter(Boolean));
        return acc + uniqueNames.size;
      }, 0),
    [teams]
  );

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
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">メンバー詳細</h1>
            <p className="text-gray-500 text-sm mt-1">Members シートの内容を表示しています</p>
          </div>
          <button
            onClick={fetchMembers}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            再読み込み
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-4">
            <p className="text-xs text-gray-500">チーム数</p>
            <p className="text-2xl font-black text-gray-900 mt-1">{teams.length}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-4">
            <p className="text-xs text-gray-500">総メンバー数</p>
            <p className="text-2xl font-black text-gray-900 mt-1">{totalMembers}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-4">
            <p className="text-xs text-gray-500">表示チーム</p>
            <p className="text-2xl font-black text-gray-900 mt-1">{filteredTeams.length}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-4">
            <p className="text-xs text-gray-500">最終更新</p>
            <p className="text-sm font-bold text-gray-900 mt-2">{lastUpdatedAt ? lastUpdatedAt.toLocaleString("ja-JP") : "-"}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-4 mb-4 grid grid-cols-1 lg:grid-cols-2 gap-3">
          <label className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={teamQuery}
              onChange={(e) => setTeamQuery(e.target.value)}
              type="text"
              placeholder="チーム名で検索"
              className="w-full rounded-xl border border-gray-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          </label>
          <label className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={memberQuery}
              onChange={(e) => setMemberQuery(e.target.value)}
              type="text"
              placeholder="メンバー名で検索"
              className="w-full rounded-xl border border-gray-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          </label>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-sm text-gray-500">読み込み中...</div>
        ) : error ? (
          <div className="bg-red-50 text-red-700 rounded-2xl border border-red-100 p-5 text-sm">{error}</div>
        ) : teams.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-sm text-gray-500">表示できるチームデータがありません。</div>
        ) : filteredTeams.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-sm text-gray-500">検索条件に一致するチームがありません。</div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {filteredTeams.map((team) => (
              <section key={team.teamName} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <h2 className="text-lg font-extrabold text-gray-900">{team.teamName}</h2>
                  <span className="text-xs font-bold text-gray-500 bg-gray-100 px-2 py-1 rounded-lg">{team.members.length + (team.leader ? 1 : 0) + (team.subLeader ? 1 : 0)} 名</span>
                </div>
                <div className="space-y-2 text-sm border-b border-gray-100 pb-3">
                  <div className="flex items-center gap-2 min-h-8">
                    <span className="px-2 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold text-xs shrink-0">リーダー</span>
                    <span className="text-gray-800 break-all">{team.leader || "-"}</span>
                  </div>
                  <div className="flex items-center gap-2 min-h-8">
                    <span className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-xs shrink-0">副リーダー</span>
                    <span className="text-gray-800 break-all">{team.subLeader || "-"}</span>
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
