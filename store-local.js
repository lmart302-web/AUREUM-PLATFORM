/* ========================================
   AUREUM PLATFORM
   저장소 ① 이 기기의 브라우저(localStorage)
   - Firebase 설정 전, 또는 연결 실패 시 사용
======================================== */

import { sanitizeList, uid } from "./teams.js";

export const LOCAL_KEY = "aureum-platform-v1";

export function readLocalMembers() {
    try {
        const raw = localStorage.getItem(LOCAL_KEY);
        if (raw) return sanitizeList(JSON.parse(raw).members);
    } catch (e) { /* 저장된 값이 없거나 깨진 경우 */ }
    return [];
}

export function createLocalStore() {
    let members = readLocalMembers();
    const listeners = new Set();
    const emit = () => listeners.forEach(fn => fn(members));

    const persist = () => {
        try {
            localStorage.setItem(LOCAL_KEY, JSON.stringify({ members }));
        } catch (e) {
            throw Object.assign(new Error("저장 공간 부족"), { code: "storage-failed" });
        }
    };

    /* 다른 탭에서 바꾼 내용 반영 */
    window.addEventListener("storage", e => {
        if (e.key === LOCAL_KEY) {
            members = readLocalMembers();
            emit();
        }
    });

    return {
        mode: "local",
        needsAuth: false,

        onAuth(cb) { cb({ email: null }); return () => {}; },
        async signIn() {},
        async signOut() {},

        subscribe(cb) {
            listeners.add(cb);
            cb(members);
            return () => listeners.delete(cb);
        },

        async add(data) {
            members = [...members, { id: uid(), ...data }];
            persist();
            emit();
        },

        async update(id, data) {
            members = members.map(m => (m.id === id ? { ...m, ...data } : m));
            persist();
            emit();
        },

        async remove(id) {
            members = members.filter(m => m.id !== id);
            persist();
            emit();
        }
    };
}
