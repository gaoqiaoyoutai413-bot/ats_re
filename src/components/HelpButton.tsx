"use client";

import React, { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

export function HelpButton({ title, steps }: { title: string; steps: string[] }) {
    const [show, setShow] = useState(false);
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
                                {title}
                            </h3>
                            <button onClick={() => setShow(false)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
                                <X className="w-4 h-4 text-gray-400" />
                            </button>
                        </div>
                        <ol className="space-y-2 pl-1">
                            {steps.map((step, i) => (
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
