"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { LayoutGrid, Calendar, TrendingUp, Target, X, Menu, BarChart3, Users, FileText, Send, Search, Copy, Link2 } from "lucide-react";

type Applicant = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  region?: string;
  status?: string;
  recruiting_channel?: string;
  interview_date?: string;
  assignee_email?: string;
  meet_url?: string;
  final_interview_date?: string;
  final_assignee_email?: string;
  final_meet_url?: string;
  first_no_show_request_sent_at?: string;
  final_no_show_request_sent_at?: string;
};

type RequestItem = {
  applicantId: string;
  name: string;
  channel: string;
  email: string;
  phone: string;
  interviewer: string;
  meetUrl: string;
  interviewType: "first" | "final";
  interviewLabel: string;
  dateIso: string;
  sentAt: string;
};

type RescheduleRow = {
  applicantId: string;
  name: string;
  channel: string;
  email: string;
  status: string;
  interviewType: "first" | "final";
  interviewLabel: string;
  dateIso: string;
};

const RESCHEDULE_STATUSES = new Set([
  "1次面接調整中",
  "1次面接待ち",
  "最終面接調整中",
  "最終面接待ち",
]);

const FINAL_INTERVIEWERS = [
  { label: "担当者A", email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_A ?? "" },
  { label: "担当者B", email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_B ?? "" },
  { label: "担当者C", email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_C ?? "" },
  { label: "担当者D", email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_D ?? "" },
  { label: "担当者E", email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_E ?? "" },
  { label: "担当者F", email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_F ?? "" },
].filter((item) => item.email);

