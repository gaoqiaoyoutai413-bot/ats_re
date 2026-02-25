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
                    backgroundImage: 'url("/logo.png")',
                    backgroundSize: '160px auto',
                    backgroundRepeat: 'repeat',
                    transform: 'rotate(-15deg)',
                }}
            />
            {/* 背景クマパターン (疎な配置) */}
            <svg
                xmlns="http://www.w3.org/2000/svg"
                className="absolute inset-x-[-20%] inset-y-[-20%] w-[140%] h-[140%]"
                style={{ transform: 'rotate(-15deg)', opacity: opacity * 4 }}
            >
                <defs>
                    <pattern id="sparseBearPattern" patternUnits="userSpaceOnUse" width="1120" height="1120">
                        {/* ロゴ(12px/s)と全く同じ速度で動かすために、1120pxを 93.33秒 かけて移動させる */}
                        <animateTransform
                            attributeName="patternTransform"
                            type="translate"
                            from="0 0"
                            to="1120 1120"
                            dur="93.33s"
                            repeatCount="indefinite"
                        />
                        {/* 1120pxは160の倍数、7x7のグリッド。いくつかランダムな枠に配置 */}
                        <image href="/bear.png" x="160" y="320" width="160" height="160" />
                        <image href="/bear.png" x="800" y="160" width="160" height="160" />
                        <image href="/bear.png" x="480" y="800" width="160" height="160" />
                        <image href="/bear.png" x="960" y="640" width="160" height="160" />
                    </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#sparseBearPattern)" />
            </svg>
        </div>
    );
}
