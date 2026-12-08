/* ========================================
   AUREUM PLATFORM
   Service Links
======================================== */

const SERVICES = {
    seungwoo: "https://lmart302-web.github.io/seungwoo-record/",
    daily: "https://lmart302-web.github.io/min-behappy/",
    symptom: "https://lmart302-web.github.io/epilepsy-record/",
    maum: "https://lmart302-web.github.io/maum-gyeol/",
    dailyCheck: "https://lmart302-web.github.io/daily-check/"
};

/* 서비스 주소 연결 */

document.querySelectorAll("[data-service]").forEach(card => {
    const serviceName = card.dataset.service;
    const serviceUrl = SERVICES[serviceName];

    if (serviceUrl) {
        card.href = serviceUrl;
    }
});


/* ========================================
   조직도
   - 저장소는 store-firebase.js(서버) 또는 store-local.js(이 기기) 중 하나를 씁니다.
   - firebase-config.js 를 채우면 자동으로 Firebase 모드가 됩니다.
======================================== */

import { GROUPS, TEAMS } from "./teams.js";
import { isFirebaseConfigured } from "./firebase-config.js";
import { createLocalStore, readLocalMembers, LOCAL_KEY } from "./store-local.js";

const ROLE_LABEL = { staff: "제공인력", user: "이용인" };
const ROLE_SHORT = { staff: "제공", user: "이용" };
const WHEELCHAIR = "🧑‍🦽";

// 플랫폼 전체 로그인 잠금
document.body.classList.add("platform-locked");



/* ---------- 작은 도우미들 ---------- */

const $ = selector => document.querySelector(selector);
const teamById = id => TEAMS.find(t => t.id === id);
const groupById = id => GROUPS.find(g => g.id === id);
const pad = n => String(n).padStart(2, "0");

/* innerHTML 대신 안전하게 요소를 만드는 함수 (이름 등 입력값 보호) */
function h(tag, props = {}, ...kids) {
    const node = document.createElement(tag);

    Object.entries(props).forEach(([key, value]) => {
        if (value === null || value === undefined || value === false) return;

        if (key === "class") {
            node.className = Array.isArray(value) ? value.filter(Boolean).join(" ") : value;
        } else if (key === "style") {
            Object.entries(value).forEach(([p, v]) => node.style.setProperty(p, v));
        } else if (key.startsWith("on")) {
            node.addEventListener(key.slice(2), value);
        } else {
            node.setAttribute(key, value === true ? "" : value);
        }
    });

    kids.flat().forEach(child => {
        if (child === null || child === undefined || child === false) return;
        node.append(child.nodeType ? child : document.createTextNode(child));
    });

    return node;
}

let toastTimer;
function toast(message) {
    const box = $("#toast");
    box.textContent = message;
    box.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove("show"), 2800);
}

function handleError(err) {
    console.error(err);
    const code = err?.code || "";

    if (code.includes("permission-denied")) {
        toast("권한이 없어요. 허용된 계정으로 로그인했는지 확인해 주세요.");
    } else if (code === "storage-failed") {
        toast("저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.");
    } else {
        toast("저장하지 못했어요. 인터넷 연결을 확인해 주세요.");
    }
}

/* ---------- 상태 ---------- */

let store = null;             /* 현재 저장소 */
let currentUser = null;       /* 로그인한 사용자 (Firebase 모드) */
// 관리자 계정
const ADMIN_EMAIL = "region007@naver.com";

// 관리자 여부 확인
const isAdmin = () =>
    currentUser?.email?.toLowerCase() === ADMIN_EMAIL;
let unsubscribe = null;
let loaded = false;           /* 첫 데이터를 받았는지 */
let migrateDismissed = false;

const state = { members: [] };
let currentTeam = null;
let editingMemberId = null;

/* 인원 집계 기준으로 선택한 팀 (기본값: 전체 팀) */
let selectedTeams = new Set(TEAMS.map(t => t.id));
const allSelected = () => selectedTeams.size === TEAMS.length;

function selectAllTeams() {
    selectedTeams = new Set(TEAMS.map(t => t.id));
}

