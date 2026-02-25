"use client";

import React, { useState } from 'react';
import { X, Star, AlertCircle, CheckCircle2, Save } from 'lucide-react';
import { api } from '@/lib/api';
import { CalendarBooking } from './CalendarBooking';

export function ApplicantDrawer({ applicant, onClose, onUpdate }: { applicant: any, onClose: () => void, onUpdate: () => void }) {
    const [status, setStatus] = useState(applicant.status);
    const [strength, setStrength] = useState('');
    const [concern, setConcern] = useState('');
    const [activeTab, setActiveTab] = useState<'info' | 'schedule'>('info');

    const handleUpdate = async () => {
        try {
            await api.updateStatus(applicant.id, status, { strength, concern });
            onUpdate();
            onClose();
        } catch (error) {
            alert('更新に失敗しました');
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/20 backdrop-blur-sm">
            <div className="w-[500px] bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
                <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                    <h2 className="text-xl font-bold text-gray-900 border-l-4 border-[#0066FF] pl-3">応募者詳細</h2>
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                        <X className="w-5 h-5 text-gray-500" />
                    </button>
                </div>

                <div className="flex border-b border-gray-100">
                    <button
                        onClick={() => setActiveTab('info')}
                        className={`flex-1 py-4 text-sm font-medium transition-colors ${activeTab === 'info' ? 'text-[#0066FF] border-b-2 border-[#0066FF]' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        基本情報・評価
                    </button>
                    <button
                        onClick={() => setActiveTab('schedule')}
                        className={`flex-1 py-4 text-sm font-medium transition-colors ${activeTab === 'schedule' ? 'text-[#0066FF] border-b-2 border-[#0066FF]' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        日程調整
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                    {activeTab === 'info' ? (
                        <div className="space-y-8">
                            <section>
                                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">プロフィール</h3>
                                <div className="bg-gray-50 rounded-2xl p-4 flex gap-4">
                                    <div className="w-16 h-16 rounded-2xl bg-[#0066FF] flex items-center justify-center text-2xl text-white font-bold">
                                        {applicant.name.charAt(0)}
                                    </div>
                                    <div>
                                        <p className="text-lg font-bold text-gray-900">{applicant.name}</p>
                                        <p className="text-sm text-gray-500">{applicant.email}</p>
                                        <div className="mt-2 text-[10px] text-[#0066FF] font-bold bg-blue-50 px-2 py-0.5 rounded-full inline-block">
                                            ID: {applicant.id}
                                        </div>
                                    </div>
                                </div>
                            </section>

                            <section>
                                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">ステータス変更</h3>
                                <select
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value)}
                                    className="w-full p-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#0066FF]/20 outline-none"
                                >
                                    <option value="New">New</option>
                                    <option value="Screening">Screening</option>
                                    <option value="Interview">Interview</option>
                                    <option value="Offer">Offer</option>
                                    <option value="Rejected">Rejected</option>
                                </select>
                            </section>

                            <section className="space-y-4">
                                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">面接評価</h3>
                                <div className="space-y-4">
                                    <div className="relative">
                                        <label className="text-[11px] font-bold text-gray-500 mb-1.5 block flex items-center gap-1">
                                            <Star className="w-3 h-3 text-yellow-400" /> 強み
                                        </label>
                                        <textarea
                                            placeholder="候補者の優れた点..."
                                            className="w-full p-4 bg-gray-50 border-none rounded-2xl text-sm h-24 resize-none focus:ring-2 focus:ring-green-500/20 outline-none transition-all"
                                            value={strength}
                                            onChange={(e) => setStrength(e.target.value)}
                                        />
                                    </div>
                                    <div className="relative">
                                        <label className="text-[11px] font-bold text-gray-500 mb-1.5 block flex items-center gap-1">
                                            <AlertCircle className="w-3 h-3 text-red-400" /> 懸念点 / 不足点
                                        </label>
                                        <textarea
                                            placeholder="注意が必要な点..."
                                            className="w-full p-4 bg-gray-50 border-none rounded-2xl text-sm h-24 resize-none focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
                                            value={concern}
                                            onChange={(e) => setConcern(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </section>
                        </div>
                    ) : (
                        <CalendarBooking applicant={applicant} assigneeEmail={applicant.assignee_email || 'test@example.com'} />
                    )}
                </div>

                <div className="p-6 border-t border-gray-100 bg-gray-50/50">
                    <button
                        onClick={handleUpdate}
                        className="w-full bg-[#1A1C1E] text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-black transition-all shadow-lg active:scale-[0.98]"
                    >
                        <Save className="w-5 h-5" />
                        情報を保存する
                    </button>
                </div>
            </div>
        </div>
    );
}
