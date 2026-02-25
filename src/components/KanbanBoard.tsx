"use client";

import React from 'react';
import { MoreHorizontal, Calendar, Mail } from 'lucide-react';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';

const STAGES = ['New', 'Screening', 'Interview', 'Offer', 'Rejected'];

export function KanbanBoard({ applicants }: { applicants: any[] }) {
    const getStageColor = (stage: string) => {
        switch (stage) {
            case 'New': return 'bg-blue-50 text-blue-600 border-blue-100';
            case 'Screening': return 'bg-purple-50 text-purple-600 border-purple-100';
            case 'Interview': return 'bg-yellow-50 text-yellow-600 border-yellow-100';
            case 'Offer': return 'bg-green-50 text-green-600 border-green-100';
            case 'Rejected': return 'bg-red-50 text-red-600 border-red-100';
            default: return 'bg-gray-50 text-gray-600 border-gray-100';
        }
    };

    return (
        <div className="flex gap-6 overflow-x-auto pb-4">
            {STAGES.map((stage) => (
                <div key={stage} className="flex-shrink-0 w-80">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-gray-700">{stage}</h3>
                            <span className="bg-gray-100 text-gray-500 text-xs px-2 py-0.5 rounded-full">
                                {applicants.filter(a => a.status === stage).length}
                            </span>
                        </div>
                        <button className="text-gray-400 hover:text-gray-600">
                            <MoreHorizontal className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="flex flex-col gap-3">
                        {applicants.filter(a => a.status === stage).map((applicant) => (
                            <div
                                key={applicant.id}
                                className="bg-white border border-gray-100 p-4 rounded-xl shadow-sm hover:shadow-md transition-shadow cursor-pointer group"
                            >
                                <div className="flex justify-between items-start mb-3">
                                    <h4 className="font-medium text-gray-900 group-hover:text-[#0066FF] transition-colors">{applicant.name}</h4>
                                    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${getStageColor(applicant.status)}`}>
                                        {applicant.status}
                                    </span>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 text-xs text-gray-500">
                                        <Mail className="w-3 h-3" />
                                        <span className="truncate">{applicant.email}</span>
                                    </div>
                                    {applicant.interview_date && (
                                        <div className="flex items-center gap-2 text-xs text-[#0066FF] bg-blue-50 p-2 rounded-md">
                                            <Calendar className="w-3 h-3" />
                                            <span>{format(new Date(applicant.interview_date), 'MM/dd HH:mm', { locale: ja })}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="mt-4 pt-4 border-t border-gray-50 flex justify-between items-center">
                                    <div className="flex -space-x-2">
                                        <div className="w-6 h-6 rounded-full bg-gray-200 border-2 border-white flex items-center justify-center text-[10px] text-gray-600">
                                            {applicant.assignee_email?.charAt(0).toUpperCase() || '?'}
                                        </div>
                                    </div>
                                    <span className="text-[10px] text-gray-400">ID: {applicant.id}</span>
                                </div>
                            </div>
                        ))}

                        {applicants.filter(a => a.status === stage).length === 0 && (
                            <div className="border-2 border-dashed border-gray-100 rounded-xl p-8 flex flex-center justify-center">
                                <p className="text-gray-300 text-xs text-center font-medium">候補者はいません</p>
                            </div>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}
