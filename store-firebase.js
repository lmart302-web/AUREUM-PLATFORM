/* ========================================
   AUREUM PLATFORM
   저장소 ② Firebase (Authentication + Firestore)
   - 구성원은 Firestore 의 members 컬렉션에 한 명당 문서 하나로 저장
   - 여러 사람이 동시에 써도 서로 덮어쓰지 않고, 화면은 실시간으로 갱신됩니다.
======================================== */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
    getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
    getFirestore, collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc,
    writeBatch, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import { firebaseConfig } from "./firebase-config.js";
import { sanitizeMember } from "./teams.js";

export function createFirebaseStore() {
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app);
    const members = collection(db, "members");

    let unsubscribe = null;

    /* Firestore에 저장하는 필드만 추려서 보냄 (규칙의 허용 필드와 동일) */
    const pick = ({ team, role, name, wheelchair }) =>
        ({ team, role, name, wheelchair: wheelchair === true });

    return {
        mode: "firebase",
        needsAuth: true,

        onAuth(cb) {
    return onAuthStateChanged(auth, user => cb(
        user
            ? {
                email: user.email,
                uid: user.uid
            }
            : null
    ));
},

        signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
        signOut: () => signOut(auth),

        /* 구성원 목록을 실시간으로 받음. 호출할 때마다 이전 구독은 끊음 */
        subscribe(onData, onError) {
            if (unsubscribe) unsubscribe();

            unsubscribe = onSnapshot(members, snap => {
                const list = snap.docs
                    .map(d => {
                        const data = d.data({ serverTimestamps: "estimate" });
                        const created = data.createdAt?.toMillis?.() ?? 0;
                        const member = sanitizeMember({ id: d.id, ...data });
                        return member && { member, created };
                    })
                    .filter(Boolean)
                    .sort((a, b) => a.created - b.created || a.member.id.localeCompare(b.member.id))
                    .map(x => x.member);

                onData(list);
            }, err => onError?.(err));

            return () => {
                if (unsubscribe) unsubscribe();
                unsubscribe = null;
            };
        },

        add: data => addDoc(members, { ...pick(data), createdAt: serverTimestamp() }),

        update: (id, data) =>
            updateDoc(doc(db, "members", id), { ...pick(data), updatedAt: serverTimestamp() }),

        remove: id => deleteDoc(doc(db, "members", id)),

        /* 이 기기에 저장돼 있던 구성원을 한 번에 올림 (400개씩 나눠서) */
        async importMany(list) {
            for (let i = 0; i < list.length; i += 400) {
                const batch = writeBatch(db);
                list.slice(i, i + 400).forEach(m => {
                    batch.set(doc(members), { ...pick(m), createdAt: serverTimestamp() });
                });
                await batch.commit();
            }
        }
    };
}
