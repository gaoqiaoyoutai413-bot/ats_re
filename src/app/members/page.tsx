"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { LayoutGrid, Calendar, TrendingUp, Target, X, Menu, BarChart3, Users, Search, RefreshCw, FileText, Save } from "lucide-react";

type TeamInfo = {
  teamName: string;
  leader: string;
  subLeader: string;
  members: string[];
};

type ApplicantInfo = {
  [key: string]: unknown;
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  region?: string;
  recruiting_channel?: string;
  status?: string;
  attributes?: string;
  assigned_team?: string;
  assignee_email?: string;
  interview_date?: string;
  final_assignee_email?: string;
  joined_at?: string;
  updated_at?: string;
  final_interview_date?: string;
  motivation?: string | number;
  grit?: string | number;
  client_aptitude?: string | number;
  intelligence_ai?: string | number;
  vexum_fit?: string | number;
  graduate_year?: string | number;
  grade?: string | number;
  notes?: string;
  created_at?: string;
};

const HIRED_STATUSES = new Set(["社員情報登録中", "研修開始待ち", "研修中", "常駐前"]);
const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;
type PeriodKey = "30d" | "90d" | "this_month" | "last_month";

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

function normalizeFieldValue(value: unknown): string {
  if (value === null || value === undefined) return "-";
  if (typeof value === "string") return value.trim() || "-";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch (_e) {
    return String(value);
  }
}

function getAttrToneByRank(index: number): string {
  const tones = [
    "bg-emerald-100 text-emerald-700 border-emerald-200",
    "bg-sky-100 text-sky-700 border-sky-200",
    "bg-amber-100 text-amber-700 border-amber-200",
    "bg-violet-100 text-violet-700 border-violet-200",
  ];
  return tones[Math.min(index, tones.length - 1)];
}

function getStatusTone(status: string): string {
  const s = String(status || "").trim();
  if (s === "社員情報登録中" || s === "研修開始待ち") return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (s === "研修中" || s === "常駐前") return "bg-blue-100 text-blue-700 border-blue-200";
  if (s.includes("不合格")) return "bg-rose-100 text-rose-700 border-rose-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}

function endOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}

function isWithinPeriod(date: Date, period: PeriodKey, now: Date): boolean {
  if (period === "30d") return now.getTime() - date.getTime() <= ONE_MONTH_MS;
  if (period === "90d") return now.getTime() - date.getTime() <= 90 * 24 * 60 * 60 * 1000;
  if (period === "this_month") {
    const start = startOfMonth(now);
    const end = endOfMonth(now);
    return date >= start && date <= end;
  }
  const lastMonthRef = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const start = startOfMonth(lastMonthRef);
  const end = endOfMonth(lastMonthRef);
  return date >= start && date <= end;
}

function periodLabel(period: PeriodKey): string {
  if (period === "30d") return "直近30日";
  if (period === "90d") return "直近90日";
  if (period === "this_month") return "今月";
  return "先月";
}

const DETAIL_FIELDS: Array<{ key: string; label: string }> = [
  { key: "id", label: "応募者ID" },
  { key: "name", label: "氏名" },
  { key: "email", label: "メール" },
  { key: "phone", label: "電話番号" },
  { key: "region", label: "地域" },
  { key: "recruiting_channel", label: "採用媒体" },
  { key: "status", label: "ステータス" },
  { key: "assigned_team", label: "配属チーム" },
  { key: "assignee_email", label: "担当者(1次)" },
  { key: "final_assignee_email", label: "担当者(最終)" },
  { key: "interview_date", label: "1次面接日" },
  { key: "final_interview_date", label: "最終面接日" },
  { key: "created_at", label: "作成日" },
  { key: "updated_at", label: "更新日" },
  { key: "joined_at", label: "入社日" },
  { key: "motivation", label: "モチベーション" },
  { key: "grit", label: "やり抜く力" },
  { key: "client_aptitude", label: "クライアント適性" },
  { key: "intelligence_ai", label: "地頭とAI感度" },
  { key: "vexum_fit", label: "VEXUM適性" },
  { key: "graduate_year", label: "卒業年" },
  { key: "grade", label: "学年" },
  { key: "notes", label: "メモ" },
];

