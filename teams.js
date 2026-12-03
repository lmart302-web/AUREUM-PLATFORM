
/* ========================================
   AUREUM PLATFORM
   팀 구성 · 데이터 검증 (모든 저장소가 함께 사용)
======================================== */

export const GROUPS = [
    { id: 1, name: "1반" },
    { id: 2, name: "2반" },
    { id: 3, name: "3반" },
    { id: 4, name: "4반" },
    { id: 5, name: "5반" }
];

/* color: 팀을 구분하는 색
   ※ id를 바꾸거나 팀을 추가하면 firestore.rules 의 팀 목록도 같이 고쳐야 합니다. */
export const TEAMS = [
    { id: "peace",     name: "평화팀",     group: 1, color: "#4a7de0" },
    { id: "love",      name: "사랑팀",     group: 1, color: "#e0638f" },
    { id: "ho",        name: "호!팀",      group: 2, color: "#2e9d78" },
    { id: "universe",  name: "우주팀",     group: 2, color: "#6b5bd2" },
    { id: "donggwang", name: "동광팀",     group: 3, color: "#e08a2e" },
    { id: "earth",     name: "지구팀",     group: 3, color: "#9a7b4f" },
    { id: "butterfly", name: "나비팀",     group: 3, color: "#38a8c9" },
    { id: "cosmos",    name: "코스모스팀", group: 4, color: "#c24fb5" },
    { id: "sunflower", name: "해바라기팀", group: 4, color: "#d4a615" },
    { id: "liang",     name: "리앙팀",     group: 5, color: "#d9534f" }
];

export const uid = () =>
    Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const TEAM_IDS = new Set(TEAMS.map(t => t.id));

/* 구성원 한 명을 검증해 깔끔한 형태로 돌려줌 (잘못된 값이면 null) */
export function sanitizeMember(m) {
    if (!m || !TEAM_IDS.has(m.team)) return null;
    if (m.role !== "staff" && m.role !== "user") return null;
    if (typeof m.name !== "string" || !m.name.trim()) return null;

    return {
        id: String(m.id || uid()),
        team: m.team,
        role: m.role,
        name: m.name.trim().slice(0, 20),
        wheelchair: m.role === "user" && m.wheelchair === true
    };
}

export const sanitizeList = list =>
    (Array.isArray(list) ? list : []).map(sanitizeMember).filter(Boolean);
