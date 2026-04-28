import { NextRequest, NextResponse } from 'next/server';

const GAS_URL = process.env.NEXT_PUBLIC_GAS_API_URL;

const DEMO_STATUSES = [
    '1次面接調整中',
    '1次面接待ち',
    '最終面接調整中',
    '最終面接待ち',
    '最終合格',
    '社員情報登録中',
    '研修開始待ち',
    '研修中',
    '常駐前',
    '1次不合格',
    '最終不合格',
    '1次前連絡不能',
    '最終前連絡不能',
];

const DEMO_CHANNELS = ['Wantedly', 'ゼロワン', 'リファラル', 'Indeed', 'X', 'Instagram', '大学紹介'];
const DEMO_REGIONS = ['東京都', '神奈川県', '大阪府', '福岡県', '北海道', '宮城県', '愛知県', '京都府', '広島県', '沖縄県'];
const DEMO_ATTRIBUTES = ['コア層', '育成層', '即戦力層', 'ライト層'];
const DEMO_TEAMS = ['チームA', 'チームB', 'チームC', 'チームD', 'チームE'];
const DEMO_NAMES = [
    '佐藤 蓮', '鈴木 陽菜', '高橋 湊', '田中 美咲', '伊藤 大和',
    '渡辺 結衣', '山本 蒼', '中村 葵', '小林 悠真', '加藤 凛',
    '吉田 陸', '山田 心春', '佐々木 樹', '山口 紗良', '松本 翔',
    '井上 芽依', '木村 陽翔', '林 詩織', '清水 朝陽', '斎藤 優奈',
];

function isDemoGasUrl(url: string | undefined) {
    return !url || url.includes('YOUR_DEPLOYMENT_ID') || url.includes('REPLACE_ME');
}