/* 기본 전체 선택, 팀별 클릭으로 선택 및 해제 */
function toggleTeam(id) {
    if (selectedTeams.has(id)) {
        selectedTeams.delete(id);
    } else {
        selectedTeams.add(id);
    }
}

const isLocked = () => !!store && store.needsAuth && !currentUser;

const membersOf = (teamId, role) =>
    state.members.filter(m => m.team === teamId && (!role || m.role === role));

function counts(teamId) {
    const list = membersOf(teamId);
    return {
        staff: list.filter(m => m.role === "staff").length,
        user: list.filter(m => m.role === "user").length,
        wheel: list.filter(m => m.role === "user" && m.wheelchair).length
    };
}

/* ========================================
   조직도 렌더링 (첫 화면에서 이름까지 보이게)
======================================== */

function nameRow(role, list) {
    return h("span", { class: "name-row" },
        h("span", { class: `role-pill mini ${role}`, title: ROLE_LABEL[role] }, ROLE_SHORT[role]),
        h("span", { class: "names" },
            list.length
                ? list.map(m => h("span", { class: `name-chip ${role}` },
                    m.name,
                    m.wheelchair && h("span", { class: "wheel", role: "img", "aria-label": "휠체어 이용" }, WHEELCHAIR)))
                : h("span", { class: "none" }, "없음")));
}

function teamCard(team) {
    const c = counts(team.id);
    const selected = selectedTeams.has(team.id);

    return h("button", {
            type: "button",
            class: ["team-card", !selected && "is-dim"],
            style: { "--c": team.color },
            "aria-label": `${team.name} 선택`,
            "aria-pressed": String(selected),
            onclick: () => {
                toggleTeam(team.id);
                renderAll();
            }
        },
        h("span", { class: "team-head" },
            h("span", { class: "team-name" },
                h("i", { class: "dot" }),
                team.name
            ),
            h("span", { class: "team-meta" }, `${c.staff + c.user}명`)
        ),
        nameRow("staff", membersOf(team.id, "staff")),
        nameRow("user", membersOf(team.id, "user"))
    );
}

function renderOrg() {
    const locked = isLocked();

    $("#orgLock").hidden = !locked;
    $("#orgContent").hidden = locked;

    $("#orgCount").textContent = `${pad(GROUPS.length)} GROUPS · ${pad(TEAMS.length)} TEAMS`;

    if (locked) return;

    const board = $("#orgBoard");
    board.classList.toggle("is-loading", !loaded);
    board.replaceChildren();

    GROUPS.forEach(group => {
        const teams = TEAMS.filter(t => t.group === group.id);
       const total = teams
    .filter(t => selectedTeams.has(t.id))
    .reduce((sum, t) => {
        const c = counts(t.id);
        return sum + c.staff + c.user;
    }, 0);

        board.append(
            h("div", { class: "org-group" },
                h("div", { class: "group-heading" },
    h("h3", {}, group.name),
    h("span", { class: "group-count" }, `${total}명`)),
                h("div", { class: "org-teams" }, teams.map(teamCard))));
    });

   

    /* 선택한 팀 기준 요약 */
    const total = { staff: 0, user: 0, wheel: 0 };
    TEAMS.filter(t => selectedTeams.has(t.id)).forEach(t => {
        const c = counts(t.id);
        total.staff += c.staff;
        total.user += c.user;
        total.wheel += c.wheel;
    });

    
const label = !loaded ? "불러오는 중…" : (allSelected() ? "전체" : `${selectedTeams.size}팀`);

$("#orgSummary").replaceChildren(
    h("button", {
        type: "button",
        class: ["sel-label", allSelected() && "is-active"],
        "aria-pressed": String(allSelected()),
        onclick: () => {
    if (allSelected()) {
        selectedTeams.clear();
    } else {
        selectAllTeams();
    }

    renderAll();
}
    }, label),
    h("span", { class: "stat" }, h("i", { class: "mark staff" }), "제공인력", h("b", {}, `${total.staff}명`)),
    h("span", { class: "stat" }, h("i", { class: "mark user" }), "이용인", h("b", {}, `${total.user}명`)),
    h("span", { class: "stat" }, h("span", { class: "mark-emoji", "aria-hidden": "true" }, WHEELCHAIR),
    h("b", {}, `${total.wheel}명`))
);

}




