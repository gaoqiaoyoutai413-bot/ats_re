'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { LayoutGrid, Calendar, TrendingUp, Target, Save, Briefcase, FileText, Copy, Plus, X, Menu, BarChart3, Users } from 'lucide-react';
import { HelpButton } from '@/components/HelpButton';

// 設定したい目標キー
const FUNNEL_KEYS = [
    '応募数',
    '一次予約数',
    '一次面接数',
    '一次合格数',
    '最終予約数',
    '最終面接数',
    '最終合格数',
];

const CHANNEL_KEYS = [
    'Wantedly',
    'ゼロワンインターン',
    'インフラ',
    'リファラル',
    'キャリタスUC',
    'CheerCareer',
    'ユアターン',
    'ハローワーク'
];

const ATTRIBUTE_TARGET_PREFIX = '__ATTR_TARGET__:';
const MEDIA_COST_PREFIX = '__MEDIA_COST__:';

function parseAttributes(raw: unknown): string[] {
    if (Array.isArray(raw)) return raw.map(v => String(v || '').trim()).filter(Boolean);
    const text = String(raw || '').trim();
    if (!text) return [];
    try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) return parsed.map(v => String(v || '').trim()).filter(Boolean);
    } catch (_e) { }
    return text.split(/[,\n、]/).map(v => v.trim()).filter(Boolean);
}

function buildMonthDraft(
    allGoals: Record<string, any>,
    month: string,
    channels: string[],
    attributes: string[]
) {
    const mGoals = allGoals[month] || {};
    const draft: Record<string, string> = {};
    [...FUNNEL_KEYS, ...channels].forEach((k) => {
        draft[k] = mGoals[k] !== undefined ? String(mGoals[k]) : '';
        draft[`${MEDIA_COST_PREFIX}${k}`] = mGoals[`${MEDIA_COST_PREFIX}${k}`] !== undefined ? String(mGoals[`${MEDIA_COST_PREFIX}${k}`]) : '';
    });
    attributes.forEach((attr) => {
        const key = `${ATTRIBUTE_TARGET_PREFIX}${attr}`;
        draft[key] = mGoals[key] !== undefined ? String(mGoals[key]) : '';
    });
    return draft;
}

