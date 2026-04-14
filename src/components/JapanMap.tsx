"use client";

import React, { useMemo, useState } from 'react';
import { ComposableMap, Geographies, Geography } from 'react-simple-maps';
import { scaleLinear } from 'd3-scale';
import { Tooltip } from 'react-tooltip';
import { MapPin } from 'lucide-react';

interface Applicant {
    id: string;
    name: string;
    status: string;
    recruiting_channel: string;
    region?: string;
    assignee_email?: string;
    final_assignee_email?: string;
    interview_date?: string;
    final_interview_date?: string;
    created_at?: string;
}

interface JapanMapProps {
    applicants: Applicant[];
}

const HIRED_STATUSES = ['最終合格', '社員情報登録中', '研修開始待ち', '研修中', '常駐前'];

const normalizePrefecture = (region: string) => {
    if (!region) return '';
    let name = region.trim();
    if (name === '東京') return '東京都';
    if (name === '京都' || name === '大阪') return name + '府';
    if (name === '北海道') return name;
    if (!name.endsWith('県') && !name.endsWith('府') && !name.endsWith('都') && !name.endsWith('北海道')) {
        name += '県';
    }
    return name;
};

export default function JapanMap({ applicants }: JapanMapProps) {
    const [tooltipContent, setTooltipContent] = useState('');

    const prefectureData = useMemo(() => {
        const counts: Record<string, Applicant[]> = {};

        // 採用ステータスの人を抽出・正規化
        applicants.forEach(app => {
            if (HIRED_STATUSES.includes(app.status)) {
                const pref = normalizePrefecture(app.region || '未設定');
                if (!counts[pref]) counts[pref] = [];
                counts[pref].push(app);
            }
        });
        return counts;
    }, [applicants]);

    // maxを計算してカラースケールを作成
    const maxCount = useMemo(() => {
        let max = 0;
        Object.values(prefectureData).forEach(list => {
            if (list.length > max) max = list.length;
        });
        return max || 1;
    }, [prefectureData]);

    const colorScale = scaleLinear<string>()
        .domain([0, maxCount])
        .range(['#EFF6FF', '#1D4ED8']); // 青いグラデーション（ Tailwind の blue-50 から blue-700 ）

    const handleMouseEnter = (geo: any) => {
        // geo.properties.nam_ja は「東京都」「北海道」などが入っている想定
        const prefName = geo.properties.nam_ja || geo.properties.name_ja || '';
        const list = prefectureData[prefName] || [];
        if (list.length > 0) {
            const names = list.map(a => a.name).join(', ');
            setTooltipContent(`
                <div class="text-left">
                    <div class="font-black text-sm mb-1">${prefName} <span class="text-xs text-blue-200">(${list.length}名)</span></div>
                    <div class="text-xs text-gray-200 max-w-[200px] break-words leading-relaxed">${names}</div>
                </div>
            `);
        } else {
            setTooltipContent(`
                <div class="text-left text-sm font-black text-gray-300">${prefName}</div>
            `);
        }
    };

    const handleMouseLeave = () => {
        setTooltipContent('');
    };

    return (
        <div className="w-full bg-white rounded-[2rem] p-6 sm:p-8 shadow-sm border border-gray-100 mb-10 relative">
            <h2 className="text-lg font-black text-gray-800 flex items-center gap-2 uppercase tracking-tight mb-6">
                <MapPin className="w-5 h-5 text-blue-500" /> 47都道府県アタック！
            </h2>
            <div className="absolute top-6 right-8 flex items-center gap-2">
                <span className="text-[10px] font-bold text-gray-400">0名</span>
                <div className="w-24 h-2 rounded-full bg-gradient-to-r from-blue-50 to-blue-700"></div>
                <span className="text-[10px] font-bold text-gray-400">{maxCount}名</span>
            </div>
            
            <div className="w-full h-[600px] sm:h-[700px] mx-auto relative pt-4 overflow-hidden rounded-2xl bg-blue-50/20">
                {/* 本土マップ */}
                <ComposableMap
                    projection="geoMercator"
                    projectionConfig={{
                        center: [138.5, 38.0],
                        scale: 2600
                    }}
                    width={800}
                    height={800}
                    style={{ width: "100%", height: "100%", position: "absolute", top: 0, left: 0 }}
                    data-tip=""
                >
                    <Geographies geography="/japan.topojson">
                        {({ geographies }) =>
                            geographies
                                .filter(geo => (geo.properties.nam_ja || geo.properties.name_ja) !== '沖縄県')
                                .map(geo => {
                                    const prefName = geo.properties.nam_ja || geo.properties.name_ja || '';
                                    const d = prefectureData[prefName] || [];
                                    const fill = d.length > 0 ? colorScale(d.length) : "#F8FAFC";
                                    
                                    return (
                                        <Geography
                                            key={geo.rsmKey}
                                            geography={geo}
                                            onMouseEnter={() => handleMouseEnter(geo)}
                                            onMouseLeave={handleMouseLeave}
                                            fill={fill}
                                            stroke="#CBD5E1"
                                            strokeWidth={0.5}
                                            style={{
                                                default: { outline: "none" },
                                                hover: { fill: "#3B82F6", outline: "none", cursor: "pointer", stroke: "#fff", strokeWidth: 1.5, transition: 'all 0.2s' },
                                                pressed: { outline: "none" }
                                            }}
                                            data-tooltip-id="pref-tooltip"
                                        />
                                    );
                                })
                        }
                    </Geographies>
                </ComposableMap>

                {/* 沖縄マップ（左上配置） */}
                <div className="absolute top-4 left-4 w-48 h-48 bg-white/80 backdrop-blur-sm border-2 border-gray-100 rounded-2xl shadow-sm z-10 overflow-hidden">
                    <p className="absolute top-2 left-3 text-[10px] font-black text-gray-400 z-20">沖縄県</p>
                    <ComposableMap
                        projection="geoMercator"
                        projectionConfig={{
                            center: [127.8, 26.5],
                            scale: 3000
                        }}
                        width={200}
                        height={200}
                        style={{ width: "100%", height: "100%" }}
                        data-tip=""
                    >
                        <Geographies geography="/japan.topojson">
                            {({ geographies }) =>
                                geographies
                                    .filter(geo => (geo.properties.nam_ja || geo.properties.name_ja) === '沖縄県')
                                    .map(geo => {
                                        const prefName = geo.properties.nam_ja || geo.properties.name_ja || '';
                                        const d = prefectureData[prefName] || [];
                                        const fill = d.length > 0 ? colorScale(d.length) : "#F8FAFC";
                                        
                                        return (
                                            <Geography
                                                key={geo.rsmKey}
                                                geography={geo}
                                                onMouseEnter={() => handleMouseEnter(geo)}
                                                onMouseLeave={handleMouseLeave}
                                                fill={fill}
                                                stroke="#CBD5E1"
                                                strokeWidth={0.5}
                                                style={{
                                                    default: { outline: "none" },
                                                    hover: { fill: "#3B82F6", outline: "none", cursor: "pointer", stroke: "#fff", strokeWidth: 1.5, transition: 'all 0.2s' },
                                                    pressed: { outline: "none" }
                                                }}
                                                data-tooltip-id="pref-tooltip"
                                            />
                                        );
                                    })
                            }
                        </Geographies>
                    </ComposableMap>
                </div>

                <Tooltip 
                    id="pref-tooltip" 
                    html={tooltipContent}
                    className="!bg-black/90 !rounded-xl !p-3 !shadow-xl !opacity-100 z-50 backdrop-blur-sm"
                    place="top"
                    float={true}
                />
            </div>
        </div>
    );
}