/* ========================================
   로그인 / 저장 방식 안내
======================================== */

const loginDialog = $("#loginDialog");
const loginForm = $("#loginForm");

function renderAuth() {
    const box = $("#authBox");
    const note = $("#modeNote");

    if (store?.mode === "firebase") {
        box.replaceChildren(...(currentUser
            ? [
                h("span", { class: "auth-email" }, currentUser.email),
                h("button", { type: "button", class: "link-btn", onclick: () => store.signOut() }, "로그아웃")
            ]
            : [h("button", { type: "button", class: "link-btn", onclick: openLogin }, "로그인")]));
    } else {
        box.replaceChildren();
    }

    if (store?.mode === "local") {
        note.hidden = false;
        note.textContent = isFirebaseConfigured
            ? "서버에 연결하지 못해 이 기기의 브라우저에만 저장하고 있어요."
            : "아직 서버(Firebase)에 연결되지 않아 이 기기의 브라우저에만 저장돼요.";
    } else {
        note.hidden = true;
    }
}

function openLogin() {
    loginForm.reset();
    showLoginError("");
    loginDialog.showModal();
    loginForm.elements.email.focus();
}

function updatePlatformAccess() {
    const allowed = store?.mode === "firebase" && !!currentUser;

    document.body.classList.toggle("platform-locked", !allowed);

    if (!allowed && !loginDialog.open) {
        loginDialog.showModal();
    }

    if (allowed && loginDialog.open) {
        loginDialog.close();
    }

    return allowed;
}



function showLoginError(message) {
    const box = $("#loginError");
    box.textContent = message;
    box.hidden = !message;
}

const LOGIN_ERRORS = {
    "auth/invalid-credential": "이메일 또는 비밀번호가 맞지 않아요.",
    "auth/invalid-email": "이메일 형식을 확인해 주세요.",
    "auth/user-disabled": "사용이 중지된 계정이에요. 관리자에게 문의해 주세요.",
    "auth/too-many-requests": "시도가 너무 많아요. 잠시 후 다시 해 주세요.",
    "auth/network-request-failed": "인터넷 연결을 확인해 주세요."
};

loginForm.addEventListener("submit", async e => {
    e.preventDefault();

    const submit = $("#loginSubmit");
    submit.disabled = true;
    showLoginError("");

    try {
        await store.signIn(loginForm.elements.email.value.trim(), loginForm.elements.password.value);
        loginDialog.close();
    } catch (err) {
        showLoginError(LOGIN_ERRORS[err?.code] || "로그인하지 못했어요. 잠시 후 다시 해 주세요.");
    } finally {
        submit.disabled = false;
    }
});

$("#lockLoginBtn").addEventListener("click", openLogin);

$("#registerMemberBtn").addEventListener("click", () => {
    const defaultTeam = selectedTeams.size === 1
        ? [...selectedTeams][0]
        : TEAMS[0].id;

    openTeam(defaultTeam);
});

/* 이 기기에 저장돼 있던 구성원을 서버로 옮기기 */
function renderMigrate() {
    const box = $("#migrateNotice");
    const legacy = (store?.mode === "firebase" && isAdmin() && loaded && !migrateDismissed)
    ? readLocalMembers()
    : [];

    box.hidden = legacy.length === 0;
    if (!legacy.length) return;

    box.replaceChildren(
        h("span", {}, `이 기기에 저장된 구성원 ${legacy.length}명이 있어요. 서버로 옮길까요?`),
        h("div", { class: "notice-actions" },
            h("button", { type: "button", class: "btn-primary small", onclick: migrateLegacy }, "서버로 옮기기"),
            h("button", {
                type: "button",
                class: "btn-ghost small",
                onclick: () => { migrateDismissed = true; renderMigrate(); }
            }, "나중에")));
}

async function migrateLegacy() {
    if (!isAdmin()) return;
    const legacy = readLocalMembers();

    try {
        await store.importMany(legacy);
        localStorage.removeItem(LOCAL_KEY);
        toast(`${legacy.length}명을 서버로 옮겼어요`);
    } catch (err) {
        handleError(err);
    }
    renderMigrate();
}

