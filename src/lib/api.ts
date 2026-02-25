/**
 * GAS API クライアント
 * - ブラウザ → Next.js /api/gas (サーバーサイドプロキシ) → GAS
 * - これによりCORSエラーを完全に回避します
 */

// フロントエンドからは常に /api/gas を経由する
const API_ENDPOINT = '/api/gas';

async function callGas(action: string, params: Record<string, unknown> = {}) {
    const res = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...params }),
    });

    if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error || 'API エラー');
    }

    const data = await res.json();
    if (data?.error) throw new Error(data.error);
    return data;
}

export const api = {
    /** 応募者一覧を取得 */
    getApplicants: () => callGas('get_applicants'),

    /** スタッフ一覧を取得 */
    getStaff: () => callGas('get_staff'),

    /** 応募者を新規作成 */
    createApplicant: (applicant: {
        name: string;
        email: string;
        assignee_email?: string;
    }) => callGas('create_applicant', { applicant }),

    /** 面接官の空き時間を取得 */
    getSlots: (timeMin: string, timeMax: string) =>
        callGas('get_slots', { timeMin, timeMax }),

    /** カレンダーにイベントを作成（Google Meet URL付き） */
    bookEvent: (
        applicant_id: string,
        assignee_email: string,
        startTime: string,
        endTime: string,
        applicant_info: { name: string; email: string }
    ) => callGas('book_event', { applicant_id, assignee_email, startTime, endTime, applicant_info }),

    /** ステータスと評価を更新 */
    updateStatus: (
        applicant_id: string,
        status: string,
        evaluation?: { strength?: string; concern?: string }
    ) => callGas('update_applicant_status', { applicant_id, status, evaluation }),

    /** オンボーディング開始（招待を送信） */
    startOnboarding: (applicant_id: string) => callGas('start_onboarding', { applicant_id }),
};