export default function KpiGoalsPage() {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    // YYYY-MM
    const [selectedMonth, setSelectedMonth] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });

    const [allGoals, setAllGoals] = useState<Record<string, any>>({});
    const [currentGoals, setCurrentGoals] = useState<Record<string, string>>({});
    const [channelKeys, setChannelKeys] = useState<string[]>(CHANNEL_KEYS);
    const [attributeKeys, setAttributeKeys] = useState<string[]>([]);
    const [newChannel, setNewChannel] = useState('');

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'get_applicants' }),
            });
            const data = await res.json();
            if (data.kpiGoals) {
                setAllGoals(data.kpiGoals);

                const dynamicChannels = new Set(CHANNEL_KEYS);
                const dynamicAttributes = new Set<string>();
                Object.values(data.kpiGoals).forEach((mGoals: any) => {
                    Object.keys(mGoals).forEach(k => {
                        if (String(k).startsWith(ATTRIBUTE_TARGET_PREFIX)) {
                            dynamicAttributes.add(String(k).slice(ATTRIBUTE_TARGET_PREFIX.length));
                            return;
                        }
                        if (String(k).startsWith(MEDIA_COST_PREFIX)) {
                            dynamicChannels.add(String(k).slice(MEDIA_COST_PREFIX.length));
                            return;
                        }
                        if (!FUNNEL_KEYS.includes(k) && !k.endsWith('率') && !k.endsWith('数')) {
                            dynamicChannels.add(k);
                        }
                    });
                });
                const applicants = Array.isArray(data.applicants) ? data.applicants : [];
                applicants.forEach((row: any) => {
                    parseAttributes(row.attributes).forEach((attr) => dynamicAttributes.add(attr));
                });
                let hidden: string[] = [];
                if (typeof window !== 'undefined') {
                    try { hidden = JSON.parse(localStorage.getItem('kpiHiddenChannels') || '[]'); } catch (e) { }
                }
                const allChannels = Array.from(dynamicChannels).filter(c => !hidden.includes(c as string)) as string[];
                setChannelKeys(allChannels);
                const allAttributes = Array.from(dynamicAttributes).sort((a, b) => a.localeCompare(b, 'ja'));
                setAttributeKeys(allAttributes);

                setCurrentGoals(buildMonthDraft(data.kpiGoals, selectedMonth, allChannels, allAttributes));
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, [selectedMonth]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // 月が変更されたら draft を更新
    const handleMonthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newMonth = e.target.value;
        setSelectedMonth(newMonth);
        setCurrentGoals(buildMonthDraft(allGoals, newMonth, channelKeys, attributeKeys));
    };

    const handleCopyPrevious = () => {
        const [y, m] = selectedMonth.split('-').map(Number);
        let prevM = m - 1;
        let prevY = y;
        if (prevM === 0) {
            prevM = 12;
            prevY--;
        }
        const prevMonthStr = `${prevY}-${String(prevM).padStart(2, '0')}`;

        const prevGoals = allGoals[prevMonthStr] || {};
        if (Object.keys(prevGoals).length === 0) {
            alert(`${prevMonthStr} の目標データがありません。`);
            return;
        }

        const draft: Record<string, string> = { ...currentGoals };
        [...FUNNEL_KEYS, ...channelKeys].forEach(k => {
            if (prevGoals[k] !== undefined) {
                draft[k] = String(prevGoals[k]);
            }
            const mediaCostKey = `${MEDIA_COST_PREFIX}${k}`;
            if (prevGoals[mediaCostKey] !== undefined) {
                draft[mediaCostKey] = String(prevGoals[mediaCostKey]);
            }
        });
        attributeKeys.forEach((attr) => {
            const attrKey = `${ATTRIBUTE_TARGET_PREFIX}${attr}`;
            if (prevGoals[attrKey] !== undefined) {
                draft[attrKey] = String(prevGoals[attrKey]);
            }
        });
        setCurrentGoals(draft);
        alert(`${prevMonthStr} の目標数値をコピーしました。（※まだ保存されていません）`);
    };

    const addChannel = () => {
        if (!newChannel.trim() || channelKeys.includes(newChannel.trim())) return;
        const key = newChannel.trim();
        setChannelKeys(prev => [...prev, key]);
        setCurrentGoals(prev => ({ ...prev, [key]: '', [`${MEDIA_COST_PREFIX}${key}`]: '' }));
        setNewChannel('');

        if (typeof window !== 'undefined') {
            try {
                const hidden = JSON.parse(localStorage.getItem('kpiHiddenChannels') || '[]');
                const newHidden = hidden.filter((h: string) => h !== key);
                localStorage.setItem('kpiHiddenChannels', JSON.stringify(newHidden));
            } catch (e) { }
        }
    };

    const removeChannel = (key: string) => {
        if (!confirm(`媒体「${key}」を一覧から削除しますか？`)) return;
        setChannelKeys(prev => prev.filter(k => k !== key));
        setCurrentGoals(prev => {
            const next = { ...prev };
            delete next[key];
            delete next[`${MEDIA_COST_PREFIX}${key}`];
            return next;
        });

        if (typeof window !== 'undefined') {
            try {
                const hidden = JSON.parse(localStorage.getItem('kpiHiddenChannels') || '[]');
                if (!hidden.includes(key)) {
                    hidden.push(key);
                    localStorage.setItem('kpiHiddenChannels', JSON.stringify(hidden));
                }
            } catch (e) { }
        }
    };

    const handleChange = (key: string, value: string) => {
        setCurrentGoals(prev => ({ ...prev, [key]: value }));
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const payload: Record<string, any> = {};
            for (const [k, v] of Object.entries(currentGoals)) {
                if (v.trim() !== '') {
                    payload[k] = Number(v);
                } else {
                    payload[k] = ''; // クリアとして扱う
                }
            }

            const res = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'set_kpi_goals',
                    monthStr: selectedMonth,
                    goals: payload
                }),
            });
            const data = await res.json();
            if (data.error) throw new Error(data.error);

            alert(`${selectedMonth} の目標を保存しました！`);
            // 最新データを再取得
            fetchData();
        } catch (e: any) {
            console.error(e);
            alert('保存に失敗しました: ' + e.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F8FAFC]">
            {/* モバイル用ヘッダー */}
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

            {/* サイドバー */}
            <div className={`fixed inset-0 bg-black/50 z-40 transition-opacity lg:hidden ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsSidebarOpen(false)} />
            <aside className={`fixed left-0 top-0 h-full w-60 bg-[#1A1C1E] flex flex-col px-5 py-8 z-50 transform transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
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
                        { icon: <LayoutGrid className="w-4 h-4" />, label: 'ダッシュボード', href: '/' },
                        { icon: <Calendar className="w-4 h-4" />, label: '面接カレンダー', href: '/calendar' },
                        { icon: <TrendingUp className="w-4 h-4" />, label: 'レポート', href: '/reports' },
                        { icon: <Target className="w-4 h-4" />, label: '月間目標設定', href: '/kpi', active: true },
                        { icon: <BarChart3 className="w-4 h-4" />, label: '広告レポート', href: '/ad-media' },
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
            <main className="lg:ml-60 p-4 sm:p-8 w-full max-w-5xl">
                <div className="flex justify-between items-start mb-6 sm:mb-8">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">月間目標設定</h1>
                            <HelpButton
                                title="月間目標設定の使い方"
                                steps={[
                                    '対象月を選択して目標値を入力します',
                                    '「先月の目標をコピー」ボタンで前月の値を複製できます',
                                    'ファネル目標は応募数・面接数・合格数などを工程ごとに設定',
                                    '媒体別目標では各採用媒体ごとの応募目標を設定可能',
                                    '新しい媒体も「+」ボタンで追加できます',
                                    '保存ボタンでスプレッドシートに反映されます',
                                    '設定した目標はレポートページの月次推移に反映されます',
                                ]}
                            />
                        </div>
                        <p className="text-gray-400 text-xs sm:text-sm mt-1 uppercase font-bold tracking-widest">Monthly KPI Goals Configuration</p>
                    </div>
                </div>

                <div className="bg-white rounded-3xl p-4 sm:p-8 shadow-sm border border-gray-100 mb-8 max-w-4xl">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sm:gap-0 mb-8 bg-gray-50/50 p-4 rounded-2xl border border-gray-100">
                        <div className="flex items-center gap-4 w-full sm:w-auto overflow-x-auto">
                            <label className="text-sm font-bold text-gray-700 whitespace-nowrap">対象月を選択:</label>
                            <input
                                type="month"
                                value={selectedMonth}
                                onChange={handleMonthChange}
                                className="bg-white border border-gray-200 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 font-bold shadow-sm"
                            />
                        </div>
                        <button
                            onClick={handleCopyPrevious}
                            className="flex justify-center w-full sm:w-auto items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-600 font-bold rounded-xl text-sm hover:bg-gray-50 hover:text-blue-600 transition-colors shadow-sm"
                        >
                            <Copy className="w-4 h-4" /> 先月の目標をコピー
                        </button>
                    </div>

                    {loading ? (
                        <div className="py-20 flex justify-center">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
                        </div>
                    ) : (
                        <div className="space-y-10">
                            {/* ファネル KPI */}
                            <div>
                                <h2 className="text-lg font-black text-gray-800 mb-4 flex items-center gap-2 border-b pb-2">
                                    <FileText className="w-5 h-5 text-indigo-500" /> 全体ファネル目標（月間）
                                </h2>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                                    {FUNNEL_KEYS.map(key => (
                                        <div key={key}>
                                            <label className="block text-xs font-bold text-gray-500 mb-1">{key}</label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={currentGoals[key] !== undefined ? currentGoals[key] : ''}
                                                onChange={(e) => handleChange(key, e.target.value)}
                                                className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                                                placeholder="例: 100"
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* 媒体別 KPI */}
                            <div>
                                <h2 className="text-lg font-black text-gray-800 mb-4 flex items-center gap-2 border-b pb-2">
                                    <Briefcase className="w-5 h-5 text-emerald-500" /> 媒体別 応募数目標（月間）
                                </h2>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-6 mb-6">
                                    {channelKeys.map(key => (
                                        <div key={key} className="relative group">
                                            <div className="flex justify-between items-center mb-1">
                                                <label className="block text-xs font-bold text-gray-500">{key}</label>
                                                <button
                                                    onClick={() => removeChannel(key)}
                                                    className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 transition-opacity"
                                                    title="この媒体を削除"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                            <input
                                                type="number"
                                                min="0"
                                                value={currentGoals[key] !== undefined ? currentGoals[key] : ''}
                                                onChange={(e) => handleChange(key, e.target.value)}
                                                className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                                                placeholder="例: 50"
                                            />
                                        </div>
                                    ))}
                                </div>
                                <div className="flex items-center gap-2 bg-gray-50/50 p-4 rounded-xl border border-gray-100">
                                    <input
                                        type="text"
                                        placeholder="追加したい媒体名"
                                        value={newChannel}
                                        onChange={e => setNewChannel(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && addChannel()}
                                        className="bg-white border border-gray-200 text-sm rounded-lg p-2.5 font-medium outline-none focus:ring-2 focus:ring-emerald-500/30"
                                    />
                                    <button
                                        onClick={addChannel}
                                        className="flex items-center gap-1 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 font-bold px-3 py-2.5 rounded-lg text-sm transition-colors"
                                    >
                                        <Plus className="w-4 h-4" /> 追加
                                    </button>
                                </div>
                            </div>

                            <div>
                                <h2 className="text-lg font-black text-gray-800 mb-4 flex items-center gap-2 border-b pb-2">
                                    <Target className="w-5 h-5 text-rose-500" /> 属性別 目標採用数（月間）
                                </h2>
                                {attributeKeys.length === 0 ? (
                                    <div className="text-sm text-gray-400 bg-gray-50 border border-gray-100 rounded-xl p-4">
                                        属性データがまだありません。
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                                        {attributeKeys.map((attr) => {
                                            const key = `${ATTRIBUTE_TARGET_PREFIX}${attr}`;
                                            return (
                                                <div key={key}>
                                                    <label className="block text-xs font-bold text-gray-500 mb-1">{attr}</label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        value={currentGoals[key] !== undefined ? currentGoals[key] : ''}
                                                        onChange={(e) => handleChange(key, e.target.value)}
                                                        className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                                                        placeholder="例: 3"
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div>
                                <h2 className="text-lg font-black text-gray-800 mb-4 flex items-center gap-2 border-b pb-2">
                                    <Briefcase className="w-5 h-5 text-amber-500" /> 媒体費（月間）
                                </h2>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                                    {channelKeys.map((key) => {
                                        const costKey = `${MEDIA_COST_PREFIX}${key}`;
                                        return (
                                            <div key={costKey}>
                                                <label className="block text-xs font-bold text-gray-500 mb-1">{key}</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={currentGoals[costKey] !== undefined ? currentGoals[costKey] : ''}
                                                    onChange={(e) => handleChange(costKey, e.target.value)}
                                                    className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                                                    placeholder="例: 50000"
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* 保存ボタン */}
                            <div className="flex justify-end pt-6 border-t">
                                <button
                                    onClick={handleSave}
                                    disabled={saving}
                                    className={`flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-white shadow-lg transition-all ${saving ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200 hover:-translate-y-0.5'}`}
                                >
                                    {saving ? (
                                        <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white/50" /> 保存中...</>
                                    ) : (
                                        <><Save className="w-5 h-5" /> 目標値を保存する</>
                                    )}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