function monthKey(date: Date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function buildDemoApplicants() {
    const base = new Date();
    base.setHours(10, 0, 0, 0);

    return Array.from({ length: 50 }, (_, i) => {
        const created = new Date(base);
        created.setDate(base.getDate() - i);

        const interview = new Date(created);
        interview.setDate(created.getDate() + 3 + (i % 9));
        interview.setHours(10 + (i % 8), i % 2 === 0 ? 0 : 30, 0, 0);

        const finalInterview = new Date(interview);
        finalInterview.setDate(interview.getDate() + 7 + (i % 5));
        finalInterview.setHours(11 + (i % 7), i % 2 === 0 ? 30 : 0, 0, 0);

        const status = DEMO_STATUSES[i % DEMO_STATUSES.length];
        const hasFirstInterview = !['1次面接調整中', '1次前連絡不能'].includes(status);
        const hasFinalInterview = ['最終面接待ち', '最終合格', '最終不合格', '最終前連絡不能', '社員情報登録中', '研修開始待ち', '研修中', '常駐前'].includes(status);
        const attrs = [DEMO_ATTRIBUTES[i % DEMO_ATTRIBUTES.length]];
        if (i % 6 === 0) attrs.push(DEMO_ATTRIBUTES[(i + 1) % DEMO_ATTRIBUTES.length]);

        return {
            id: `APP-DEMO-${String(i + 1).padStart(4, '0')}`,
            created_at: created.toISOString(),
            name: DEMO_NAMES[i % DEMO_NAMES.length],
            email: `demo.applicant.${String(i + 1).padStart(2, '0')}@example.com`,
            phone: `090-${String(1000 + i).padStart(4, '0')}-${String(2000 + i).padStart(4, '0')}`,
            region: DEMO_REGIONS[i % DEMO_REGIONS.length],
            status,
            assignee_email: `interviewer${(i % 4) + 1}@example.com`,
            interview_date: hasFirstInterview ? interview.toISOString() : '',
            meet_url: hasFirstInterview ? `https://meet.google.com/demo-${i + 1}` : '',
            event_id: hasFirstInterview ? `demo-first-event-${i + 1}` : '',
            final_assignee_email: hasFinalInterview ? `final${(i % 3) + 1}@example.com` : '',
            final_interview_date: hasFinalInterview ? finalInterview.toISOString() : '',
            final_meet_url: hasFinalInterview ? `https://meet.google.com/final-demo-${i + 1}` : '',
            final_event_id: hasFinalInterview ? `demo-final-event-${i + 1}` : '',
            motivation: '成長環境を求めて主体的に挑戦している。学生団体や長期インターンで目標から逆算して行動した経験がある。',
            grit: '困難な状況でも改善案を出しながら継続した経験があり、粘り強さが見える。',
            client_aptitude: '相手の課題を聞き取り、必要な情報を整理して伝える姿勢がある。',
            intelligence_ai: '論点を分けて説明でき、AIツールの活用にも前向き。',
            vexum_fit: '変化の速い環境への適応意欲があり、チームで成果を出す志向がある。',
            motivation_score: (i % 5) + 1,
            grit_score: ((i + 1) % 5) + 1,
            client_aptitude_score: ((i + 2) % 5) + 1,
            intelligence_ai_score: ((i + 3) % 5) + 1,
            vexum_fit_score: ((i + 4) % 5) + 1,
            attributes: JSON.stringify(attrs),
            notes: i % 4 === 0 ? 'デモ用メモ: 最終面接候補。' : '',
            recruiting_channel: DEMO_CHANNELS[i % DEMO_CHANNELS.length],
            university: ['東京大学', '早稲田大学', '慶應義塾大学', '明治大学', '同志社大学'][i % 5],
            graduate_year: `${2027 + (i % 3)}年`,
            grade: ['大学2年', '大学3年', '大学4年', 'M1'][i % 4],
            assigned_team: ['最終合格', '社員情報登録中', '研修開始待ち', '研修中', '常駐前'].includes(status)
                ? DEMO_TEAMS[i % DEMO_TEAMS.length]
                : '',
        };
    });
}

function buildDemoKpiGoals() {
    const now = new Date();
    const thisMonth = monthKey(now);
    const previous = new Date(now);
    previous.setMonth(now.getMonth() - 1);

    return {
        [monthKey(previous)]: {
            '応募数': 45,
            '一次予約数': 32,
            '一次面接数': 26,
            '一次合格数': 14,
            '最終予約数': 12,
            '最終面接数': 10,
            '最終合格数': 6,
            Wantedly: 18,
            'ゼロワン': 10,
            'リファラル': 7,
        },
        [thisMonth]: {
            '応募数': 60,
            '一次予約数': 42,
            '一次面接数': 34,
            '一次合格数': 18,
            '最終予約数': 15,
            '最終面接数': 12,
            '最終合格数': 8,
            Wantedly: 22,
            'ゼロワン': 14,
            'リファラル': 10,
        },
    };
}

function demoResponse(action: string) {
    switch (action) {
        case 'get_applicants':
            return { applicants: buildDemoApplicants(), kpiGoals: buildDemoKpiGoals(), demo: true };
        case 'get_members':
            return {
                teams: DEMO_TEAMS.map((teamName, index) => ({
                    teamName,
                    leader: `リーダー${index + 1}`,
                    members: [`メンバー${index + 1}-A`, `メンバー${index + 1}-B`],
                })),
                demo: true,
            };
        case 'update_applicant':
        case 'notify_final_interview':
        case 'start_onboarding':
        case 'send_no_show_check_request':
        case 'set_kpi_goals':
            return { success: true, status: 'demo', demo: true };
        default:
            return { error: `Demo mode does not support action: ${action}`, demo: true };
    }
}

// キャッシュを一切行わず、常に最新データをGASから取得する
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        if (isDemoGasUrl(GAS_URL)) {
            return NextResponse.json(demoResponse(body.action));
        }
        const gasUrl = GAS_URL as string;

        const res = await fetch(gasUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            // GAS はリダイレクトするので follow が必要
            redirect: 'follow',
        });
        const data = await res.json();
        return NextResponse.json(data);
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}

export async function GET() {
    if (isDemoGasUrl(GAS_URL)) {
        return NextResponse.json({ status: 'ATS demo API is running', demo: true });
    }
    const gasUrl = GAS_URL as string;

    try {
        const res = await fetch(gasUrl, { redirect: 'follow' });
        const data = await res.json();
        return NextResponse.json(data);
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
