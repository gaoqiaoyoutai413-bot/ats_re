"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    LayoutGrid, List, Plus, Search, Filter, X, Star, AlertCircle,
    Calendar, Mail, Video, ChevronRight, Clock, Save, MoreHorizontal,
    Users, CheckCircle, TrendingUp, Timer, User, ArrowRight, Target, Menu, Edit, Edit3, BarChart3,
    Sparkles, Upload, Loader, HelpCircle, FileText
} from 'lucide-react';
import DirectHireModal from '@/components/DirectHireModal';

// ─── 型定義 ───────────────────────────────────────────────
interface Applicant {
    id: string;
    name: string;
    email: string;
    phone: string;
    region: string;
    status: string;
    assignee_email: string;
    interview_date: string;
    meet_url: string;
    event_id: string;
    motivation: string;
    grit: string;
    client_aptitude: string;
    intelligence_ai: string;
    vexum_fit: string;
    motivation_score?: number;
    grit_score?: number;
    client_aptitude_score?: number;
    intelligence_ai_score?: number;
    vexum_fit_score?: number;
    attributes: string;
    notes: string;
    // 最終面接用
    final_assignee_email: string;
    final_interview_date: string;
    final_meet_url: string;
    final_event_id: string;
    recruiting_channel: string;
    university?: string;
    graduate_year?: string;
    grade?: string;
    created_at: string;
    assigned_team?: string;
}

const ATTRIBUTE_OPTIONS = [
    'コア層',
    '育成層',
    '即戦力層',
    'ライト層'
];

// ─── ステータス・フェーズ定義 ──────────────────────────────────
const PHASES = ['Phase A', 'Phase B', 'Phase C'] as const;
type PhaseType = (typeof PHASES)[number];

const PHASE_LABELS: Record<PhaseType, string> = {
    'Phase A': '選考中',
    'Phase B': '入社・研修中',
    'Phase C': 'クローズ'
};

const STATUS_CONFIG: Record<string, {
    phase: PhaseType;
    column?: string;
    sublabel?: string;
    color: string;
    icon: any;
}> = {
    '1次面接調整中': { phase: 'Phase A', column: '1次面接', sublabel: '調整中', color: 'bg-amber-50 text-amber-600 border-amber-100', icon: Clock },
    '1次面接待ち': { phase: 'Phase A', column: '1次面接', sublabel: '待ち', color: 'bg-blue-50 text-blue-600 border-blue-100', icon: Calendar },
    '最終面接調整中': { phase: 'Phase A', column: '最終面接', sublabel: '調整中', color: 'bg-orange-50 text-orange-600 border-orange-100', icon: Clock },
    '最終面接待ち': { phase: 'Phase A', column: '最終面接', sublabel: '待ち', color: 'bg-sky-50 text-sky-600 border-sky-100', icon: Calendar },
    '最終合格': { phase: 'Phase A', column: '最終面接', sublabel: '合格', color: 'bg-emerald-50 text-emerald-600 border-emerald-100', icon: CheckCircle },

    '社員情報登録中': { phase: 'Phase B', color: 'bg-gray-50 text-gray-600 border-gray-100', icon: User },
    '研修開始待ち': { phase: 'Phase B', color: 'bg-purple-50 text-purple-600 border-purple-100', icon: Timer },
    '研修中': { phase: 'Phase B', color: 'bg-emerald-50 text-emerald-600 border-emerald-100', icon: CheckCircle },
    '常駐前': { phase: 'Phase B', color: 'bg-indigo-50 text-indigo-600 border-indigo-100', icon: TrendingUp },

    '1次不合格': { phase: 'Phase C', color: 'bg-red-50 text-red-600 border-red-100', icon: X },
    '最終不合格': { phase: 'Phase C', color: 'bg-red-100 text-red-700 border-red-200', icon: X },
    '1次前連絡不能': { phase: 'Phase C', color: 'bg-slate-100 text-slate-500 border-slate-200', icon: AlertCircle },
    '最終前連絡不能': { phase: 'Phase C', color: 'bg-slate-200 text-slate-600 border-slate-300', icon: AlertCircle },
};

function getStatusStyle(status: string) {
    return STATUS_CONFIG[status]?.color ?? 'bg-gray-50 text-gray-600';
}

function getSelectableStatuses(currentStatus: string) {
    const allStatuses = Object.keys(STATUS_CONFIG);
    const idx = allStatuses.indexOf(currentStatus);

    if (idx === -1) return allStatuses;

    // 誤って前のステップに大きく戻らないように、前は1つまで、次は2つまでに制限
    const start = Math.max(0, idx - 1);
    const end = Math.min(allStatuses.length - 1, idx + 2);
    const options = allStatuses.slice(start, end + 1);

    // 現在のフェーズに応じて不合格・連絡不能を追加
    if (currentStatus.includes('1次')) {
        if (!options.includes('1次不合格')) options.push('1次不合格');
        if (!options.includes('1次前連絡不能')) options.push('1次前連絡不能');
    } else if (currentStatus.includes('最終')) {
        if (!options.includes('最終不合格')) options.push('最終不合格');
        if (!options.includes('最終前連絡不能')) options.push('最終前連絡不能');
    }

    // 元の順番通りにソートして返す
    return allStatuses.filter(s => options.includes(s));
}

function getAvatarStyle(name: string) {
    const colors = [
        'from-blue-500 to-cyan-400',
        'from-purple-500 to-pink-400',
        'from-emerald-500 to-teal-400',
        'from-amber-500 to-orange-400',
        'from-red-500 to-rose-400',
        'from-indigo-500 to-violet-400',
    ];
    const idx = name.charCodeAt(0) % colors.length;
    return `bg-gradient-to-br ${colors[idx]}`;
}

