"use client";

import React from 'react';
import { Mail, Calendar, Video, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';

export function ApplicantList({ applicants }: { applicants: any[] }) {
    const getStatusStyle = (status: string) => {
        switch (status) {
            case 'Offer': return 'bg-green-100 text-green-700';
            case 'Rejected': return 'bg-red-100 text-red-700';
            case 'Interview': return 'bg-yellow-100 text-yellow-700';
            default: return 'bg-blue-100 text-blue-700';
        }
    };

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="text-gray-400 text-xs font-medium border-b border-gray-100">
                        <th className="pb-4 pl-4 font-semibold uppercase tracking-wider">候補者</th>
                        <th className="pb-4 font-semibold uppercase tracking-wider">ステータス</th>
                        <th className="pb-4 font-semibold uppercase tracking-wider">面接官</th>
                        <th className="pb-4 font-semibold uppercase tracking-wider">次回面接予定</th>
                        <th className="pb-4 font-semibold uppercase tracking-wider">アクション</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                    {applicants.map((applicant) => (
                        <tr key={applicant.id} className="group hover:bg-gray-50/50 transition-colors">
                            <td className="py-4 pl-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0066FF] to-[#0052CC] flex items-center justify-center text-white font-medium shadow-sm">
                                        {applicant.name.charAt(0)}
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-semibold text-gray-900">{applicant.name}</h4>
                                        <div className="flex items-center gap-1 text-xs text-gray-500 mt-0.5">
                                            <Mail className="w-3 h-3" />
                                            {applicant.email}
                                        </div>
                                    </div>
                                </div>
                            </td>
                            <td className="py-4">
                                <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${getStatusStyle(applicant.status)}`}>
                                    {applicant.status}
                                </span>
                            </td>
                            <td className="py-4">
                                <span className="text-sm text-gray-600 font-medium">
                                    {applicant.assignee_email || '-'}
                                </span>
                            </td>
                            <td className="py-4">
                                {applicant.interview_date ? (
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2 text-xs text-gray-700 font-medium">
                                            <Calendar className="w-3 h-3 text-[#0066FF]" />
                                            {format(new Date(applicant.interview_date), 'yyyy/MM/dd HH:mm', { locale: ja })}
                                        </div>
                                        {applicant.meet_url && (
                                            <a
                                                href={applicant.meet_url}
                                                target="_blank"
                                                className="flex items-center gap-2 text-[10px] text-[#0066FF] hover:underline"
                                            >
                                                <Video className="w-3 h-3" />
                                                Google Meet
                                            </a>
                                        )}
                                    </div>
                                ) : (
                                    <span className="text-xs text-gray-400">未設定</span>
                                )}
                            </td>
                            <td className="py-4">
                                <button className="p-2 text-gray-400 hover:text-[#0066FF] hover:bg-blue-50 rounded-lg transition-all group-hover:translate-x-1">
                                    <ChevronRight className="w-5 h-5" />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
