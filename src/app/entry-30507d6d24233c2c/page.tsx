"use client";

import React, { useState } from 'react';
import { Send, CheckCircle2, User, Mail, Phone, MapPin, ChevronRight, Search } from 'lucide-react';

export default function ApplicationForm() {
    const [step, setStep] = useState<'form' | 'sending' | 'done' | 'error'>('form');
    const [errorMsg, setErrorMsg] = useState('');
    const [applicantId, setApplicantId] = useState('');
    const [form, setForm] = useState({
        lastName: '',
        firstName: '',
        romanLastName: '',
        romanFirstName: '',
        email: '',
        phone: '',
        region: '',
        recruiting_channel: '',
        referrer_name: '',
    });

    const isReferral = form.recruiting_channel === 'リファラル';

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setForm((prev) => {
            const next = { ...prev, [name]: value };
            if (name === 'recruiting_channel' && value !== 'リファラル') {
                next.referrer_name = '';
            }
            return next;
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setStep('sending');

        try {
            const res = await fetch('/api/gas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_applicant',
                    applicant: {
                        name: `${form.lastName} ${form.firstName}`.trim(),
                        roman_alphabet: [form.romanLastName, form.romanFirstName]
                            .map(s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase())
                            .join(' ')
                            .trim(),
                        email: form.email,
                        phone: form.phone,
                        region: form.region,
                        recruiting_channel: form.recruiting_channel,
                        referrer_name: form.referrer_name,
                        assignee_email: '',
                    },
                }),
            });
            const data = await res.json();
            if (data?.error) throw new Error(data.error);
            setApplicantId(data.id ?? '');
            setStep('done');
        } catch (err: any) {
            setErrorMsg(err.message || '送信に失敗しました。');
            setStep('error');
        }
    };

    // ─── 送信完了画面 ────────────────────────────────────────
    if (step === 'done') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-[#0066FF] via-[#0044CC] to-[#003399] flex items-center justify-center p-6">
                <div className="bg-white rounded-3xl shadow-2xl p-10 max-w-md w-full text-center">
                    <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <CheckCircle2 className="w-10 h-10 text-green-500" />
                    </div>
                    <h2 className="text-2xl font-extrabold text-gray-900 mb-3">登録が完了しました！</h2>
                    <p className="text-gray-500 text-sm leading-relaxed mb-6">
                        ご登録内容を受け付けました。<br />
                        次のステップとして、面接日程を選択してください。
                    </p>
                    <div className="bg-gray-50 rounded-2xl p-4 text-left text-sm text-gray-600 space-y-1 mb-6">
                        <p><span className="font-semibold">お名前:</span> {form.lastName} {form.firstName}</p>
                        <p><span className="font-semibold">ローマ字:</span> {form.romanLastName} {form.romanFirstName}</p>
                        <p><span className="font-semibold">メール:</span> {form.email}</p>
                        <p><span className="font-semibold">地域:</span> {form.region}</p>
                        <p><span className="font-semibold">媒体:</span> {isReferral ? 'リファラル(紹介)' : form.recruiting_channel}</p>
                        {isReferral && form.referrer_name && (
                            <p><span className="font-semibold">紹介者:</span> {form.referrer_name}</p>
                        )}
                    </div>
                    {/* 日程調整リンク */}
                    <a
                        href={`/schedule?applicant_id=${applicantId}&name=${encodeURIComponent(`${form.lastName} ${form.firstName}`)}&email=${encodeURIComponent(form.email)}`}
                        className="flex items-center justify-center gap-2 w-full bg-blue-600 text-white py-4 rounded-2xl font-bold text-sm hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200 mb-3"
                    >
                        📅 面接日程を選ぶ →
                    </a>
                    <p className="text-xs text-gray-400">希望のお日時をカレンダーから選択できます</p>
                </div>
            </div>
        );
    }

    // ─── エラー画面 ──────────────────────────────────────────
    if (step === 'error') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-[#0066FF] via-[#0044CC] to-[#003399] flex items-center justify-center p-6">
                <div className="bg-white rounded-3xl shadow-2xl p-10 max-w-md w-full text-center">
                    <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <span className="text-4xl">⚠️</span>
                    </div>
                    <h2 className="text-xl font-extrabold text-gray-900 mb-3">送信に失敗しました</h2>
                    <p className="text-red-500 text-sm mb-6">{errorMsg}</p>
                    <button
                        onClick={() => setStep('form')}
                        className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors"
                    >
                        もう一度試す
                    </button>
                </div>
            </div>
        );
    }

    // ─── 応募フォーム ────────────────────────────────────────
    return (
        <div className="min-h-screen bg-gradient-to-br from-[#0066FF] via-[#0044CC] to-[#003399] relative overflow-hidden">


            <div className="relative z-10">
                {/* ヘッダー */}
                <header className="pt-16 pb-12 px-6 text-center text-white">
                    <div className="flex justify-center mb-10">
                        <div className="bg-white p-5 rounded-[2rem] shadow-2xl shadow-blue-900/40">
                            <img src="/logo.png" alt="VEXUM Logo" className="h-16 w-auto" />
                        </div>
                    </div>
                    <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-1.5 rounded-full text-sm font-medium mb-6 border border-white/20">
                        インターンシップ採用フォーム
                    </div>
                    <h1 className="text-3xl md:text-5xl font-black mb-4 leading-tight tracking-tight">
                        Kickstart Your Career
                    </h1>
                    <p className="text-blue-100 text-sm md:text-base max-w-md mx-auto leading-relaxed font-medium">
                        「すべての人に、挑戦の自由を。」<br />
                        VEXUMで、新しい未来を一緒に創りませんか？
                    </p>
                </header>

                {/* フォームカード */}
                <div className="max-w-lg mx-auto px-4 pb-16">
                    <div className="bg-white rounded-3xl shadow-2xl shadow-blue-900/30 overflow-hidden">
                        {/* プログレスバー装飾 */}
                        <div className="h-1 bg-gradient-to-r from-blue-400 to-cyan-400" />

                        <form onSubmit={handleSubmit} className="p-8 space-y-5">

                            {/* お名前（漢字） */}
                            <div className="space-y-1.5">
                                <label className="flex items-center gap-1.5 text-xs font-bold text-gray-500">
                                    <User className="w-3.5 h-3.5 text-blue-400" /> お名前（漢字） <span className="text-red-400">*</span>
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    <input
                                        type="text"
                                        name="lastName"
                                        required
                                        placeholder="姓"
                                        value={form.lastName}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder-gray-300"
                                    />
                                    <input
                                        type="text"
                                        name="firstName"
                                        required
                                        placeholder="名"
                                        value={form.firstName}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder-gray-300"
                                    />
                                </div>
                            </div>

                            {/* お名前（ローマ字） */}
                            <div className="space-y-1.5">
                                <label className="flex items-center gap-1.5 text-xs font-bold text-gray-500">
                                    <User className="w-3.5 h-3.5 text-blue-400 opacity-50" /> お名前（ローマ字） <span className="text-red-400">*</span>
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    <input
                                        type="text"
                                        name="romanLastName"
                                        required
                                        placeholder="Yamada"
                                        value={form.romanLastName}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder-gray-300"
                                    />
                                    <input
                                        type="text"
                                        name="romanFirstName"
                                        required
                                        placeholder="Taro"
                                        value={form.romanFirstName}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder-gray-300"
                                    />
                                </div>
                            </div>

                            {/* メールアドレス */}
                            <div className="space-y-1.5">
                                <label className="flex items-center gap-1.5 text-xs font-bold text-gray-500">
                                    <Mail className="w-3.5 h-3.5 text-blue-400" /> メールアドレス <span className="text-red-400">*</span>
                                </label>
                                <input
                                    type="email"
                                    name="email"
                                    required
                                    placeholder="taro.yamada@example.com"
                                    value={form.email}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder-gray-300"
                                />
                            </div>

                            {/* 電話番号 */}
                            <div className="space-y-1.5">
                                <label className="flex items-center gap-1.5 text-xs font-bold text-gray-500">
                                    <Phone className="w-3.5 h-3.5 text-blue-400" /> 電話番号
                                </label>
                                <input
                                    type="tel"
                                    name="phone"
                                    placeholder="090-0000-0000"
                                    value={form.phone}
                                    onChange={handleChange}
                                    className="w-full px-4 py-3.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder-gray-300"
                                />
                            </div>

                            {/* 地域 */}
                            <div className="space-y-1.5">
                                <label className="flex items-center gap-1.5 text-xs font-bold text-gray-500">
                                    <MapPin className="w-3.5 h-3.5 text-blue-400" /> お住まいの地域 <span className="text-red-400">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        name="region"
                                        required
                                        value={form.region}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all appearance-none bg-white"
                                    >
                                        <option value="">選択してください</option>
                                        <option>北海道</option>
                                        <option>東北（青森・岩手・宮城・秋田・山形・福島）</option>
                                        <option>関東（東京・神奈川・埼玉・千葉・茨城・栃木・群馬）</option>
                                        <option>中部（新潟・富山・石川・福井・山梨・長野・岐阜・静岡・愛知）</option>
                                        <option>近畿（三重・滋賀・京都・大阪・兵庫・奈良・和歌山）</option>
                                        <option>中国（鳥取・島根・岡山・広島・山口）</option>
                                        <option>四国（徳島・香川・愛媛・高知）</option>
                                        <option>九州・沖縄（福岡・佐賀・長崎・熊本・大分・宮崎・鹿児島・沖縄）</option>
                                        <option>海外</option>
                                    </select>
                                    <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 rotate-90 w-4 h-4 text-gray-400 pointer-events-none" />
                                </div>
                            </div>

                            {/* 採用媒体 */}
                            <div className="space-y-1.5">
                                <label className="flex items-center gap-1.5 text-xs font-bold text-gray-500">
                                    <Search className="w-3.5 h-3.5 text-blue-400" /> 応募媒体 <span className="text-red-400">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        name="recruiting_channel"
                                        required
                                        value={form.recruiting_channel}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all appearance-none bg-white"
                                    >
                                        <option value="">選択してください</option>
                                        <option>ゼロワン</option>
                                        <option>インフラ</option>
                                        <option>インフラ(スカウト)</option>
                                        <option>Wantedly</option>
                                        <option>Wantedly(スカウト)</option>
                                        <option value="リファラル">リファラル(紹介)</option>
                                        <option>キャリタスUC</option>
                                        <option>CheerCareer</option>
                                        <option>ユアターン</option>
                                        <option>ハローワーク</option>
                                        <option>HP</option>
                                        <option>その他（SNSなど）</option>
                                    </select>
                                    <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 rotate-90 w-4 h-4 text-gray-400 pointer-events-none" />
                                </div>
                            </div>

                            {isReferral && (
                                <div className="space-y-1.5">
                                    <label className="flex items-center gap-1.5 text-xs font-bold text-gray-500">
                                        <User className="w-3.5 h-3.5 text-blue-400" /> 紹介者のお名前 <span className="text-red-400">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        name="referrer_name"
                                        required={isReferral}
                                        placeholder="例: 山田 太郎"
                                        value={form.referrer_name}
                                        onChange={handleChange}
                                        className="w-full px-4 py-3.5 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder-gray-300"
                                    />
                                </div>
                            )}

                            {/* 送信ボタン */}
                            <button
                                type="submit"
                                disabled={step === 'sending'}
                                className="w-full bg-gradient-to-r from-blue-600 to-blue-500 text-white py-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:from-blue-700 hover:to-blue-600 transition-all shadow-lg shadow-blue-200 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {step === 'sending' ? (
                                    <>
                                        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                                        </svg>
                                        送信中...
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-4 h-4" />
                                        応募する
                                    </>
                                )}
                            </button>

                            <p className="text-center text-xs text-gray-400 leading-relaxed">
                                ご入力いただいた個人情報は、採用管理のみに使用します。<br />
                                第三者への提供は一切行いません。
                            </p>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
