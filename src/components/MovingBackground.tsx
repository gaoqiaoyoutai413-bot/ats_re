"use client";

import React from 'react';

export default function MovingBackground({ opacity = 0.04 }: { opacity?: number }) {
    return (
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden mix-blend-overlay">
            {/* 背景ロゴパターン */}
            <div
                className="absolute inset-x-[-20%] inset-y-[-20%] w-[140%] h-[140%] grayscale brightness-200 animate-move-bg"
                style={{
                    opacity: opacity * 2.5,
                    backgroundImage: 'url("/brand-mark.svg")',
                    backgroundSize: '160px auto',
                    backgroundRepeat: 'repeat',
                    transform: 'rotate(-15deg)',
                }}
            />
        </div>
    );
}