function formatJstDateTime(value: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function jstDayKey(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function normalizeText(value: string) {
  return value.trim().toLowerCase();
}

function getBaseUrl() {
  if (typeof window !== "undefined" && window.location.origin) {
    return window.location.origin;
  }
  return "";
}

const EAST_PREFECTURES = ['北海道', '青森', '岩手', '宮城', '秋田', '山形', '福島', '茨城', '栃木', '群馬', '埼玉', '千葉', '東京', '神奈川'];

function isEastRegion(region: string) {
  if (!region) return false;
  return EAST_PREFECTURES.some(pref => region.includes(pref)) || ["東北", "関東"].some((area) => region.includes(area));
}

function buildFirstScheduleLink(applicant: Applicant) {
  const baseUrl = getBaseUrl();
  if (!baseUrl) return "";
  return `${baseUrl}/schedule?applicant_id=${encodeURIComponent(applicant.id || "")}&name=${encodeURIComponent(applicant.name || "")}&email=${encodeURIComponent(applicant.email || "")}`;
}

function buildFinalScheduleLink(applicant: Applicant) {
  const baseUrl = getBaseUrl();
  if (!baseUrl) return "";

  const eastRegion = isEastRegion(String(applicant.region || ""));
  let interviewers = FINAL_INTERVIEWERS.filter(({ label }) => {
    if (eastRegion) return label === "担当者A" || label === "担当者B";
    return label !== "担当者A" && label !== "担当者B";
  });
  if (interviewers.length === 0) {
    interviewers = FINAL_INTERVIEWERS;
  }
  if (interviewers.length === 0) return "";

  const interviewerEmails = interviewers.map(({ email }) => email).join(",");
  return `${baseUrl}/schedule/final?interviewer_emails=${encodeURIComponent(interviewerEmails)}&applicant_id=${encodeURIComponent(applicant.id || "")}&name=${encodeURIComponent(applicant.name || "")}&email=${encodeURIComponent(applicant.email || "")}`;
}

export default function RequestsPage() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [sendingKey, setSendingKey] = useState("");
  const [search, setSearch] = useState("");
  const [copyingKey, setCopyingKey] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  const fetchApplicants = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/gas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get_applicants" }),
      });
      const data = await res.json();
      if (data.error) throw new Error(String(data.error));
      const list = data.applicants || (Array.isArray(data) ? data : []);
      setApplicants(Array.isArray(list) ? list : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "依頼対象の取得に失敗しました");
      setApplicants([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApplicants();
  }, [fetchApplicants]);

  const todayItems = useMemo(() => {
    const todayKey = jstDayKey(new Date());
    const items: RequestItem[] = [];

    applicants.forEach((a) => {
      if (a.interview_date && jstDayKey(a.interview_date) === todayKey) {
        items.push({
          applicantId: a.id,
          name: a.name || "-",
          channel: a.recruiting_channel || "未設定",
          email: a.email || "未設定",
          phone: a.phone || "未設定",
          interviewer: a.assignee_email || "未設定",
          meetUrl: a.meet_url || "",
          interviewType: "first",
          interviewLabel: "1次面接",
          dateIso: a.interview_date,
          sentAt: String(a.first_no_show_request_sent_at || ""),
        });
      }
      if (a.final_interview_date && jstDayKey(a.final_interview_date) === todayKey) {
        items.push({
          applicantId: a.id,
          name: a.name || "-",
          channel: a.recruiting_channel || "未設定",
          email: a.email || "未設定",
          phone: a.phone || "未設定",
          interviewer: a.final_assignee_email || "未設定",
          meetUrl: a.final_meet_url || "",
          interviewType: "final",
          interviewLabel: "最終面接",
          dateIso: a.final_interview_date,
          sentAt: String(a.final_no_show_request_sent_at || ""),
        });
      }
    });

    return items.sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime());
  }, [applicants]);

  const rescheduleRows = useMemo(() => {
    const rows: RescheduleRow[] = [];

    applicants.forEach((a) => {
      const status = String(a.status || "").trim();
      if (!RESCHEDULE_STATUSES.has(status)) return;

      if (status === "1次面接調整中" || status === "1次面接待ち") {
        rows.push({
          applicantId: a.id,
          name: a.name || "-",
          channel: a.recruiting_channel || "未設定",
          email: a.email || "未設定",
          status,
          interviewType: "first",
          interviewLabel: "1次面接",
          dateIso: a.interview_date || "",
        });
      }

      if (status === "最終面接調整中" || status === "最終面接待ち") {
        rows.push({
          applicantId: a.id,
          name: a.name || "-",
          channel: a.recruiting_channel || "未設定",
          email: a.email || "未設定",
          status,
          interviewType: "final",
          interviewLabel: "最終面接",
          dateIso: a.final_interview_date || "",
        });
      }
    });

    return rows.sort((a, b) => {
      const aTime = a.dateIso ? new Date(a.dateIso).getTime() : Number.MAX_SAFE_INTEGER;
      const bTime = b.dateIso ? new Date(b.dateIso).getTime() : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });
  }, [applicants]);

  const trimmedSearch = search.trim();

  const filteredRescheduleRows = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return [];
    return rescheduleRows.filter((row) =>
      normalizeText(row.name).includes(q) ||
      normalizeText(row.channel).includes(q) ||
      normalizeText(row.email).includes(q)
    );
  }, [rescheduleRows, search]);

  const handleSend = useCallback(async (item: RequestItem) => {
    const key = `${item.applicantId}-${item.interviewType}`;
    setSendingKey(key);
    try {
      const res = await fetch("/api/gas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_no_show_check_request",
          applicant_id: item.applicantId,
          interview_type: item.interviewType,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(String(data.error));
      await fetchApplicants();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Slack依頼の送信に失敗しました");
    } finally {
      setSendingKey("");
    }
  }, [fetchApplicants]);

  const handleCopyRescheduleLink = useCallback(async (row: RescheduleRow) => {
    const key = `${row.applicantId}-${row.interviewType}`;
    setCopyingKey(key);
    setCopiedKey("");
    try {
      const applicant = applicants.find((item) => item.id === row.applicantId);
      if (!applicant) {
        throw new Error("応募者情報が見つかりませんでした");
      }

      const url = row.interviewType === "first"
        ? buildFirstScheduleLink(applicant)
        : buildFinalScheduleLink(applicant);

      if (!url) {
        throw new Error(row.interviewType === "first" ? "1次面接の再調整リンクを生成できませんでした" : "最終面接の再調整リンクを生成できませんでした");
      }

      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? "" : current));
      }, 2000);
    } catch (e) {
      alert(e instanceof Error ? e.message : "リンクのコピーに失敗しました");
    } finally {
      setCopyingKey("");
    }
  }, [applicants]);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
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

      <div className={`fixed inset-0 bg-black/50 z-40 transition-opacity lg:hidden ${isSidebarOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`} onClick={() => setIsSidebarOpen(false)} />
      <aside className={`fixed left-0 top-0 h-full w-60 bg-[#1A1C1E] flex flex-col px-5 py-8 z-50 transform transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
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
            { icon: <LayoutGrid className="w-4 h-4" />, label: "ダッシュボード", href: "/" },

            { icon: <TrendingUp className="w-4 h-4" />, label: "レポート", href: "/reports" },
            { icon: <Target className="w-4 h-4" />, label: "月間目標設定", href: "/kpi" },

            { icon: <BarChart3 className="w-4 h-4" />, label: "現状分析", href: "/attributes" },
            { icon: <Users className="w-4 h-4" />, label: "メンバー詳細", href: "/members" },
            { icon: <FileText className="w-4 h-4" />, label: "各種依頼", href: "/requests", active: true },
          ].map(({ icon, label, href, active }) => (
            <a key={label} href={href} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${active ? "bg-blue-500/20 text-white" : "text-gray-400 hover:text-gray-200 hover:bg-white/5"}`}>
              {icon}{label}
            </a>
          ))}
        </nav>
      </aside>

      <main className="lg:ml-60 p-4 sm:p-8 w-full max-w-6xl">
        <div className="flex justify-between items-start mb-6 sm:mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">各種依頼</h1>
            <p className="text-gray-400 text-xs sm:text-sm mt-1 uppercase font-bold tracking-widest">Interview Follow-up And Reschedule Links</p>
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 text-sm text-gray-500">読み込み中...</div>
        ) : error ? (
          <div className="bg-red-50 text-red-700 rounded-3xl border border-red-100 p-5 text-sm">{error}</div>
        ) : (
          <div className="space-y-6">
            <section className="bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-black text-gray-900">本日の面接一覧</p>
                  <p className="text-xs text-gray-500 mt-1">面接に来なかった応募者の確認依頼を Slack に送信します。</p>
                </div>
                <p className="text-xs font-bold text-gray-400">{todayItems.length} 件</p>
              </div>

              {todayItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-8 text-sm text-gray-500">本日の面接予定はありません。</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[880px]">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">種別</th>
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">時間</th>
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">応募者名</th>
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">媒体</th>
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">担当者</th>
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">Meet</th>
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">依頼状態</th>
                        <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {todayItems.map((item) => {
                        const key = `${item.applicantId}-${item.interviewType}`;
                        const sending = sendingKey === key;
                        return (
                          <tr key={key} className="border-t border-gray-100">
                            <td className="px-4 py-3 text-sm font-bold text-gray-900">{item.interviewLabel}</td>
                            <td className="px-4 py-3 text-sm text-gray-700">{formatJstDateTime(item.dateIso)}</td>
                            <td className="px-4 py-3 text-sm font-semibold text-gray-900">
                              <div>{item.name}</div>
                              <div className="text-xs text-gray-400">{item.email}</div>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-700">{item.channel}</td>
                            <td className="px-4 py-3 text-sm text-gray-700">{item.interviewer}</td>
                            <td className="px-4 py-3 text-sm text-gray-700">
                              {item.meetUrl ? <a href={item.meetUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:text-blue-800 underline">リンク</a> : "-"}
                            </td>
                            <td className="px-4 py-3 text-sm">
                              {item.sentAt ? (
                                <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 text-xs font-bold">
                                  送信済み {formatJstDateTime(item.sentAt)}
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-1 text-xs font-bold">
                                  未送信
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => handleSend(item)}
                                disabled={!!item.sentAt || sending}
                                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                              >
                                <Send className="w-4 h-4" />
                                {sending ? "送信中..." : "Slack依頼"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-gray-100">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between mb-5">
                <div>
                  <p className="text-sm font-black text-gray-900">日程再調整リンクコピー</p>
                  <p className="text-xs text-gray-500 mt-1">面接の調整中 / 待ち の応募者を検索して、再調整リンクをコピーできます。</p>
                </div>
                <div className="relative w-full sm:w-[360px]">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="氏名・媒体・メールで検索"
                    className="w-full rounded-2xl border border-gray-200 bg-gray-50 pl-10 pr-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-400 focus:bg-white"
                  />
                </div>
              </div>

              {!trimmedSearch ? (
                <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-8 text-sm text-gray-500">
                  氏名・媒体・メールを入力すると、該当する再調整リンク候補を表示します。
                </div>
              ) : filteredRescheduleRows.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-8 text-sm text-gray-500">
                  {rescheduleRows.length === 0 ? "再調整リンク対象の応募者はいません。" : "検索条件に一致する応募者がいません。"}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px]">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">種別</th>
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">現在日時</th>
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">応募者名</th>
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">媒体</th>
                        <th className="text-left text-xs font-bold text-gray-500 px-4 py-3">ステータス</th>
                        <th className="text-right text-xs font-bold text-gray-500 px-4 py-3">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRescheduleRows.map((row) => {
                        const key = `${row.applicantId}-${row.interviewType}`;
                        const copying = copyingKey === key;
                        const copied = copiedKey === key;
                        return (
                          <tr key={key} className="border-t border-gray-100">
                            <td className="px-4 py-3 text-sm font-bold text-gray-900">{row.interviewLabel}</td>
                            <td className="px-4 py-3 text-sm text-gray-700">{formatJstDateTime(row.dateIso)}</td>
                            <td className="px-4 py-3 text-sm font-semibold text-gray-900">
                              <div>{row.name}</div>
                              <div className="text-xs text-gray-400">{row.email}</div>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-700">{row.channel}</td>
                            <td className="px-4 py-3 text-sm">
                              <span className="inline-flex items-center rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 text-xs font-bold">
                                {row.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => handleCopyRescheduleLink(row)}
                                disabled={copying}
                                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:bg-gray-300 disabled:cursor-not-allowed"
                              >
                                {copied ? <Link2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                                {copying ? "生成中..." : copied ? "コピー済み" : `${row.interviewLabel}リンクをコピー`}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
