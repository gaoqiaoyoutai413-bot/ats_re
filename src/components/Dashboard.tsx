"use client";

import React, { useState, useEffect } from 'react';
import { LayoutGrid, List, Plus, Search, Filter } from 'lucide-react';
import { clsx } from 'clsx';
import { KanbanBoard } from './KanbanBoard';
import { ApplicantList } from './ApplicantList';
import { api } from '@/lib/api';

export default function Dashboard() {
    const [view, setView] = useState<'list' | 'kanban'>('list');
    const [applicants, setApplicants] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const data = await api.getApplicants();
            setApplicants(data);
        } catch (error) {
            console.error("Failed to fetch applicants:", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F8F9FB] p-8">
            <div className="max-w-7xl mx-auto">
                <header className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-[#1A1C1E]">採用管理ダッシュボード</h1>
                        <p className="text-gray-500">応募者のステータスと面接日程を管理します</p>
                    </div>
                    <div className="flex gap-3">
                        <button className="flex items-center gap-2 bg-white border border-gray-200 px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                            <Filter className="w-4 h-4" />
                            フィルター
                        </button>
                        <button className="flex items-center gap-2 bg-[#0066FF] text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-[#0052CC] transition-colors shadow-sm">
                            <Plus className="w-4 h-4" />
                            新規応募者登録
                        </button>
                    </div>
                </header>

                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                        <div className="flex bg-gray-100 p-1 rounded-lg">
                            <button
                                onClick={() => setView('list')}
                                className={clsx(
                                    "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-all",
                                    view === 'list' ? "bg-white text-[#0066FF] shadow-sm" : "text-gray-500 hover:text-gray-700"
                                )}
                            >
                                <List className="w-4 h-4" />
                                リスト表示
                            </button>
                            <button
                                onClick={() => setView('kanban')}
                                className={clsx(
                                    "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-all",
                                    view === 'kanban' ? "bg-white text-[#0066FF] shadow-sm" : "text-gray-500 hover:text-gray-700"
                                )}
                            >
                                <LayoutGrid className="w-4 h-4" />
                                カンバン表示
                            </button>
                        </div>

                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="応募者を検索..."
                                className="pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF] w-64"
                            />
                        </div>
                    </div>

                    <div className="p-6">
                        {loading ? (
                            <div className="flex justify-center items-center h-64">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0066FF]"></div>
                            </div>
                        ) : (
                            view === 'list' ? <ApplicantList applicants={applicants} /> : <KanbanBoard applicants={applicants} />
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
