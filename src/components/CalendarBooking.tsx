"use client";

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { format, addDays, startOfDay, endOfDay, isSameDay } from 'date-fns';
import { ja } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';

export function CalendarBooking({ applicant, assigneeEmail }: { applicant: any, assigneeEmail: string }) {
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [busySlots, setBusySlots] = useState<any[]>([]);
    const [availableSlots, setAvailableSlots] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchSlots();
    }, [selectedDate, assigneeEmail]);

    const fetchSlots = async () => {
        setLoading(true);
        try {
            const timeMin = startOfDay(selectedDate).toISOString();
            const timeMax = endOfDay(addDays(selectedDate, 7)).toISOString();
            const busy = await api.getSlots(timeMin, timeMax);
            setBusySlots(busy);
            generateAvailability(busy);
        } catch (error) {
            console.error("Failed to fetch slots:", error);
        } finally {
            setLoading(false);
        }
    };

    const generateAvailability = (busy: any[]) => {
        // Generate slots from 10:00 to 18:00 every hour
        const slots = [];
        const day = startOfDay(selectedDate);
        for (let h = 10; h < 18; h++) {
            const slotStart = new Date(day);
            slotStart.setHours(h, 0, 0, 0);
            const slotEnd = new Date(slotStart);
            slotEnd.setHours(h + 1, 0, 0, 0);

            // Check if slot overlaps with any busy slot
            const isBusy = busy.some(b => {
                const bStart = new Date(b.start);
                const bEnd = new Date(b.end);
                return (slotStart < bEnd && slotEnd > bStart);
            });

            if (!isBusy) {
                slots.push(slotStart.toISOString());
            }
        }
        setAvailableSlots(slots);
    };

    const handleBook = async (slot: string) => {
        if (!confirm('この時間で予約しますか？')) return;

        const startTime = slot;
        const endTime = new Date(new Date(slot).getTime() + 60 * 60 * 1000).toISOString();

        try {
            await api.bookEvent(applicant.id, assigneeEmail, startTime, endTime, applicant);
            alert('予約が完了しました！');
            window.location.reload();
        } catch (error) {
            alert('予約に失敗しました: ' + error);
        }
    };

    return (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h3 className="text-lg font-bold text-gray-900">面接日程の調整</h3>
                    <p className="text-sm text-gray-500">{assigneeEmail} さんの空き時間</p>
                </div>
                <div className="flex gap-2">
                    <button className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50">
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50">
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            </div>

            <div className="mb-6">
                <span className="text-sm font-semibold text-gray-700">
                    {format(selectedDate, 'yyyy年 MMMM do (eeee)', { locale: ja })}
                </span>
            </div>

            {loading ? (
                <div className="grid grid-cols-3 gap-3 animate-pulse">
                    {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="h-10 bg-gray-100 rounded-lg"></div>)}
                </div>
            ) : (
                <div className="grid grid-cols-3 gap-3">
                    {availableSlots.length > 0 ? (
                        availableSlots.map(slot => (
                            <button
                                key={slot}
                                onClick={() => handleBook(slot)}
                                className="flex items-center justify-center gap-2 py-3 bg-white border border-blue-100 text-blue-600 rounded-xl hover:bg-blue-50 transition-all font-medium text-sm group"
                            >
                                <Clock className="w-3 h-3 group-hover:scale-110 transition-transform" />
                                {format(new Date(slot), 'HH:mm')}
                            </button>
                        ))
                    ) : (
                        <div className="col-span-3 py-10 text-center text-gray-400 text-sm italic">
                            空き時間がありません。別の日程を選択してください。
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
