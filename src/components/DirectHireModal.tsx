"use client";

import React, { useState } from 'react';
import { X, Send, Save, Loader, MapPin, User, Mail, Phone, Search, Users } from 'lucide-react';

const TEAM_OPTIONS = [
    'システム開発第一',
    'システム開発第二',
    'インフラ構築',
    'クラウドソリューション',
    'データアナリティクス',
    'AI・R&D',
    'サイバーセキュリティ',
    'DXコンサルティング',
    'ITサポート',
    '品質保証（QA）'
];

const AREA_PREFECTURES: Record<string, string[]> = {
    '北海道': ['北海道'],
    '東北': ['青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県'],
    '関東': ['茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県'],
    '中部': ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県'],
    '近畿': ['三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県'],
    '中国': ['鳥取県', '島根県', '岡山県', '広島県', '山口県'],
    '四国': ['徳島県', '香川県', '愛媛県', '高知県'],
    '九州・沖縄': ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県'],
    '海外': ['海外']
};

interface DirectHireModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export default function DirectHireModal({ isOpen, onClose, onSuccess }: DirectHireModalProps) {
    const [saving, setSaving] = useState(false);
    const [step, setStep] = useState(1);
    
    const [selectedArea, setSelectedArea] = useState('');
    const [form, setForm] = useState({
        lastName: '',
        firstName: '',
        romanLastName: '',
        romanFirstName: '',
        email: '',
        phone: '',
        region: '',
        recruiting_channel: 'ダイレクト入社',
        referrer_name: '',
        team: ''
    });