const DETAIL_FIELD_GROUPS: Array<{ title: string; keys: string[] }> = [
  { title: "基本情報", keys: ["id", "name", "email", "phone", "region", "recruiting_channel"] },
  { title: "選考情報", keys: ["status", "assigned_team", "assignee_email", "final_assignee_email", "interview_date", "final_interview_date"] },
  { title: "評価情報", keys: ["motivation", "grit", "client_aptitude", "intelligence_ai", "vexum_fit", "notes"] },
  { title: "付帯情報", keys: ["graduate_year", "grade", "created_at", "updated_at", "joined_at"] },
];

export default function MembersPage() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [teams, setTeams] = useState<TeamInfo[]>([]);
  const [applicants, setApplicants] = useState<ApplicantInfo[]>([]);
  const [teamQuery, setTeamQuery] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [selectedApplicant, setSelectedApplicant] = useState<ApplicantInfo | null>(null);
  const [editingAssignedTeam, setEditingAssignedTeam] = useState("");
  const [savingAssignedTeam, setSavingAssignedTeam] = useState(false);
  const [assignedTeamMessage, setAssignedTeamMessage] = useState("");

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

  useEffect(() => {
    setEditingAssignedTeam(String(selectedApplicant?.assigned_team || ""));
    setAssignedTeamMessage("");
  }, [selectedApplicant]);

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
    const map = new Map<string, { total: number; attrs: Map<string, number>; hires: { id: string; name: string; attrs: string[]; source: ApplicantInfo }[] }>();
    const now = new Date();

    applicants.forEach((a) => {
      const status = String(a.status || "").trim();
      if (!HIRED_STATUSES.has(status)) return;

      const teamName = String(a.assigned_team || "").trim();
      if (!teamName) return;

      const hireDate = pickHireDate(a);
      if (!hireDate) return;
      if (!isWithinPeriod(hireDate, period, now)) return;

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
        id: String(a.id || ""),
        name: String(a.name || "名前未設定"),
        attrs: normalizedAttrs,
        source: a,
      });
    });

    return map;
  }, [applicants, period]);

  const totalRecentHired = useMemo(() => {
    let total = 0;
    recentByTeam.forEach((v) => {
      total += v.total;
    });
    return total;
  }, [recentByTeam]);

  const teamComparisonRows = useMemo(() => {
    return teams.map((team) => {
      const recent = recentByTeam.get(team.teamName);
      const attrEntries = recent ? Array.from(recent.attrs.entries()).sort((a, b) => b[1] - a[1]) : [];
      const topAttrs = attrEntries.slice(0, 3);
      const dominantRatio = recent && recent.total > 0 && topAttrs[0] ? Math.round((topAttrs[0][1] / recent.total) * 100) : 0;
      return {
        teamName: team.teamName,
        hires: recent?.total || 0,
        topAttrs,
        dominantRatio,
      };
    }).sort((a, b) => b.hires - a.hires);
  }, [teams, recentByTeam]);

  const teamOptions = useMemo(
    () => teams.map((team) => team.teamName).filter(Boolean),
    [teams]
  );

  const handleAssignedTeamSave = useCallback(async () => {
    if (!selectedApplicant?.id) return;
    setSavingAssignedTeam(true);
    setAssignedTeamMessage("");
    try {
      const res = await fetch("/api/gas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_applicant",
          applicant_id: selectedApplicant.id,
          data: {
            assigned_team: editingAssignedTeam,
          },
        }),
      });
      const data = await res.json();
      if (data?.error) throw new Error(String(data.error));

      setApplicants((prev) =>
        prev.map((applicant) =>
          String(applicant.id || "") === String(selectedApplicant.id)
            ? { ...applicant, assigned_team: editingAssignedTeam }
            : applicant
        )
      );
      setSelectedApplicant((prev) => (prev ? { ...prev, assigned_team: editingAssignedTeam } : prev));
      setAssignedTeamMessage("保存しました");
    } catch (e) {
      setAssignedTeamMessage(e instanceof Error ? e.message : "配属チームの更新に失敗しました");
    } finally {
      setSavingAssignedTeam(false);
    }
  }, [editingAssignedTeam, selectedApplicant]);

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
            { icon: <FileText className="w-4 h-4" />, label: "各種依頼", href: "/requests" },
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

        <div className="bg-white rounded-2xl border border-gray-100 p-4 mb-4 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <p className="text-sm font-bold text-gray-700">集計期間</p>
            <div className="flex flex-wrap gap-2">
              {[
                { key: "30d", label: "直近30日" },
                { key: "90d", label: "直近90日" },
                { key: "this_month", label: "今月" },
                { key: "last_month", label: "先月" },
              ].map((item) => (
                <button
                  key={item.key}
                  onClick={() => setPeriod(item.key as PeriodKey)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-bold border transition ${period === item.key ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
          <div className="bg-gradient-to-br from-blue-50 to-blue-100/60 rounded-2xl border border-blue-100 p-4">
            <p className="text-xs text-blue-700/80">チーム数</p>
            <p className="text-2xl font-black text-gray-900 mt-1">{teams.length}</p>
          </div>
          <div className="bg-gradient-to-br from-indigo-50 to-indigo-100/60 rounded-2xl border border-indigo-100 p-4">
            <p className="text-xs text-indigo-700/80">総メンバー数</p>
            <p className="text-2xl font-black text-gray-900 mt-1">{totalMembers}</p>
          </div>
          <div className="bg-gradient-to-br from-emerald-50 to-emerald-100/60 rounded-2xl border border-emerald-100 p-4">
            <p className="text-xs text-emerald-700/80">表示チーム</p>
            <p className="text-2xl font-black text-gray-900 mt-1">{filteredTeams.length}</p>
          </div>
          <div className="bg-gradient-to-br from-amber-50 to-amber-100/60 rounded-2xl border border-amber-100 p-4">
            <p className="text-xs text-amber-700/80">{periodLabel(period)} 入社者</p>
            <p className="text-2xl font-black text-gray-900 mt-1">{totalRecentHired}</p>
          </div>
          <div className="bg-gradient-to-br from-slate-50 to-slate-100/60 rounded-2xl border border-slate-200 p-4">
            <p className="text-xs text-slate-600">最終更新</p>
            <p className="text-sm font-bold text-gray-900 mt-2">{lastUpdatedAt ? lastUpdatedAt.toLocaleString("ja-JP") : "-"}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 p-4 mb-4 grid grid-cols-1 lg:grid-cols-2 gap-3 shadow-sm">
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

        {!loading && !error && teams.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 p-4 mb-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-black text-gray-900">チーム比較ビュー（{periodLabel(period)}）</h3>
              <p className="text-xs text-gray-500">入社数・主要属性TOP3</p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
                    <th className="py-2 pr-3">チーム</th>
                    <th className="py-2 pr-3 text-right">入社数</th>
                    <th className="py-2 pr-3">主要属性TOP3</th>
                    <th className="py-2 pr-3 text-right">主要属性比率</th>
                  </tr>
                </thead>
                <tbody>
                  {teamComparisonRows.map((row) => (
                    <tr key={`cmp-${row.teamName}`} className="border-b border-gray-50">
                      <td className="py-2.5 pr-3 font-semibold text-gray-800">{row.teamName}</td>
                      <td className="py-2.5 pr-3 text-right font-black text-gray-900">{row.hires}</td>
                      <td className="py-2.5 pr-3">
                        {row.topAttrs.length === 0 ? (
                          <span className="text-gray-400">-</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {row.topAttrs.map(([attr, count], idx) => (
                              <span key={`cmp-${row.teamName}-${attr}`} className={`px-2 py-0.5 rounded-full border text-xs font-bold ${getAttrToneByRank(idx)}`}>
                                {attr} ({count})
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-bold text-gray-700">{row.hires === 0 ? "-" : `${row.dominantRatio}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-sm text-gray-500">読み込み中...</div>
        ) : error ? (
          <div className="bg-red-50 text-red-700 rounded-2xl border border-red-100 p-5 text-sm">{error}</div>
        ) : teams.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-sm text-gray-500">表示できるチームデータがありません。</div>
        ) : filteredTeams.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-sm text-gray-500">検索条件に一致するチームがありません。</div>
        ) : (
          <div className="space-y-4">
            {filteredTeams.map((team) => (
              <section key={team.teamName} className="rounded-2xl border border-gray-100 p-5 shadow-sm bg-white">
                <div className="h-1.5 bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500 rounded-full mb-4" />
                <div className="flex items-start justify-between gap-2 mb-4">
                  <h2 className="text-lg font-extrabold text-gray-900">{team.teamName}</h2>
                  <span className="text-xs font-bold px-2 py-1 rounded-lg border bg-indigo-50 text-indigo-700 border-indigo-200">
                    {team.members.length + (team.leader ? 1 : 0) + (team.subLeader ? 1 : 0)} 名
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm border-b border-gray-100 pb-3">
                  <div className="flex items-center gap-2 min-h-8 bg-blue-50 rounded-xl px-2.5 py-2 border border-blue-100">
                    <span className="px-2 py-1 rounded-lg bg-blue-100 text-blue-700 font-bold text-xs shrink-0">リーダー</span>
                    <span className="text-gray-800 break-all font-semibold">{team.leader || "-"}</span>
                  </div>
                  <div className="flex items-center gap-2 min-h-8 bg-indigo-50 rounded-xl px-2.5 py-2 border border-indigo-100">
                    <span className="px-2 py-1 rounded-lg bg-indigo-100 text-indigo-700 font-bold text-xs shrink-0">副リーダー</span>
                    <span className="text-gray-800 break-all font-semibold">{team.subLeader || "-"}</span>
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">メンバー ({team.members.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {team.members.length === 0 ? (
                      <span className="text-sm text-gray-400">-</span>
                    ) : team.members.map((name, idx) => (
                      <span key={`${team.teamName}-${name}-${idx}`} className="px-2.5 py-1.5 rounded-lg text-sm border bg-slate-100 text-slate-700 border-slate-200">
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-gray-100 rounded-xl p-3 bg-gradient-to-br from-slate-50 to-blue-50/50">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">{periodLabel(period)} 入社属性</p>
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
                          {attrList.map(([attr, count], idx) => (
                            <span key={`${team.teamName}-${attr}`} className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getAttrToneByRank(idx)}`}>
                              {attr} ({count})
                            </span>
                          ))}
                        </div>
                        <div className="space-y-1.5">
                          {recent.hires.slice(0, 6).map((hire, idx) => (
                            <div key={`${team.teamName}-hire-${idx}`} className="text-xs text-gray-700 flex flex-wrap items-center gap-1.5">
                              <button
                                onClick={() => setSelectedApplicant(hire.source)}
                                className="font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2"
                              >
                                {hire.name}
                              </button>
                              {hire.attrs.map((attr, attrIdx) => (
                                <span key={`${team.teamName}-hire-${idx}-${attr}`} className={`px-2 py-0.5 rounded-full border ${getAttrToneByRank(attrIdx)}`}>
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

        {selectedApplicant && (
          <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={() => setSelectedApplicant(null)}>
            <div className="w-full max-w-5xl bg-white rounded-3xl border border-gray-200 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <div className="px-6 py-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-blue-100">応募者詳細</p>
                    <h3 className="text-xl font-black">{selectedApplicant.name || "名前未設定"}</h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-white/20 border border-white/30">
                        ID: {selectedApplicant.id || "-"}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${getStatusTone(String(selectedApplicant.status || ""))}`}>
                        {selectedApplicant.status || "-"}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-white/20 border border-white/30">
                        {selectedApplicant.assigned_team || "配属未設定"}
                      </span>
                    </div>
                  </div>
                  <button onClick={() => setSelectedApplicant(null)} className="p-1 rounded-md text-white/90 hover:bg-white/10">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-6 max-h-[72vh] overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm mb-5">
                  <div className="rounded-xl border border-sky-100 bg-sky-50 p-3">
                    <p className="text-xs text-sky-700">メール</p>
                    <p className="font-semibold text-gray-800 break-all">{normalizeFieldValue(selectedApplicant.email)}</p>
                  </div>
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-3">
                    <p className="text-xs text-indigo-700">電話番号</p>
                    <p className="font-semibold text-gray-800 break-all">{normalizeFieldValue(selectedApplicant.phone)}</p>
                  </div>
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                    <p className="text-xs text-emerald-700">採用媒体</p>
                    <p className="font-semibold text-gray-800 break-all">{normalizeFieldValue(selectedApplicant.recruiting_channel)}</p>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                    <p className="text-xs text-amber-700">担当者(1次)</p>
                    <p className="font-semibold text-gray-800 break-all">{normalizeFieldValue(selectedApplicant.assignee_email)}</p>
                  </div>
                </div>

                <div className="mb-5 rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                    <div className="flex-1">
                      <p className="text-xs font-bold text-blue-700 mb-1">配属チーム変更</p>
                      <select
                        value={editingAssignedTeam}
                        onChange={(e) => setEditingAssignedTeam(e.target.value)}
                        className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2.5 text-sm font-semibold text-gray-800 outline-none focus:ring-2 focus:ring-blue-200"
                      >
                        <option value="">未設定</option>
                        {teamOptions.map((teamName) => (
                          <option key={`team-option-${teamName}`} value={teamName}>
                            {teamName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={handleAssignedTeamSave}
                      disabled={savingAssignedTeam || !selectedApplicant?.id}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
                    >
                      <Save className="w-4 h-4" />
                      {savingAssignedTeam ? "保存中..." : "配属チームを保存"}
                    </button>
                  </div>
                  {assignedTeamMessage ? (
                    <p className={`mt-2 text-xs font-semibold ${assignedTeamMessage === "保存しました" ? "text-emerald-700" : "text-rose-700"}`}>
                      {assignedTeamMessage}
                    </p>
                  ) : null}
                </div>

                <div className="mb-6">
                  <p className="text-xs text-gray-500 mb-2">属性タグ</p>
                  <div className="flex flex-wrap gap-2">
                    {(parseAttributes(selectedApplicant.attributes).length ? parseAttributes(selectedApplicant.attributes) : ["未設定"]).map((attr, idx) => (
                      <span key={`detail-attr-${attr}`} className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getAttrToneByRank(idx)}`}>
                        {attr}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  {DETAIL_FIELD_GROUPS.map((group) => (
                    <section key={`group-${group.title}`} className="rounded-2xl border border-gray-100 overflow-hidden">
                      <div className="px-4 py-2.5 bg-gradient-to-r from-gray-50 to-blue-50">
                        <p className="text-sm font-black text-gray-800">{group.title}</p>
                      </div>
                      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                        {group.keys.map((key) => {
                          const field = DETAIL_FIELDS.find((f) => f.key === key);
                          if (!field) return null;
                          return (
                            <div key={`field-${field.key}`} className="bg-gray-50 border border-gray-100 rounded-xl p-3">
                              <p className="text-xs text-gray-500">{field.label}</p>
                              <p className="font-semibold text-gray-800 break-all whitespace-pre-wrap">
                                {field.key === "attributes"
                                  ? parseAttributes(selectedApplicant.attributes).join(", ") || "未設定"
                                  : normalizeFieldValue(selectedApplicant[field.key])}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
