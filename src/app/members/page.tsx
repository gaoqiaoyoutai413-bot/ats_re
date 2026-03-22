"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { LayoutGrid, Calendar, TrendingUp, Target, X, Menu, BarChart3, Users, Search, RefreshCw } from "lucide-react";

type TeamInfo = {
  teamName: string;
  leader: string;
  subLeader: string;
  members: string[];
};

type ApplicantInfo = {
  id?: string;
  name?: string;
  status?: string;
  attributes?: string;
  assigned_team?: string;
  joined_at?: string;
  updated_at?: string;
  final_interview_date?: string;
  created_at?: string;
};

const HIRED_STATUSES = new Set(["社員情報登録中", "研修開始待ち", "研修中", "常駐前"]);
const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

function parseAttributes(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((v) => String(v || "").trim()).filter(Boolean);
  const text = String(raw || "").trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed.map((v) => String(v || "").trim()).filter(Boolean);
  } catch (_e) {
    // ignore
  }
  return text.split(/[,\n、]/).map((v) => v.trim()).filter(Boolean);
}

function pickHireDate(a: ApplicantInfo): Date | null {
  const candidates = [a.joined_at, a.updated_at, a.final_interview_date, a.created_at];
  for (let i = 0; i < candidates.length; i += 1) {
    const d = new Date(String(candidates[i] || ""));
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

function colorByAttr(attr: string): string {
  const palette = [
    "bg-rose-100 text-rose-700 border-rose-200",
    "bg-orange-100 text-orange-700 border-orange-200",
    "bg-amber-100 text-amber-700 border-amber-200",
    "bg-emerald-100 text-emerald-700 border-emerald-200",
    "bg-sky-100 text-sky-700 border-sky-200",
    "bg-indigo-100 text-indigo-700 border-indigo-200",
    "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200",
  ];
  let hash = 0;
  for (let i = 0; i < attr.length; i += 1) hash = (hash << 5) - hash + attr.charCodeAt(i);
  return palette[Math.abs(hash) % palette.length];
}

export default function MembersPage() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [teams, setTeams] = useState<TeamInfo[]>([]);
  const [applicants, setApplicants] = useState<ApplicantInfo[]>([]);
  const [teamQuery, setTeamQuery] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [membersRes, applicantsRes] = await Promise.all([
        fetch("/api/gas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "get_members" }),
        }),
        fetch("/api/gas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "get_applicants" }),
        }),
      ]);

      const membersData = await membersRes.json();
      const applicantsData = await applicantsRes.json();

      if (membersData.error) {
        setError(String(membersData.error));
        setTeams([]);
      } else {
        setTeams(Array.isArray(membersData.teams) ? membersData.teams : []);
      }

      if (applicantsData?.error) {
        setApplicants([]);
      } else {
        const list = applicantsData?.applicants || (Array.isArray(applicantsData) ? applicantsData : []);
        setApplicants(Array.isArray(list) ? list : []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "メンバー情報の取得に失敗しました");
      setTeams([]);
      setApplicants([]);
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

  const recentByTeam = useMemo(() => {
    const map = new Map<string, { total: number; attrs: Map<string, number>; hires: { name: string; attrs: string[] }[] }>();
    const now = Date.now();

    applicants.forEach((a) => {
      const status = String(a.status || "").trim();
      if (!HIRED_STATUSES.has(status)) return;

      const teamName = String(a.assigned_team || "").trim();
      if (!teamName) return;

      const hireDate = pickHireDate(a);
      if (!hireDate) return;
      if (now - hireDate.getTime() > ONE_MONTH_MS) return;

      if (!map.has(teamName)) {
        map.set(teamName, { total: 0, attrs: new Map<string, number>(), hires: [] });
      }
      const entry = map.get(teamName)!;
      entry.total += 1;

      const attrs = parseAttributes(a.attributes);
      const normalizedAttrs = attrs.length ? Array.from(new Set(attrs)) : ["未設定"];
      normalizedAttrs.forEach((attr) => {
        entry.attrs.set(attr, (entry.attrs.get(attr) || 0) + 1);
      });

      entry.hires.push({
        name: String(a.name || "名前未設定"),
        attrs: normalizedAttrs,
      });
    });

    return map;
  }, [applicants]);

  const totalRecentHired = useMemo(() => {
    let total = 0;
    recentByTeam.forEach((v) => {
      total += v.total;
    });
    return total;
  }, [recentByTeam]);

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

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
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
            <p className="text-xs text-gray-500">直近1ヶ月 入社者</p>
            <p className="text-2xl font-black text-gray-900 mt-1">{totalRecentHired}</p>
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
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">直近1ヶ月 入社属性</p>
                  {(() => {
                    const recent = recentByTeam.get(team.teamName);
                    if (!recent || recent.total === 0) {
                      return <p className="text-sm text-gray-400">該当者なし</p>;
                    }

                    const attrList = Array.from(recent.attrs.entries()).sort((a, b) => b[1] - a[1]);
                    return (
                      <div className="space-y-3">
                        <p className="text-sm font-bold text-gray-700">入社者 {recent.total}名</p>
                        <div className="flex flex-wrap gap-2">
                          {attrList.map(([attr, count]) => (
                            <span key={`${team.teamName}-${attr}`} className={`px-2.5 py-1 rounded-full text-xs font-bold border ${colorByAttr(attr)}`}>
                              {attr} ({count})
                            </span>
                          ))}
                        </div>
                        <div className="space-y-1.5">
                          {recent.hires.slice(0, 6).map((hire, idx) => (
                            <div key={`${team.teamName}-hire-${idx}`} className="text-xs text-gray-600 flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-gray-800">{hire.name}</span>
                              {hire.attrs.map((attr) => (
                                <span key={`${team.teamName}-hire-${idx}-${attr}`} className={`px-2 py-0.5 rounded-full border ${colorByAttr(attr)}`}>
                                  {attr}
                                </span>
                              ))}
                            </div>
                          ))}
                          {recent.hires.length > 6 ? <p className="text-[11px] text-gray-400">他 {recent.hires.length - 6}名</p> : null}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