    if (!isOpen) return null;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!confirm('ダイレクト入社処理を実行しますか？\n（候補者が作成され、即座にWorkspace発行、Slack招待、オンボーディングメール送信が自動実行されます）')) {
            return;
        }

        setSaving(true);
        try {
            // 1. 候補者データの作成
            const fullName = `${form.lastName} ${form.firstName}`.trim();
            const romanName = [form.romanLastName, form.romanFirstName]
                .map(s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase())
                .join(' ').trim();

            const createRes = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_applicant',
                    applicant: {
                        name: fullName,
                        roman_alphabet: romanName,
                        email: form.email,
                        phone: form.phone,
                        region: form.region,
                        recruiting_channel: form.recruiting_channel,
                        referrer_name: form.referrer_name,
                        assignee_email: '',
                    },
                }),
            });
            const createData = await createRes.json();
            if (createData?.error) throw new Error(createData.error);
            const applicantId = createData.id;

            setStep(2); // ステータスアップデート

            // 2. ステータスを「社員情報登録中」にし、配属チームを記録
            const updateRes = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'update_applicant',
                    applicant_id: applicantId,
                    data: {
                        status: '社員情報登録中',
                        assigned_team: form.team || '未定'
                    }
                }),
            });
            const updateData = await updateRes.json();
            if (updateData?.error) throw new Error(updateData.error);
            
            setStep(3); // オンボーディング自動実行

            // 3. オンボーディング処理呼び出し (Slack, Email, Workspace)
            const obsRes = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'start_onboarding',
                    applicant_id: applicantId,
                    admin_email: process.env.NEXT_PUBLIC_ADMIN_EMAIL,
                    admin_slack_id: process.env.NEXT_PUBLIC_ADMIN_SLACK_ID
                }),
            });
            const obResult = await obsRes.json();
            if (obResult.error) {
                throw new Error('オンボーディング処理に失敗しました: \n' + obResult.error);
            }

            alert('ダイレクト入社の全処理が完了しました！\n招待メールが送信されました。');
            onSuccess();
            onClose();

        } catch (err: any) {
            console.error('Direct Hire Error:', err);
            alert('エラーが発生しました:\n' + (err.message || '不明なエラー'));
        } finally {
            setSaving(false);
            setStep(1);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl relative z-10 overflow-hidden flex flex-col max-h-[90vh]">
                
                {/* ヘッダー */}
                <div className="bg-gradient-to-r from-emerald-600 to-teal-500 p-6 flex justify-between items-center text-white shrink-0">
                    <div>
                        <h2 className="text-xl font-black flex items-center gap-2">
                            <Send className="w-5 h-5" /> ダイレクト入社登録
                        </h2>
                        <p className="text-emerald-100 text-xs mt-1 font-medium">面接をスキップし、即時Workspace発行・オンボーディングを実施</p>
                    </div>
                    <button onClick={onClose} disabled={saving} className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-colors disabled:opacity-50">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* フォームボディ */}
                <div className="p-6 overflow-y-auto flex-1">
                    {saving && (
                        <div className="absolute inset-0 bg-white/80 backdrop-blur-[2px] z-20 flex flex-col items-center justify-center">
                            <Loader className="w-8 h-8 text-emerald-500 animate-spin mb-4" />
                            <p className="font-bold text-gray-700">自動処理を実行中...</p>
                            <p className="text-xs text-gray-500 mt-2">
                                {step === 1 && "候補者データを作成中"}
                                {step === 2 && "ステータスを変更中"}
                                {step === 3 && "アカウント発行・招待処理中 (少し時間がかかります)"}
                            </p>
                        </div>
                    )}

                    <form id="direct-hire-form" onSubmit={handleSubmit} className="space-y-5">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5 border border-gray-100 p-4 rounded-2xl bg-gray-50/50">
                                <label className="text-xs font-bold text-gray-500 flex items-center gap-1.5"><User className="w-3.5 h-3.5 text-emerald-500"/> 氏名（漢字）<span className="text-red-400">*</span></label>
                                <div className="flex gap-2">
                                    <input required name="lastName" value={form.lastName} onChange={handleChange} placeholder="姓" className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500" />
                                    <input required name="firstName" value={form.firstName} onChange={handleChange} placeholder="名" className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500" />
                                </div>
                            </div>

                            <div className="space-y-1.5 border border-gray-100 p-4 rounded-2xl bg-gray-50/50">
                                <label className="text-xs font-bold text-gray-500 flex items-center gap-1.5"><User className="w-3.5 h-3.5 text-emerald-500 opacity-50"/> ローマ字（必須）<span className="text-red-400">*</span></label>
                                <div className="flex gap-2">
                                    <input required name="romanLastName" value={form.romanLastName} onChange={handleChange} placeholder="Yamada" className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500" />
                                    <input required name="romanFirstName" value={form.romanFirstName} onChange={handleChange} placeholder="Taro" className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500" />
                                </div>
                                <p className="text-[10px] text-gray-400">※Workspaceのアドレス生成に使用されます</p>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-gray-500 flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-emerald-500"/> 個人のメールアドレス<span className="text-red-400">*</span></label>
                            <input required type="email" name="email" value={form.email} onChange={handleChange} placeholder="taro.yamada@example.com" className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500" />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-gray-500 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-emerald-500"/> 電話番号</label>
                            <input type="tel" name="phone" value={form.phone} onChange={handleChange} placeholder="090-0000-0000" className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500" />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-500 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-emerald-500"/> 居住地都道府県<span className="text-red-400">*</span></label>
                                <div className="space-y-2">
                                    <select value={selectedArea} onChange={(e) => { setSelectedArea(e.target.value); setForm(prev => ({ ...prev, region: '' })) }} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white">
                                        <option value="">地方</option>
                                        {Object.keys(AREA_PREFECTURES).map(a => <option key={a} value={a}>{a}</option>)}
                                    </select>
                                    <select required name="region" value={form.region} onChange={handleChange} disabled={!selectedArea} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white disabled:bg-gray-50">
                                        <option value="">都道府県</option>
                                        {selectedArea && AREA_PREFECTURES[selectedArea]?.map(p => <option key={p} value={p}>{p}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-500 flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-emerald-500"/> 配属候補チーム<span className="text-red-400">*</span></label>
                                    <select required name="team" value={form.team} onChange={handleChange} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white">
                                        <option value="">選択してください</option>
                                        {TEAM_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-gray-500 flex items-center gap-1.5"><Search className="w-3.5 h-3.5 text-emerald-500"/> 採用媒体</label>
                                    <input name="recruiting_channel" value={form.recruiting_channel} onChange={handleChange} className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm" />
                                </div>
                            </div>
                        </div>

                    </form>
                </div>
                
                {/* フッター */}
                <div className="p-5 border-t border-gray-100 shrink-0 bg-gray-50/50 flex justify-end gap-3">
                    <button type="button" onClick={onClose} disabled={saving} className="px-5 py-2.5 rounded-xl font-bold text-gray-500 bg-white border border-gray-200 hover:bg-gray-100 transition-colors">
                        キャンセル
                    </button>
                    <button type="submit" form="direct-hire-form" disabled={saving} className="px-6 py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-200 flex items-center gap-2">
                        <Save className="w-4 h-4" /> 登録・オンボ実行
                    </button>
                </div>
            </div>
        </div>
    );
}