/* ========================================
   팀 상세 (구성원 등록)
======================================== */

const teamDialog = $("#teamDialog");
const memberForm = $("#memberForm");

function openTeam(teamId) {

    if (!isAdmin()) {
    toast("관리자만 구성원을 등록할 수 있어요.");
    return;
}


    currentTeam = teamId;

    const select = $("#memberTeamSelect");

    select.replaceChildren(
        ...TEAMS.map(team =>
            h("option", {
                value: team.id,
                selected: team.id === teamId
            }, team.name)
        )
    );

    resetMemberForm(false);
    renderTeamDialog();
    teamDialog.showModal();
}

$("#memberTeamSelect").addEventListener("change", e => {
    currentTeam = e.target.value;
    resetMemberForm(false);
    renderTeamDialog();
});

function renderTeamDialog() {
    const team = teamById(currentTeam);
    if (!team) return;

    memberForm.hidden = !isAdmin();
$("#memberTeamSelect").closest("label").hidden = !isAdmin();

    $("#teamDialogTitle").textContent = team.name;
    $("#teamDialogGroup").textContent = groupById(team.group).name;
    $("#teamDialogDot").style.setProperty("--c", team.color);

    const c = counts(team.id);
    $("#teamStats").replaceChildren(
        h("span", { class: "stat" }, h("i", { class: "mark staff" }), "제공인력", h("b", {}, `${c.staff}명`)),
        h("span", { class: "stat" }, h("i", { class: "mark user" }), "이용인", h("b", {}, `${c.user}명`)),
        h("span", { class: "stat" }, h("span", { class: "mark-emoji", "aria-hidden": "true" }, WHEELCHAIR),
            h("b", {}, `${c.wheel}명`))
    );

    $("#memberLists").replaceChildren(
        roleSection("staff", team.id),
        roleSection("user", team.id)
    );
}

function roleSection(role, teamId) {
    const list = membersOf(teamId, role);

    return h("section", { class: "role-section" },
        h("h4", { class: "role-title" },
            h("span", { class: `role-pill ${role}` }, ROLE_LABEL[role]),
            h("span", { class: "role-count" }, `${list.length}명`)),
        list.length
            ? h("ul", { class: "member-list" }, list.map(memberRow))
            : h("p", { class: "empty" }, `아직 등록된 ${ROLE_LABEL[role]}이 없어요.`));
}

function memberRow(m) {
    return h("li", { class: ["member", m.role] },
        h("span", { class: "avatar", "aria-hidden": "true" }, [...m.name][0]),
        h("div", { class: "member-main" },
            h("span", { class: "member-name" },
                m.name,
                m.wheelchair && h("span", {
                    class: "wheel",
                    role: "img",
                    "aria-label": "휠체어 이용",
                    title: "휠체어 이용"
                }, WHEELCHAIR)
            )
        ),
        isAdmin() && h("div", { class: "row-actions" },
            h("button", {
                type: "button",
                class: "link-btn",
                onclick: () => editMember(m.id)
            }, "수정"),
            h("button", {
                type: "button",
                class: "link-btn danger",
                onclick: () => deleteMember(m.id)
            }, "삭제")
        )
    );
}

function resetMemberForm(keepRole) {
    const role = keepRole ? memberForm.elements.role.value : "staff";
    memberForm.reset();
    memberForm.elements.role.value = role;
    memberForm.dataset.role = role;
    editingMemberId = null;
    $("#memberSubmit").textContent = "추가";
    $("#memberCancel").hidden = true;
}

function editMember(id) {
    if (!isAdmin()) return;
    const m = state.members.find(x => x.id === id);
    if (!m) return;

    editingMemberId = id;
    memberForm.elements.role.value = m.role;
    memberForm.dataset.role = m.role;
    memberForm.elements.name.value = m.name;
    memberForm.elements.wheelchair.checked = !!m.wheelchair;
    $("#memberSubmit").textContent = "저장";
    $("#memberCancel").hidden = false;
    memberForm.scrollIntoView({ block: "nearest" });
    memberForm.elements.name.focus();
}