function formatDate(iso: string) {
    if (!iso) return null;
    const d = new Date(iso);
    return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatDateMMDD(iso: string | undefined) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '-';
    return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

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


const FINAL_INTERVIEWERS = [
    { label: '担当者A', email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_A ?? '' },
    { label: '担当者B', email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_B ?? '' },
    { label: '担当者C', email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_C ?? '' },
    { label: '担当者D', email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_D ?? '' },
    { label: '担当者E', email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_E ?? '' },
    { label: '担当者F', email: process.env.NEXT_PUBLIC_FINAL_INTERVIEWER_F ?? '' },
].filter(i => i.email);

const EAST_PREFECTURES = ['北海道', '青森', '岩手', '宮城', '秋田', '山形', '福島', '茨城', '栃木', '群馬', '埼玉', '千葉', '東京', '神奈川'];

function isEastRegion(region: string) {
    if (!region) return false;
    return EAST_PREFECTURES.some(pref => region.includes(pref)) || ['東北', '関東'].some(area => region.includes(area));
}

function getFinalInterviewersByRegion(region: string) {
    const eastRegion = isEastRegion(region || '');
    return FINAL_INTERVIEWERS.filter(({ label }) => {
        if (eastRegion) return label === '担当者A' || label === '担当者B';
        return label !== '担当者A' && label !== '担当者B';
    });
}

function buildFinalScheduleLink(baseUrl: string, applicant: Pick<Applicant, 'id' | 'name' | 'email'>, interviewers: { label: string; email: string }[], region: string) {
    if (!interviewers.length) return null;

    const areaLabel = isEastRegion(region || '') ? '北海道・東北・関東エリア' : 'その他エリア';
    const interviewerEmails = interviewers.map(({ email }) => email).join(',');
    const interviewerNames = interviewers.map(({ email }) => email.split('@')[0]).join(' / ');
    const url = `${baseUrl}/schedule/final?interviewer_emails=${encodeURIComponent(interviewerEmails)}&applicant_id=${encodeURIComponent(applicant.id)}&name=${encodeURIComponent(applicant.name)}&email=${encodeURIComponent(applicant.email)}`;

    return {
        label: `${areaLabel} (${interviewerNames})`,
        url,
        areaLabel,
    };
}

// 面接日時が過去なのにステータスが「待ち」のままか判定
function isInterviewOverdue(a: Applicant): boolean {
    const now = new Date();
    if (a.status === '1次面接待ち' && a.interview_date) {
        const d = new Date(a.interview_date);
        // 面接時間 + 1時間経過していたら「過ぎている」と判定
        return !isNaN(d.getTime()) && (now.getTime() - d.getTime()) > 60 * 60 * 1000;
    }
    if (a.status === '最終面接待ち' && a.final_interview_date) {
        const d = new Date(a.final_interview_date);
        return !isNaN(d.getTime()) && (now.getTime() - d.getTime()) > 60 * 60 * 1000;
    }
    return false;
}

// ─── KPI カード ───────────────────────────────────────────
function KpiCard({ icon, label, value, badge, color }: { icon: React.ReactNode; label: string; value: string | number; badge?: string; color: string }) {
    return (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex justify-between items-center mb-4">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}>{icon}</div>
                {badge && <span className={`text-xs font-bold px-2 py-1 rounded-full ${color}`}>{badge}</span>}
            </div>
            <div className="text-3xl font-extrabold text-gray-900">{value}</div>
            <div className="text-xs text-gray-400 mt-1 font-medium">{label}</div>
        </div>
    );
}

// ─── ヘルプポップアップ ───────────────────────────────────────
const HELP_CONTENT: Record<string, { title: string; steps: string[] }> = {
    profile: {
        title: '基本プロフィールの操作方法',
        steps: [
            '右上の✏️アイコンを押すと編集モードになります',
            '氏名・メール・電話・地域・採用媒体を直接入力できます',
            'ステータスはプルダウンから選択してください',
            '「社員情報登録中」に変更するとオンボーディングが自動開始されます',
            '「1次不合格」「最終不合格」に変更するとお見送りメールは翌日10:00(JST)送信予約されます',
            '変更後は必ず下の「保存」ボタンを押してください',
        ]
    },
    evaluation: {
        title: '1次面接評価の操作方法',
        steps: [
            '大学名・学年と卒業年はテキスト入力です',
            '各評価項目（原動力・グリット力等）は自由記述で入力してください',
            '「AI自動解析」ボタンを押すと、面接の文字起こしから自動で入力できます',
            'AI解析ではGoogleドキュメントURL、.txtファイル、直接貼付けの3つの入力方法が使えます',
            'AIが入力した内容は必ず確認・修正してから保存してください',
        ]
    },
    attributes: {
        title: '属性タグの操作方法',
        steps: [
            '候補者の特性に合うタグをクリックして選択してください',
            'もう一度クリックすると選択解除できます',
            '複数のタグを同時に選択可能です',
            'タグはダッシュボードのカードにも表示されます',
        ]
    },
    finalLink: {
        title: '最終面接リンクの操作方法',
        steps: [
            'ステータスが「最終面接調整中」の時に表示されます',
            '各担当者の「コピー」ボタンを押すと、その担当者専用の日程調整リンクがコピーされます',
            'コピーしたリンクを候補者に送信してください',
            '過去1ヶ月の面接回数も確認できます',
        ]
    },
    notes: {
        title: '全体メモの操作方法',
        steps: [
            '自由記述のメモ欄です',
            '面接の所感、特記事項などを自由に入力できます',
            '他の担当者への引き継ぎ情報としても活用できます',
        ]
    },
    save: {
        title: '保存ボタンの操作方法',
        steps: [
            'このボタンを押すと、上のすべての変更がスプレッドシートに保存されます',
            'ステータスを「社員情報登録中」に変更して保存すると、オンボーディングが自動実行されます',
            'ステータスを「1次不合格」「最終不合格」に変更すると、不合格メールは翌日10:00(JST)送信予約されます',
            'いずれも確認ダイアログが表示されるので、安心して操作できます',
        ]
    },
    dashboard: {
        title: 'ダッシュボードの使い方',
        steps: [
            '上のPhaseA/B/Cカードをクリックすると表示フェーズが切り替わります',
            'PhaseA=選考中、PhaseB=入社・研修中、PhaseC=クローズ（不合格等）',
            '検索ボックスで名前・メール・ステータス等で絞り込みできます',
            'リスト/カンバンの切り替えは右上のアイコンで切替え可能です',
            '応募者の行をクリックすると詳細ドロワーが開きます',
            'ステータスはリスト内のプルダウンから直接変更も可能です',
            '「新規応募者登録」ボタンで応募フォームを開きます',
        ]
    },
};

function HelpButton({ helpKey }: { helpKey: string }) {
    const [show, setShow] = useState(false);
    const content = HELP_CONTENT[helpKey];
    if (!content) return null;
    return (
        <>
            <button
                onClick={(e) => { e.stopPropagation(); setShow(true); }}
                className="w-4 h-4 rounded-full bg-gray-200 hover:bg-blue-100 text-gray-400 hover:text-blue-500 flex items-center justify-center transition-colors flex-shrink-0"
                title="操作マニュアル"
            >
                <HelpCircle className="w-3 h-3" />
            </button>
            {show && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center" onClick={() => setShow(false)}>
                    <div className="absolute inset-0 bg-black/30 backdrop-blur-[1px]" />
                    <div className="relative bg-white rounded-2xl shadow-2xl max-w-sm w-full mx-4 p-5 space-y-3 animate-[fadeInUp_0.2s_ease]" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-extrabold text-gray-800 flex items-center gap-2">
                                <HelpCircle className="w-4 h-4 text-blue-500" />
                                {content.title}
                            </h3>
                            <button onClick={() => setShow(false)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
                                <X className="w-4 h-4 text-gray-400" />
                            </button>
                        </div>
                        <ol className="space-y-2 pl-1">
                            {content.steps.map((step, i) => (
                                <li key={i} className="flex items-start gap-2 text-xs text-gray-600 leading-relaxed">
                                    <span className="w-5 h-5 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5">{i + 1}</span>
                                    {step}
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>
            )}
        </>
    );
}

// ─── 応募者ドロワー ───────────────────────────────────────
function ApplicantDrawer({ applicant, allApplicants, onClose, onUpdated }: { applicant: Applicant; allApplicants: Applicant[]; onClose: () => void; onUpdated: () => void }) {
    const [saving, setSaving] = useState(false);
    const [onboarding, setOnboarding] = useState(false);
    const [status, setStatus] = useState(applicant.status);
    const [motivation, setMotivation] = useState(applicant.motivation || '');
    const [grit, setGrit] = useState(applicant.grit || '');
    const [clientAptitude, setClientAptitude] = useState(applicant.client_aptitude || '');
    const [intelligenceAi, setIntelligenceAi] = useState(applicant.intelligence_ai || '');
    const [vexumFit, setVexumFit] = useState(applicant.vexum_fit || '');
    const [notes, setNotes] = useState(applicant.notes || '');
    const [grade, setGrade] = useState(applicant.grade || '');

    // チーム配属
    const [teamOptions, setTeamOptions] = useState<string[]>([]);
    const [selectedTeam, setSelectedTeam] = useState(applicant.assigned_team || '');

    useEffect(() => {
        (async () => {
            try {
                const res = await fetch('/api/gas', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'get_members' }),
                });
                const data = await res.json();
                const teams = Array.isArray(data) ? data : (data.teams || data.members || []);
                setTeamOptions(teams.map((t: any) => t.teamName).filter(Boolean));
            } catch (e) {
                console.error('チーム一覧取得失敗', e);
            }
        })();
    }, []);

    // スコア (5点満点)
    const [motivationScore, setMotivationScore] = useState(Number(applicant.motivation_score) || 0);
    const [gritScore, setGritScore] = useState(Number(applicant.grit_score) || 0);
    const [clientAptitudeScore, setClientAptitudeScore] = useState(Number(applicant.client_aptitude_score) || 0);
    const [intelligenceAiScore, setIntelligenceAiScore] = useState(Number(applicant.intelligence_ai_score) || 0);
    const [vexumFitScore, setVexumFitScore] = useState(Number(applicant.vexum_fit_score) || 0);

    // AI文字起こし解析
    const [aiTranscript, setAiTranscript] = useState('');
    const [aiGoogleDocsUrl, setAiGoogleDocsUrl] = useState('');
    const [aiAnalyzing, setAiAnalyzing] = useState(false);
    const [aiError, setAiError] = useState('');
    const [showAiPanel, setShowAiPanel] = useState(false);

    const handleAiAnalyze = async () => {
        if (!aiTranscript.trim() && !aiGoogleDocsUrl.trim()) return;
        setAiAnalyzing(true);
        setAiError('');
        try {
            const res = await fetch('/api/ai-analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    transcript: aiTranscript,
                    googleDocsUrl: aiGoogleDocsUrl,
                }),
            });
            const data = await res.json();
            if (data.error) { setAiError(data.error); return; }
            const r = data.result;
            if (r.grade) setGrade(r.grade);
            if (r.graduate_year) setEditGraduateYear(r.graduate_year);
            if (r.motivation) setMotivation(r.motivation);
            if (r.grit) setGrit(r.grit);
            if (r.client_aptitude) setClientAptitude(r.client_aptitude);
            if (r.intelligence_ai) setIntelligenceAi(r.intelligence_ai);
            if (r.vexum_fit) setVexumFit(r.vexum_fit);
            // スコア反映
            if (r.motivation_score) setMotivationScore(Number(r.motivation_score) || 0);
            if (r.grit_score) setGritScore(Number(r.grit_score) || 0);
            if (r.client_aptitude_score) setClientAptitudeScore(Number(r.client_aptitude_score) || 0);
            if (r.intelligence_ai_score) setIntelligenceAiScore(Number(r.intelligence_ai_score) || 0);
            if (r.vexum_fit_score) setVexumFitScore(Number(r.vexum_fit_score) || 0);
            setShowAiPanel(false);
        } catch (e: any) {
            setAiError(e.message);
        } finally {
            setAiAnalyzing(false);
        }
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            setAiTranscript(ev.target?.result as string || '');
        };
        reader.readAsText(file);
    };

    // 編集モード
    const [isEditMode, setIsEditMode] = useState(false);
    const [editName, setEditName] = useState(applicant.name || '');
    const [editEmail, setEditEmail] = useState(applicant.email || '');
    const [editPhone, setEditPhone] = useState(applicant.phone || '');
    const [editRegion, setEditRegion] = useState(applicant.region || '');
    const [editChannel, setEditChannel] = useState(applicant.recruiting_channel || '');
    const [editUniversity, setEditUniversity] = useState(applicant.university || '');
    const [editGraduateYear, setEditGraduateYear] = useState(applicant.graduate_year || '');

    // 属性のパース
    const initialAttributes = useMemo(() => {
        try {
            return applicant.attributes ? JSON.parse(applicant.attributes) : [];
        } catch (e) {
            return [];
        }
    }, [applicant.attributes]);
    const [selectedAttributes, setSelectedAttributes] = useState<string[]>(initialAttributes);

    const toggleAttribute = (attr: string) => {
        setSelectedAttributes(prev =>
            prev.includes(attr) ? prev.filter(a => a !== attr) : [...prev, attr]
        );
    };

    const finalInterviewerStats = useMemo(() => {
        const counts: Record<string, number> = {};
        const now = new Date();
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(now.getMonth() - 1);
        allApplicants.forEach(a => {
            if (a.final_assignee_email && a.final_interview_date) {
                const date = new Date(a.final_interview_date);
                if (!isNaN(date.getTime()) && date >= oneMonthAgo && date <= now) {
                    const email = a.final_assignee_email;
                    counts[email] = (counts[email] || 0) + 1;
                }
            }
        });
        return counts;
    }, [allApplicants]);

    return (
        <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
            <div
                className="w-full md:w-[520px] bg-white h-full shadow-2xl flex flex-col relative z-10 max-w-full"
                onClick={(e) => e.stopPropagation()}
            >
                {/* ヘッダー */}
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <div>
                        <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
                            <span className="w-1.5 h-6 bg-blue-600 rounded-full inline-block"></span>
                            応募者詳細
                        </h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={() => setIsEditMode(!isEditMode)} className={`p-2 rounded-xl transition-colors ${isEditMode ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-200 text-gray-500'}`}>
                            <Edit3 className="w-4 h-4" />
                        </button>
                        <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-xl transition-colors">
                            <X className="w-5 h-5 text-gray-400" />
                        </button>
                    </div>
                </div>

                {/* ボディ */}
                <div className="flex-1 overflow-y-auto p-6 space-y-8">
                    {/* プロフィール */}
                    <section>
                        <div className="flex items-center gap-1.5 mb-4">
                            <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">基本プロフィール</p>
                            <HelpButton helpKey="profile" />
                        </div>
                        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-4">
                            <div className="flex gap-4 items-center">
                                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-extrabold text-white shadow-inner ${getAvatarStyle(applicant.name)}`}>
                                    {applicant.name.charAt(0)}
                                </div>
                                <div className="flex-1 min-w-0">
                                    {isEditMode ? (
                                        <div className="space-y-2">
                                            <input type="text" value={editName} onChange={e => setEditName(e.target.value)} className="w-full p-1.5 text-sm font-bold border rounded bg-gray-50" placeholder="氏名" />
                                            <input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)} className="w-full p-1.5 text-xs border rounded bg-gray-50" placeholder="メール" />
                                            <input type="tel" value={editPhone} onChange={e => setEditPhone(e.target.value)} className="w-full p-1.5 text-xs border rounded bg-gray-50" placeholder="電話" />
                                        </div>
                                    ) : (
                                        <>
                                            <p className="text-lg font-bold text-gray-900 truncate">{applicant.name}</p>
                                            <p className="text-xs text-gray-400 flex items-center gap-1.5 mt-0.5 font-medium"><Mail className="w-3.5 h-3.5" />{applicant.email}</p>
                                            {applicant.phone && <p className="text-[10px] text-gray-400 mt-1">📞 {applicant.phone}</p>}
                                        </>
                                    )}
                                </div>
                            </div>

                            {isEditMode && (
                                <div className="grid grid-cols-2 gap-3 pb-2">
                                    <div className="space-y-1">
                                        <p className="text-[9px] font-bold text-gray-400">大学</p>
                                        <input type="text" value={editUniversity} onChange={e => setEditUniversity(e.target.value)} className="w-full p-1.5 text-xs border rounded bg-gray-50" />
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[9px] font-bold text-gray-400">卒業年度</p>
                                        <input type="text" value={editGraduateYear} onChange={e => setEditGraduateYear(e.target.value)} className="w-full p-1.5 text-xs border rounded bg-gray-50" />
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-3 gap-3">
                                <div className="bg-gray-50/80 p-3 rounded-xl text-center">
                                    <p className="text-[9px] font-bold text-gray-400 mb-1">応募日</p>
                                    <p className="text-xs font-bold text-gray-700">{formatDateMMDD(applicant.created_at)}</p>
                                </div>
                                <div className="bg-gray-50/80 p-3 rounded-xl text-center">
                                    <p className="text-[9px] font-bold text-gray-400 mb-1">地域</p>
                                    {isEditMode ? (
                                        <input type="text" value={editRegion} onChange={e => setEditRegion(e.target.value)} className="w-full p-1 text-[10px] border rounded bg-white text-center" />
                                    ) : (
                                        <p className="text-xs font-bold text-gray-700">{shortRegion(applicant.region) || '未設定'}</p>
                                    )}
                                </div>
                                <div className="bg-gray-50/80 p-3 rounded-xl text-center">
                                    <p className="text-[9px] font-bold text-gray-400 mb-1">採用媒体</p>
                                    {isEditMode ? (
                                        <input type="text" value={editChannel} onChange={e => setEditChannel(e.target.value)} className="w-full p-1 text-[10px] border rounded bg-white text-center" />
                                    ) : (
                                        <p className="text-xs font-bold text-gray-700">{applicant.recruiting_channel || '未設定'}</p>
                                    )}
                                </div>
                            </div>
                            <div className="bg-gray-50/80 p-3 rounded-xl col-span-2">
                                <p className="text-[9px] font-bold text-gray-400 mb-1">ステータス</p>
                                <select
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value)}
                                    className={`w-full text-sm font-bold p-2.5 mt-1 rounded-lg border border-gray-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${getStatusStyle(status)}`}
                                >
                                    {getSelectableStatuses(applicant.status).map(s => (
                                        <option key={s} value={s}>{s}</option>
                                    ))}
                                </select>
                            </div>
                            {status === '最終合格' && (
                                <div className="bg-emerald-50/80 p-3 rounded-xl col-span-2 border border-emerald-100">
                                    <p className="text-[9px] font-bold text-emerald-600 mb-1">配属候補チーム</p>
                                    <select
                                        value={selectedTeam}
                                        onChange={(e) => setSelectedTeam(e.target.value)}
                                        className="w-full text-sm font-bold p-2.5 mt-1 rounded-lg border border-emerald-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/50 bg-white text-gray-700"
                                    >
                                        <option value="">未定</option>
                                        {teamOptions.map(t => (
                                            <option key={t} value={t}>{t}</option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* 面接評価フォーム */}
                    <section className="space-y-5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                                <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">1次面接・評価入力</p>
                                <HelpButton helpKey="evaluation" />
                            </div>
                            <button
                                onClick={() => setShowAiPanel(!showAiPanel)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${showAiPanel
                                    ? 'bg-violet-100 text-violet-700 border border-violet-200'
                                    : 'bg-gray-100 hover:bg-violet-50 text-gray-500 hover:text-violet-600 border border-gray-200'
                                    }`}
                            >
                                <Sparkles className="w-3 h-3" />
                                AI自動解析
                            </button>
                        </div>

                        {/* AI解析パネル */}
                        {showAiPanel && (
                            <div className="bg-violet-50 border border-violet-200 rounded-2xl p-4 space-y-3 animate-[fadeInUp_0.3s_ease]">
                                <p className="text-[11px] font-bold text-violet-700 flex items-center gap-1.5">
                                    <Sparkles className="w-3.5 h-3.5" />
                                    入力方法を選んでください (下のどれか1つでOK)
                                </p>

                                {/* Google Docs URL */}
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-violet-600 uppercase tracking-wide flex items-center gap-1">
                                        📄 Google ドキュメント URL
                                    </label>
                                    <input
                                        type="url"
                                        value={aiGoogleDocsUrl}
                                        onChange={(e) => setAiGoogleDocsUrl(e.target.value)}
                                        placeholder="https://docs.google.com/document/d/..."
                                        className="w-full px-3 py-2 bg-white border border-violet-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-violet-300/50 placeholder-violet-300"
                                    />
                                    <p className="text-[10px] text-violet-400">※共有設定が「リンクを知っている人全員が閲覧可能」のドキュメントのみ対応</p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <div className="flex-1 h-px bg-violet-200" />
                                    <span className="text-[10px] text-violet-400 font-bold">または</span>
                                    <div className="flex-1 h-px bg-violet-200" />
                                </div>

                                {/* .txt upload / paste */}
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-violet-600 uppercase tracking-wide">
                                        📝 テキストを直接貼り付け / .txtアップロード
                                    </label>
                                    <label className="flex items-center gap-2 px-3 py-2 bg-white border border-violet-200 rounded-xl text-[11px] font-bold text-violet-600 cursor-pointer hover:bg-violet-50 transition-colors w-fit">
                                        <Upload className="w-3.5 h-3.5" />
                                        .txt ファイルを選択
                                        <input type="file" accept=".txt,.md" className="hidden" onChange={handleFileUpload} />
                                    </label>
                                    <textarea
                                        value={aiTranscript}
                                        onChange={(e) => setAiTranscript(e.target.value)}
                                        placeholder="ここに面接の文字起こしを貼り付けてください..."
                                        className="w-full p-3 bg-white border border-violet-200 rounded-xl text-xs text-gray-700 min-h-[100px] focus:outline-none focus:ring-2 focus:ring-violet-300/50 placeholder-violet-300 resize-none"
                                    />
                                </div>

                                {aiError && (
                                    <p className="text-[11px] text-red-500 font-medium bg-red-50 border border-red-100 rounded-lg px-3 py-2">{aiError}</p>
                                )}
                                <button
                                    onClick={handleAiAnalyze}
                                    disabled={aiAnalyzing || (!aiTranscript.trim() && !aiGoogleDocsUrl.trim())}
                                    className="w-full flex items-center justify-center gap-2 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl transition-colors"
                                >
                                    {aiAnalyzing ? (
                                        <><Loader className="w-4 h-4 animate-spin" />解析中...すこし待ってください</>
                                    ) : (
                                        <><Sparkles className="w-4 h-4" />AIで自動入力する</>
                                    )}
                                </button>
                                <p className="text-[10px] text-violet-400">※判断できない項目は空白のままになります</p>
                            </div>
                        )}

                        <div className="space-y-4">
                            {[
                                { id: 'grade', label: '大学名・学年', value: grade, setter: setGrade, isInput: true, placeholder: "例: 東京大学 3年" },
                                { id: 'graduate_year', label: '卒業年', value: editGraduateYear, setter: setEditGraduateYear, isInput: true, placeholder: "例: 2026年" },
                                { id: 'motivation', label: '原動力の強さと方向性（軸・主体性）', value: motivation, setter: setMotivation, score: motivationScore, scoreSetter: setMotivationScore },
                                { id: 'grit', label: 'グリット力', value: grit, setter: setGrit, score: gritScore, scoreSetter: setGritScore },
                                { id: 'client', label: 'クライアントワーク適性', value: clientAptitude, setter: setClientAptitude, score: clientAptitudeScore, scoreSetter: setClientAptitudeScore },
                                { id: 'intelligence', label: '地頭とAIへの感度', value: intelligenceAi, setter: setIntelligenceAi, score: intelligenceAiScore, scoreSetter: setIntelligenceAiScore },
                                { id: 'vexum', label: 'カルチャーフィット', value: vexumFit, setter: setVexumFit, score: vexumFitScore, scoreSetter: setVexumFitScore },
                            ].map((item) => (
                                <div key={item.id} className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-extrabold text-gray-600 flex items-center gap-2">
                                            <div className="w-1 h-1 bg-blue-400 rounded-full"></div>
                                            {item.label}
                                        </label>
                                        {item.scoreSetter && (
                                            <div className="flex items-center gap-0.5">
                                                {[1, 2, 3, 4, 5].map(n => (
                                                    <button
                                                        key={n}
                                                        type="button"
                                                        onClick={() => item.scoreSetter!(item.score === n ? 0 : n)}
                                                        className="transition-all hover:scale-110"
                                                        title={`${n}点`}
                                                    >
                                                        <Star className={`w-4 h-4 ${n <= (item.score || 0) ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
                                                    </button>
                                                ))}
                                                <span className="text-[10px] font-bold text-gray-400 ml-1 w-6 text-right">{item.score || '-'}/5</span>
                                            </div>
                                        )}
                                    </div>
                                    {item.isInput ? (
                                        <input
                                            type="text"
                                            value={item.value}
                                            onChange={(e) => item.setter(e.target.value)}
                                            placeholder={item.placeholder || "入力..."}
                                            className="w-full p-3 bg-gray-50 border border-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:bg-white transition-all text-gray-700 placeholder-gray-300"
                                        />
                                    ) : (
                                        <textarea
                                            value={item.value}
                                            onChange={(e) => item.setter(e.target.value)}
                                            placeholder="詳細を入力..."
                                            className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm min-h-[140px] focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:bg-white transition-all text-gray-700 placeholder-gray-300"
                                        />
                                    )}
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* 属性選択 */}
                    <section>
                        <div className="flex items-center gap-1.5 mb-4">
                            <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">属性（タグ）</p>
                            <HelpButton helpKey="attributes" />
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {ATTRIBUTE_OPTIONS.map((attr) => (
                                <button
                                    key={attr}
                                    onClick={() => toggleAttribute(attr)}
                                    className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${selectedAttributes.includes(attr)
                                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                        : 'bg-white text-gray-500 border-gray-200 hover:border-blue-300'}`}
                                >
                                    {attr}
                                </button>
                            ))}
                        </div>
                    </section>

                    {/* 最終面接調整中: リンクコピー */}
                    {status === '最終面接調整中' && (
                        <section>
                            <div className="flex items-center gap-1.5 mb-3">
                                <p className="text-[10px] font-extrabold text-rose-400 uppercase tracking-widest">最終面接 調整リンク</p>
                                <HelpButton helpKey="finalLink" />
                            </div>
                            <div className="space-y-2">
                                {(() => {
                                    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
                                    const interviewers = getFinalInterviewersByRegion(applicant.region || '');
                                    const finalLink = buildFinalScheduleLink(baseUrl, applicant, interviewers, applicant.region || '');
                                    const monthlyTotal = interviewers.reduce((sum, { email }) => sum + (finalInterviewerStats[email] || 0), 0);

                                    if (!finalLink) return null;

                                    return (
                                        <div className="bg-rose-50 border border-rose-100 rounded-xl p-3">
                                            <div className="flex items-center justify-between gap-3">
                                                <div className="flex flex-col min-w-0">
                                                    <p className="text-[10px] font-bold text-rose-600">{finalLink.areaLabel}</p>
                                                    <p className="text-[10px] text-rose-500 font-medium truncate">
                                                        {interviewers.map(({ email }) => email.split('@')[0]).join(' / ')}
                                                    </p>
                                                    <p className="text-[8px] text-rose-400 font-bold tracking-wide mt-0.5 opacity-80">
                                                        過去1ヶ月の面接回数合計: {monthlyTotal}回
                                                    </p>
                                                </div>
                                                <button
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(finalLink.url);
                                                        alert(`${finalLink.areaLabel}のリンクをコピーしました！`);
                                                    }}
                                                    className="text-[10px] font-bold bg-rose-600 text-white px-2.5 py-1 rounded-lg hover:bg-rose-700 transition-colors"
                                                >
                                                    コピー
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>
                        </section>
                    )}

                    {/* その他備考 */}
                    <section>
                        <div className="flex items-center gap-1.5 mb-4">
                            <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">全体メモ / 備考</p>
                            <HelpButton helpKey="notes" />
                        </div>
                        <textarea
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm min-h-[120px] focus:outline-none focus:bg-white transition-all"
                            placeholder="自由記述のメモ..."
                        />
                    </section>
                </div>

                {/* フッター */}
                <div className="p-6 border-t border-gray-100 bg-gray-50/50">
                    <div className="flex items-center gap-1.5 mb-3">
                        <HelpButton helpKey="save" />
                        <span className="text-[10px] text-gray-400 font-bold">保存の前に確認</span>
                    </div>
                    <button
                        disabled={saving}
                        onClick={async () => {
                            let shouldOnboard = false;
                            let shouldNotifyFinal = false;

                            if (status === '最終面接調整中' && applicant.status !== '最終面接調整中') {
                                shouldNotifyFinal = true;
                            }

                            if (status === '社員情報登録中' && applicant.status !== '社員情報登録中') {
                                if (!confirm(`${applicant.name} さんのステータスを「社員情報登録中」に変更します。\nオンボーディング処理（Workspace作成・Slack招待・案内メール送信）が自動実行されますが、よろしいですか？`)) {
                                    return;
                                }
                                shouldOnboard = true;
                            } else if ((status === '1次不合格' || status === '最終不合格') && applicant.status !== status) {
                                if (!confirm(`${applicant.name} さんのステータスを「${status}」に変更します。\n候補者への不合格お見送りメールは翌日10:00(JST)に自動送信されます。よろしいですか？`)) {
                                    return;
                                }
                            }

                            setSaving(true);
                            try {
                                const res = await fetch('/api/gas', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                        action: 'update_applicant',
                                        applicant_id: applicant.id,
                                        data: {
                                            status,
                                            motivation,
                                            grit,
                                            client_aptitude: clientAptitude,
                                            intelligence_ai: intelligenceAi,
                                            vexum_fit: vexumFit,
                                            attributes: selectedAttributes,
                                            notes,
                                            name: editName,
                                            email: editEmail,
                                            phone: editPhone,
                                            region: editRegion,
                                            recruiting_channel: editChannel,
                                            university: editUniversity,
                                            graduate_year: editGraduateYear,
                                            grade: grade,
                                            motivation_score: motivationScore,
                                            grit_score: gritScore,
                                            client_aptitude_score: clientAptitudeScore,
                                            intelligence_ai_score: intelligenceAiScore,
                                            vexum_fit_score: vexumFitScore,
                                            assigned_team: status === '最終合格' ? selectedTeam : undefined
                                        }
                                    }),
                                });
                                const result = await res.json();
                                if (result.error) {
                                    alert('保存に失敗しました: ' + result.error);
                                    return;
                                }

                                if (shouldNotifyFinal) {
                                    // 最終面接リンクを生成してSlack通知
                                    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
                                    const regionStr = editRegion || applicant.region || '';
                                    const finalInterviewers = getFinalInterviewersByRegion(regionStr);
                                    const finalLink = buildFinalScheduleLink(baseUrl, {
                                        id: applicant.id,
                                        name: editName || applicant.name,
                                        email: editEmail || applicant.email,
                                    }, finalInterviewers, regionStr);
                                    const finalLinks = finalLink ? [finalLink] : [];

                                    const notifyRes = await fetch('/api/gas', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({
                                            action: 'notify_final_interview',
                                            applicant_id: applicant.id,
                                            final_links: finalLinks
                                        }),
                                    });
                                    const notifyResult = await notifyRes.json();
                                    console.log('[notifyFinal] result:', notifyResult);
                                    if (notifyResult.success) {
                                        alert('保存完了！Slackに最終面接調整の通知を送信しました。');
                                    } else {
                                        alert('保存は完了しましたが、Slack通知に失敗しました:\n' + JSON.stringify(notifyResult, null, 2));
                                    }
                                } else if (shouldOnboard) {
                                    // 保存成功後、オンボーディングを実行
                                    alert('続けてオンボーディング処理を開始します...');
                                    const obs = await fetch('/api/gas', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({
                                            action: 'start_onboarding',
                                            applicant_id: applicant.id,
                                            admin_email: process.env.NEXT_PUBLIC_ADMIN_EMAIL,
                                            admin_slack_id: process.env.NEXT_PUBLIC_ADMIN_SLACK_ID
                                        }),
                                    });
                                    const obResult = await obs.json();
                                    if (obResult.error) {
                                        alert('オンボーディング処理に失敗しました: \n' + obResult.error);
                                    } else {
                                        alert('オンボーディングが完了し、招待メールが送信されました！');
                                    }
                                }
                                onUpdated();

                            } catch (e) {
                                console.error('保存失敗', e);
                                alert('処理中にエラーが発生しました');
                            } finally {
                                setSaving(false);
                            }
                        }}
                        className={`w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg active:scale-[0.98] ${saving ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200'}`}
                    >
                        {saving ? (
                            <>
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                                処理中...
                            </>
                        ) : (
                            <>
                                <Save className="w-5 h-5" /> 評価を保存して更新する
                            </>
                        )}
                    </button>
                </div>
            </div >
        </div >
    );
}