function deleteMember(id) {
    if (!isAdmin()) return;
    const m = state.members.find(x => x.id === id);
    if (!m || !confirm(`${m.name}님을 삭제할까요?`)) return;

    if (editingMemberId === id) resetMemberForm(true);
    store.remove(id).then(() => toast("삭제했어요")).catch(handleError);
}

memberForm.addEventListener("change", e => {
    if (e.target.name === "role") memberForm.dataset.role = e.target.value;
});



memberForm.addEventListener("submit", e => {
    e.preventDefault();

    if (!isAdmin()) {
        toast("관리자만 구성원을 등록할 수 있어요.");
        return;
    }

    const fd = new FormData(memberForm);
    const role = fd.get("role") === "user" ? "user" : "staff";
    const name = String(fd.get("name")).trim();
    if (!name) return;

    const data = {
        role,
        name,
        wheelchair: role === "user" && fd.get("wheelchair") === "on"
    };

    /* 화면은 바로 넘어가고, 저장 결과는 알림으로 알려줌 */
    if (editingMemberId) {
        const existing = state.members.find(x => x.id === editingMemberId);
        if (existing) {
            store.update(editingMemberId, { team: existing.team, ...data })
                .then(() => toast("수정했어요")).catch(handleError);
        }
    } else {
        store.add({ team: currentTeam, ...data })
            .then(() => toast(`${name}님을 등록했어요`)).catch(handleError);
    }

    resetMemberForm(true);       /* 연속 등록을 위해 구분은 그대로 유지 */
    memberForm.elements.name.focus();
});

$("#memberCancel").addEventListener("click", () => resetMemberForm(true));
teamDialog.addEventListener("close", () => { currentTeam = null; });

/* ========================================
   공통 동작
======================================== */

/* 닫기 버튼 / 바깥 영역 클릭으로 닫기 */
document.querySelectorAll("dialog").forEach(dialog => {
    dialog.addEventListener("click", e => {
        if (e.target === dialog) dialog.close();
    });
});

document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => {
        const dialog = btn.closest("dialog");

        if (dialog.id === "loginDialog" && !currentUser) return;

        dialog.close();
    });
});

loginDialog.addEventListener("cancel", e => {
    if (!currentUser) e.preventDefault();
});

function renderAll() {
    updatePlatformAccess();

    $("#registerMemberBtn").hidden = !isAdmin();

    renderAuth();
    renderOrg();
    renderMigrate();

    if (teamDialog.open) renderTeamDialog();
}

/* ========================================
   시작: 저장소 고르기 → 로그인 상태 따라 데이터 구독
======================================== */

function watchData() {
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
    loaded = false;
    state.members = [];

    if (isLocked()) {
        if (teamDialog.open) teamDialog.close();
        renderAll();
        return;
    }

    unsubscribe = store.subscribe(list => {
        state.members = list;
        loaded = true;
        renderAll();
    }, err => {
        loaded = true;
        handleError(err);
        renderAll();
    });
}

async function boot() {
    renderAll();

    if (!isFirebaseConfigured) {
        loginDialog.showModal();
        showLoginError("Firebase 설정이 필요합니다. 관리자에게 문의해 주세요.");
        return;
    }

    try {
        const { createFirebaseStore } = await import("./store-firebase.js");
        store = createFirebaseStore();

        store.onAuth(user => {
            const wasUser = currentUser;
            currentUser = user;
            migrateDismissed = false;

            watchData();

            if (store.mode === "firebase" && user && !wasUser) {
                toast("로그인했어요");
            }
        });

    } catch (err) {
        console.error(err);

        loginDialog.showModal();
        showLoginError("서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
}

boot();


/* 관련 링크 열기 / 닫기 */
const relatedToggle = document.getElementById("relatedToggle");
const relatedList = document.getElementById("relatedList");
const relatedArrow = document.getElementById("relatedArrow");

relatedToggle.addEventListener("click", () => {
    const isOpen = !relatedList.hidden;

    relatedList.hidden = isOpen;
    relatedArrow.textContent = isOpen ? "＋" : "－";
});