// ─── カンバンボード ───────────────────────────────────────
function KanbanBoard({ applicants, onSelect, phase }: { applicants: Applicant[]; onSelect: (a: Applicant) => void; phase: PhaseType }) {
    // 該当フェーズのステータス定義を取得
    const phaseStatuses = Object.keys(STATUS_CONFIG).filter(s => STATUS_CONFIG[s].phase === phase);

    // カラムの決定
    let columns: string[] = [];
    if (phase === 'Phase A') {
        columns = ['1次面接', '最終面接'];
    } else {
        columns = phaseStatuses;
    }

    return (
        <div className="flex gap-5 overflow-x-auto pb-4 min-h-[500px] items-start">
            {columns.map((col) => {
                const items = applicants.filter((a) => {
                    const cfg = STATUS_CONFIG[a.status];
                    if (!cfg) return false;
                    if (phase === 'Phase A') return cfg.column === col;
                    return a.status === col;
                });

                return (
                    <div key={col} className="flex-shrink-0 w-[300px] bg-gray-50/50 rounded-2xl p-3 border border-gray-100/50">
                        <div className="flex items-center justify-between mb-4 px-1">
                            <div className="flex items-center gap-2">
                                <span className="text-[13px] font-extrabold text-gray-800 uppercase tracking-tight">{col}</span>
                                <span className="bg-white text-gray-500 text-[10px] px-2 py-0.5 rounded-full font-bold border border-gray-100 shadow-sm">{items.length}</span>
                            </div>
                            <Plus className="w-4 h-4 text-gray-300 cursor-pointer hover:text-gray-500" />
                        </div>

                        <div className="space-y-3">
                            {items.map((a) => {
                                const cfg = STATUS_CONFIG[a.status];
                                const isClosed = cfg?.phase === 'Phase C';
                                const Icon = cfg?.icon || User;

                                // 日程情報 (Phase A 用)
                                const isFinal = a.status.includes('最終');
                                const date = isFinal ? a.final_interview_date : a.interview_date;
                                const meet = isFinal ? a.final_meet_url : a.meet_url;

                                return (
                                    <div
                                        key={a.id}
                                        onClick={() => onSelect(a)}
                                        className={`bg-white border p-4 rounded-2xl shadow-sm hover:shadow-md transition-all cursor-pointer group hover:-translate-y-1 relative overflow-hidden ${isClosed ? 'opacity-60 -[0.3]' : ''} ${isInterviewOverdue(a) ? 'border-red-400 ring-2 ring-red-200' : 'border-gray-100'}`}
                                    >
                                        {/* ステータスバー */}
                                        <div className={`absolute top-0 left-0 w-1 h-full ${cfg?.color.split(' ')[0]}`} />

                                        <div className="flex justify-between items-start mb-3">
                                            <div className="flex items-center gap-2.5">
                                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-[11px] font-bold text-white flex-shrink-0 ${getAvatarStyle(a.name)}`}>
                                                    {a.name.charAt(0)}
                                                </div>
                                                <div>
                                                    <p className="text-[13px] font-bold text-gray-900 group-hover:text-blue-600 transition-colors leading-tight">{a.name}</p>
                                                    <p className="text-[10px] text-gray-400 mt-0.5">{shortRegion(a.region) || '地域未設定'}</p>
                                                </div>
                                            </div>
                                            {cfg?.sublabel && (
                                                <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-lg uppercase tracking-wider ${cfg.color}`}>
                                                    {cfg.sublabel}
                                                </span>
                                            )}
                                        </div>

                                        {/* 面接過ぎアラート */}
                                        {isInterviewOverdue(a) && (
                                            <span className="absolute top-2 right-2 flex items-center gap-1 bg-red-50 text-red-600 text-[8px] font-bold px-1.5 py-0.5 rounded-full border border-red-200">
                                                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                                                要対応
                                            </span>
                                        )}

                                        {/* メタ情報 */}
                                        <div className="space-y-2 mt-4">
                                            <div className="flex items-center gap-2 text-[11px] text-gray-500">
                                                <Icon className="w-3.5 h-3.5 opacity-50" />
                                                <span className="font-medium">{a.status}</span>
                                            </div>

                                            {/* 面接日程 (調整済み・待ちの場合) */}
                                            {date && (
                                                <div className="bg-blue-50/50 rounded-xl p-2.5 border border-blue-100/50 space-y-1.5">
                                                    <div className="flex items-center gap-2 text-[10px] font-bold text-blue-700">
                                                        <Calendar className="w-3 h-3" />
                                                        {formatDate(date)}
                                                    </div>
                                                    {meet && (
                                                        <div className="flex items-center gap-2 text-[9px] font-bold text-blue-500 bg-white/80 px-2 py-1 rounded-lg border border-blue-100">
                                                            <Video className="w-3 h-3" /> Meet リンクあり
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* 下部アクション */}
                                        <div className="mt-4 pt-3 border-t border-gray-50 flex items-center justify-between">
                                            <div className="flex -space-x-2">
                                                {/* 担当者アイコン */}
                                                <div className={`w-5 h-5 rounded-full border-2 border-white flex items-center justify-center text-[8px] font-bold text-white ${getAvatarStyle(a.assignee_email || 'U')}`}>
                                                    {(a.assignee_email || 'U').charAt(0).toUpperCase()}
                                                </div>
                                            </div>
                                            <ArrowRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-blue-500 transform group-hover:translate-x-1 transition-all" />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

// ─── 一覧テーブル ─────────────────────────────────────────
/** 地域表示: 最初のブロック（近畿/大阪府 → 近畿 or 大阪）だけに短縮 */
function shortRegion(region: string): string {
    if (!region) return '-';
    // 「（」や「(」より前の部分（地方名等）のみを取得し、後ろの都道府県リストをカット
    const parts = region.split(/[（(]/);
    return parts[0].trim() || region;
}

function ApplicantTable({ applicants, onSelect, onStatusChange }: {
    applicants: Applicant[];
    onSelect: (a: Applicant) => void;
    onStatusChange: (id: string, newStatus: string) => void;
}) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left">
                <thead>
                    <tr className="border-b border-gray-100">
                        {['応募日', '名前', '地域', 'ステータス', '採用媒体', '1次担当', '1次面接日時', '最終担当', '最終面接日時', '詳細'].map((h) => (
                            <th key={h} className="pb-4 px-3 text-[10px] font-bold uppercase tracking-wider text-gray-400">{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                    {applicants.map((a) => (
                        <tr key={a.id} className={`group hover:bg-gray-50/50 transition-colors ${isInterviewOverdue(a) ? 'bg-red-50/50 ring-2 ring-inset ring-red-300 rounded-lg' : ''}`}>
                            {/* 応募日 */}
                            <td className="py-4 px-3">
                                <span className="text-[10px] font-bold text-gray-400 font-mono">
                                    {formatDateMMDD(a.created_at)}
                                </span>
                            </td>

                            {/* 名前 */}
                            <td className="py-4 px-3">
                                <div className="flex items-center gap-3">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold text-white flex-shrink-0 ${getAvatarStyle(a.name)}`}>
                                        {a.name.charAt(0)}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-gray-900 truncate">{a.name}</p>
                                        <p className="text-[11px] text-gray-400 truncate">{a.email}</p>
                                    </div>
                                </div>
                            </td>

                            {/* 地域（短縮表示） */}
                            <td className="py-4 px-3">
                                <span className="text-xs font-medium text-gray-600 bg-gray-50 px-2 py-1 rounded-lg">
                                    {shortRegion(a.region)}
                                </span>
                            </td>

                            {/* ステータス（インライン変更） */}
                            <td className="py-4 px-3">
                                <div className="flex items-center gap-1.5">
                                    <select
                                        value={a.status}
                                        onChange={(e) => onStatusChange(a.id, e.target.value)}
                                        onClick={(e) => e.stopPropagation()}
                                        className={`text-xs font-bold px-3 py-1.5 rounded-full border border-gray-200 shadow-sm cursor-pointer hover:shadow hover:scale-[1.02] transition-all focus:ring-2 focus:ring-blue-500/20 focus:outline-none ${getStatusStyle(a.status)}`}
                                    >
                                        {getSelectableStatuses(a.status).map(s => (
                                            <option key={s} value={s}>{s}</option>
                                        ))}
                                    </select>
                                    {isInterviewOverdue(a) && (
                                        <span className="flex items-center gap-1 bg-red-50 text-red-600 text-[8px] font-bold px-1.5 py-0.5 rounded-full border border-red-200 whitespace-nowrap">
                                            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                                            要対応
                                        </span>
                                    )}
                                </div>
                            </td>

                            {/* 採用媒体 */}
                            <td className="py-4 px-3">
                                <span className="text-[10px] font-extrabold text-gray-500 bg-gray-50 px-2 py-1 rounded-lg border border-gray-100">
                                    {a.recruiting_channel || '-'}
                                </span>
                            </td>

                            {/* 1次担当 */}
                            <td className="py-4 px-3">
                                {a.assignee_email ? (
                                    <div className="flex items-center gap-1.5">
                                        <div className={`w-5 h-5 rounded flex items-center justify-center text-[9px] font-bold text-white ${getAvatarStyle(a.assignee_email)}`}>
                                            {a.assignee_email.charAt(0).toUpperCase()}
                                        </div>
                                        <span className="text-[11px] text-gray-500 font-medium truncate max-w-[80px]">{a.assignee_email.split('@')[0]}</span>
                                    </div>
                                ) : (
                                    <span className="text-gray-300 text-[10px] italic">未割当</span>
                                )}
                            </td>

                            {/* 1次面接日時 */}
                            <td className="py-4 px-3">
                                {a.interview_date ? (
                                    <div className="space-y-0.5">
                                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-700">
                                            <Calendar className="w-3 h-3 text-blue-500" />{formatDate(a.interview_date)}
                                        </div>
                                        {a.meet_url && (
                                            <a href={a.meet_url} target="_blank" rel="noreferrer" className="text-[10px] text-blue-500 hover:underline flex items-center gap-1">
                                                <Video className="w-2.5 h-2.5" /> Meet
                                            </a>
                                        )}
                                    </div>
                                ) : (
                                    <span className="text-[10px] text-gray-300 italic">未設定</span>
                                )}
                            </td>

                            {/* 最終担当 */}
                            <td className="py-4 px-3">
                                {a.final_assignee_email ? (
                                    <div className="flex items-center gap-1.5">
                                        <div className={`w-5 h-5 rounded flex items-center justify-center text-[9px] font-bold text-white bg-gradient-to-br from-violet-500 to-purple-400`}>
                                            {a.final_assignee_email.charAt(0).toUpperCase()}
                                        </div>
                                        <span className="text-[11px] text-violet-600 font-medium truncate max-w-[80px]">{a.final_assignee_email.split('@')[0]}</span>
                                    </div>
                                ) : (
                                    <span className="text-gray-300 text-[10px] italic">-</span>
                                )}
                            </td>

                            {/* 最終面接日時 */}
                            <td className="py-4 px-3">
                                {a.final_interview_date ? (
                                    <div className="space-y-0.5">
                                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-violet-700">
                                            <Calendar className="w-3 h-3 text-violet-400" />{formatDate(a.final_interview_date)}
                                        </div>
                                        {a.final_meet_url && (
                                            <a href={a.final_meet_url} target="_blank" rel="noreferrer" className="text-[10px] text-violet-500 hover:underline flex items-center gap-1">
                                                <Video className="w-2.5 h-2.5" /> Meet
                                            </a>
                                        )}
                                    </div>
                                ) : (
                                    <span className="text-[10px] text-gray-300 italic">-</span>
                                )}
                            </td>

                            {/* 詳細ボタン */}
                            <td className="py-4 px-3">
                                <button
                                    onClick={() => onSelect(a)}
                                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// ─── メインページ ─────────────────────────────────────────
export default function DashboardPage() {
    const [view, setView] = useState<'list' | 'kanban'>('list');
    const [applicants, setApplicants] = useState<Applicant[]>([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<Applicant | null>(null);
    const [query, setQuery] = useState('');
    const [selectedWeek, setSelectedWeek] = useState('');
    const [currentPhase, setCurrentPhase] = useState<PhaseType>('Phase A');
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [showDirectHireModal, setShowDirectHireModal] = useState(false);

    // チーム配属モーダル用
    const [teamModalOpen, setTeamModalOpen] = useState(false);
    const [teamModalApplicantId, setTeamModalApplicantId] = useState('');
    const [teamModalApplicantName, setTeamModalApplicantName] = useState('');
    const [teamModalSelectedTeam, setTeamModalSelectedTeam] = useState('');
    const [teamOptions, setTeamOptions] = useState<string[]>([]);

    useEffect(() => {
        (async () => {
            try {
                const res = await fetch('/api/gas', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'get_members' }),
                });
                const data = await res.json();
                const teams = Array.isArray(data) ? data : (data.teams || data.members || []);
                setTeamOptions(teams.map((t: any) => t.teamName).filter(Boolean));
            } catch (e) {
                console.error('チーム一覧取得失敗', e);
            }
        })();
    }, []);

    // チーム選択後の最終合格ステータス更新を実行するヘルパー
    const executeStatusChangeWithTeam = useCallback(async (applicantId: string, newStatus: string, assignedTeam?: string) => {
        const applicant = applicants.find(a => a.id === applicantId);
        if (!applicant) return;

        let shouldOnboard = false;
        let shouldNotifyFinal = false;

        if (newStatus === '最終面接調整中' && applicant.status !== '最終面接調整中') {
            shouldNotifyFinal = true;
        }
        if (newStatus === '社員情報登録中' && applicant.status !== '社員情報登録中') {
            shouldOnboard = true;
        }

        // 楽観的更新（先にUIを変える）
        setApplicants(prev => prev.map(a => a.id === applicantId ? { ...a, status: newStatus, assigned_team: assignedTeam || a.assigned_team } : a));
        try {
            const updateData: Record<string, string | undefined> = { status: newStatus };
            if (assignedTeam !== undefined) {
                updateData.assigned_team = assignedTeam;
            }
            const updateRes = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'update_applicant',
                    applicant_id: applicantId,
                    data: updateData,
                }),
            });
            const updateResult = await updateRes.json();
            if (updateResult?.error) {
                throw new Error(updateResult.error);
            }

            if (shouldNotifyFinal) {
                const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
                const regionStr = applicant.region || '';
                const finalInterviewers = getFinalInterviewersByRegion(regionStr);
                const finalLink = buildFinalScheduleLink(baseUrl, applicant, finalInterviewers, regionStr);
                const finalLinks = finalLink ? [finalLink] : [];

                const notifyRes = await fetch('/api/gas', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'notify_final_interview',
                        applicant_id: applicantId,
                        final_links: finalLinks
                    }),
                });
                const notifyResult = await notifyRes.json();
                console.log('[notifyFinal inline] result:', notifyResult);
                if (notifyResult.success) {
                    alert('Slackに最終面接調整の通知を送信しました！');
                } else {
                    alert('ステータスは更新しましたが、Slack通知に失敗しました:\n' + JSON.stringify(notifyResult, null, 2));
                }
            } else if (shouldOnboard) {
                // 保存成功後、オンボーディングを実行
                alert('続けてオンボーディング処理を開始します...');
                const obs = await fetch('/api/gas', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'start_onboarding',
                        applicant_id: applicantId,
                        admin_email: process.env.NEXT_PUBLIC_ADMIN_EMAIL,
                        admin_slack_id: process.env.NEXT_PUBLIC_ADMIN_SLACK_ID
                    }),
                });
                const obResult = await obs.json();
                if (obResult.error) {
                    alert('オンボーディング処理に失敗しました: \n' + obResult.error);
                } else {
                    alert('オンボーディングが完了し、招待メールが送信されました！');
                }
            }
        } catch (e) {
            console.error('ステータス更新失敗', e);
            alert('ステータス更新中にエラーが発生しました');
            // 失敗時は元の状態に戻す（任意）
            // fetchData();
        }
    }, [applicants]);

    const handleInlineStatusChange = useCallback(async (applicantId: string, newStatus: string) => {
        const applicant = applicants.find(a => a.id === applicantId);
        if (!applicant) return;

        // 最終合格の場合はチーム選択モーダルを表示
        if (newStatus === '最終合格' && applicant.status !== '最終合格') {
            setTeamModalApplicantId(applicantId);
            setTeamModalApplicantName(applicant.name);
            setTeamModalSelectedTeam('');
            setTeamModalOpen(true);
            return;
        }

        if (newStatus === '社員情報登録中' && applicant.status !== '社員情報登録中') {
            if (!confirm(`${applicant.name} さんのステータスを「社員情報登録中」に変更します。\nオンボーディング処理（Workspace作成・Slack招待・案内メール送信）が自動実行されますが、よろしいですか？`)) {
                return;
            }
        } else if ((newStatus === '1次不合格' || newStatus === '最終不合格') && applicant.status !== newStatus) {
            if (!confirm(`${applicant.name} さんのステータスを「${newStatus}」に変更します。\n候補者への不合格お見送りメールは翌日10:00(JST)に自動送信されます。よろしいですか？`)) {
                return;
            }
        }

        await executeStatusChangeWithTeam(applicantId, newStatus);
    }, [applicants, executeStatusChangeWithTeam]);

    const fetchData = useCallback(async () => {
        try {
            const res = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'get_applicants' }),
            });
            const data = await res.json();
            console.log('[Dashboard] Raw response:', data);

            // 修正後形式 { applicants: [...] } または 修正前形式 [...] に対応
            const list = data.applicants || (Array.isArray(data) ? data : []);

            // ダッシュボードでは応募日基準で過去2ヶ月分のみに絞る
            const twoMonthsAgo = new Date();
            twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
            const recentList = list.filter((a: Applicant) => {
                if (!a.created_at) return true;
                const d = new Date(a.created_at);
                return d >= twoMonthsAgo;
            });

            console.log('[Dashboard] Final list:', recentList);
            setApplicants(recentList);
        } catch (e) {
            console.error('データ取得失敗', e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const filtered = applicants.filter((a) => {
        const q = query.toLowerCase();
        const matchesQuery = (
            (a.name || '').toLowerCase().includes(q) ||
            (a.email || '').toLowerCase().includes(q) ||
            (a.status || '').toLowerCase().includes(q) ||
            (a.region || '').toLowerCase().includes(q) ||
            (a.recruiting_channel || '').toLowerCase().includes(q) ||
            (a.assignee_email || '').toLowerCase().includes(q) ||
            (a.interview_date || '').toLowerCase().includes(q) ||
            (a.final_assignee_email || '').toLowerCase().includes(q) ||
            (a.final_interview_date || '').toLowerCase().includes(q)
        );

        let matchesWeek = true;
        if (selectedWeek) {
            const createdW = getISOWeekString(a.created_at);
            const int1W = getISOWeekString(a.interview_date);
            const int2W = getISOWeekString(a.final_interview_date);
            matchesWeek = (createdW === selectedWeek) || (int1W === selectedWeek) || (int2W === selectedWeek);
        }

        return matchesQuery && matchesWeek;
    });

    const kpi = {
        total: applicants.length,
        interviews: applicants.filter((a) => (a.status || '').trim() === '1次面接待ち').length,
        training: applicants.filter((a) => (a.status || '').trim() === '研修中').length,
        screening: applicants.filter((a) => (a.status || '').trim() === '1次面接調整中').length,
    };

    return (
        <div className="min-h-screen bg-[#F0F2F5] relative overflow-hidden">


            <div className="relative z-10">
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
                <aside className={`fixed left-0 top-0 h-full w-64 bg-[#1A1C1E] flex flex-col px-5 py-8 z-50 transform transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                    <div className="flex items-center justify-between mb-10 px-2">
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
                            { icon: <LayoutGrid className="w-4 h-4" />, label: 'ダッシュボード', href: '/', active: true },
                            { icon: <TrendingUp className="w-4 h-4" />, label: 'レポート', href: '/reports' },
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
                    <div className="mt-auto space-y-1">
                        <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest px-2 mb-2">設定</p>
                        <a href="#" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-400 hover:text-gray-200 hover:bg-white/5 transition-all">
                            <Filter className="w-4 h-4" />システム設定
                        </a>
                    </div>
                </aside>

                {/* メインコンテンツ */}
                <main className="lg:ml-64 p-4 sm:p-8">
                    {/* トップバー */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">採用管理ダッシュボード</h1>
                                <HelpButton helpKey="dashboard" />
                            </div>
                            <p className="text-gray-400 text-xs sm:text-sm mt-1">応募者のステータスと面接日程を一元管理します</p>
                        </div>
                        <div className="flex gap-3 w-full md:w-auto">
                            <button className="flex-1 md:flex-none justify-center items-center gap-2 bg-white border border-gray-200 px-4 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors shadow-sm hidden sm:flex">
                                <Filter className="w-4 h-4" /> フィルター
                            </button>
                            <button
                                onClick={() => setShowDirectHireModal(true)}
                                className="flex-1 md:flex-none justify-center flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:shadow-lg transition-all"
                            >
                                <Plus className="w-4 h-4" /> ダイレクト入社
                            </button>
                            <a href="/entry-30507d6d24233c2c" className="flex-1 md:flex-none justify-center flex items-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200">
                                <Plus className="w-4 h-4" /> 新規応募者登録
                            </a>
                        </div>
                    </div>

                    {/* KPI: フェーズ別件数 */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-7">
                        {PHASES.map(p => {
                            const phaseStatuses = Object.keys(STATUS_CONFIG).filter(s => STATUS_CONFIG[s].phase === p);
                            const count = applicants.filter(a => phaseStatuses.includes(a.status)).length;
                            const label = PHASE_LABELS[p];
                            const isActive = currentPhase === p;

                            return (
                                <div
                                    key={p}
                                    onClick={() => setCurrentPhase(p)}
                                    className={`cursor-pointer rounded-2xl p-5 shadow-sm border transition-all hover:shadow-md ${isActive ? 'bg-white border-blue-200 ring-2 ring-blue-500/10' : 'bg-white/60 border-gray-100 opacity-60 hover:opacity-100'}`}
                                >
                                    <div className="flex justify-between items-center mb-1">
                                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider ${isActive ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-400'}`}>
                                            {p}
                                        </span>
                                        <TrendingUp className={`w-4 h-4 ${isActive ? 'text-blue-500' : 'text-gray-300'}`} />
                                    </div>
                                    <div className="text-3xl font-black text-gray-900">{count}</div>
                                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mt-1">{label}</div>
                                </div>
                            );
                        })}
                    </div>

                    {/* ビュー・フィルタ操作 */}
                    <div className="flex flex-col lg:flex-row items-center justify-between mb-6 gap-4">
                        {/* タブナビゲーション */}
                        <div className="flex bg-gray-200/50 p-1 rounded-2xl gap-1 w-full lg:w-auto overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                            {PHASES.map((p) => (
                                <button
                                    key={p}
                                    onClick={() => setCurrentPhase(p)}
                                    className={`flex-shrink-0 px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${currentPhase === p ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                >
                                    {PHASE_LABELS[p]}
                                </button>
                            ))}
                        </div>

                        <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
                            {/* 検索 */}
                            <div className="flex items-center gap-2 bg-white border border-gray-200 px-4 py-2 rounded-xl shadow-sm focus-within:ring-2 focus-within:ring-blue-500/10 transition-all text-sm">
                                <Search className="w-4 h-4 text-gray-400" />
                                <input
                                    type="text" value={query} onChange={(e) => setQuery(e.target.value)}
                                    placeholder="応募者を検索..." className="bg-transparent text-sm text-gray-700 outline-none w-48 placeholder-gray-400 font-medium"
                                />
                            </div>
                            {/* 週フィルター */}
                            <div className="relative flex items-center">
                                <input
                                    type="week"
                                    value={selectedWeek}
                                    onChange={(e) => setSelectedWeek(e.target.value)}
                                    className="bg-white border border-gray-200 pl-3 pr-8 py-2 rounded-xl text-sm text-gray-700 outline-none shadow-sm focus:ring-2 focus:ring-blue-500/10 transition-all cursor-pointer h-[38px] w-40"
                                />
                                {selectedWeek && (
                                    <button 
                                        onClick={() => setSelectedWeek('')} 
                                        className="absolute right-2 p-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
                                        title="選択解除"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                )}
                            </div>
                            {/* ビュー切り替え */}
                            <div className="flex bg-gray-200/50 p-1 rounded-xl">
                                {(['list', 'kanban'] as const).map((v) => (
                                    <button
                                        key={v}
                                        onClick={() => setView(v)}
                                        className={`p-2 rounded-lg transition-all ${view === v ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                                    >
                                        {v === 'list' ? <List className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* メインリスト / ボード */}
                    <div className="min-h-[600px]">
                        {loading ? (
                            <div className="py-40 flex flex-col items-center justify-center gap-4">
                                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
                                <p className="text-sm text-gray-400 font-bold uppercase tracking-widest animate-pulse">Loading data...</p>
                            </div>
                        ) : (
                            <div className="bg-white/40 rounded-[2.5rem] p-1 shadow-inner border border-white/20">
                                {view === 'list'
                                    ? (
                                        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                                            <ApplicantTable
                                                applicants={filtered.filter(a => STATUS_CONFIG[a.status]?.phase === currentPhase)}
                                                onSelect={setSelected}
                                                onStatusChange={handleInlineStatusChange}
                                            />
                                        </div>
                                    )
                                    : <KanbanBoard applicants={filtered} onSelect={setSelected} phase={currentPhase} />
                                }
                            </div>
                        )}
                    </div>
                </main>

                {/* ドロワー */}
                {selected && (
                    <ApplicantDrawer
                        applicant={selected}
                        allApplicants={applicants}
                        onClose={() => setSelected(null)}
                        onUpdated={() => {
                            setSelected(null);
                            fetchData();
                        }}
                    />
                )}

                {/* チーム選択モーダル（インラインステータス変更時・最終合格用） */}
                {teamModalOpen && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center" onClick={() => setTeamModalOpen(false)}>
                        <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
                        <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6 space-y-5 animate-[fadeInUp_0.2s_ease]" onClick={e => e.stopPropagation()}>
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
                                    <span className="w-1.5 h-6 bg-emerald-500 rounded-full inline-block"></span>
                                    最終合格 - チーム配属
                                </h3>
                                <button onClick={() => setTeamModalOpen(false)} className="p-1.5 hover:bg-gray-100 rounded-xl transition-colors">
                                    <X className="w-5 h-5 text-gray-400" />
                                </button>
                            </div>
                            <p className="text-sm text-gray-500">
                                <span className="font-bold text-gray-700">{teamModalApplicantName}</span> さんのステータスを「最終合格」に変更します。配属候補チームを選択してください。
                            </p>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-emerald-600 uppercase tracking-wide">配属候補チーム</label>
                                <select
                                    value={teamModalSelectedTeam}
                                    onChange={(e) => setTeamModalSelectedTeam(e.target.value)}
                                    className="w-full text-sm font-bold p-3 rounded-xl border border-emerald-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/50 bg-emerald-50/50 text-gray-700"
                                >
                                    <option value="">未定</option>
                                    {teamOptions.map(t => (
                                        <option key={t} value={t}>{t}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button
                                    onClick={() => setTeamModalOpen(false)}
                                    className="flex-1 py-3 rounded-xl font-bold text-sm text-gray-500 bg-gray-100 hover:bg-gray-200 transition-colors"
                                >
                                    キャンセル
                                </button>
                                <button
                                    onClick={async () => {
                                        setTeamModalOpen(false);
                                        await executeStatusChangeWithTeam(teamModalApplicantId, '最終合格', teamModalSelectedTeam);
                                    }}
                                    className="flex-1 py-3 rounded-xl font-bold text-sm text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-200"
                                >
                                    確定する
                                </button>
                            </div>
                        </div>
                    </div>
                )}
                {/* ダイレクト入社モーダル */}
                <DirectHireModal
                    isOpen={showDirectHireModal}
                    onClose={() => setShowDirectHireModal(false)}
                    onSuccess={fetchData}
                />
            </div>
        </div>
    );
}
