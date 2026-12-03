/* ========================================
   AUREUM PLATFORM
   Service Links
======================================== */

const SERVICES = {
    seungwoo: "https://lmart302-web.github.io/seungwoo-record/",
    daily: "https://lmart302-web.github.io/min-behappy/",
    symptom: "https://lmart302-web.github.io/epilepsy-record/",
    maum: "https://lmart302-web.github.io/maum-gyeol/"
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
   - 구성원 데이터는 이 기기의 브라우저(localStorage)에 저장됩니다.
   - 이름 등 개인정보는 코드에 적지 말고 화면에서 등록하세요.
   - 나중에 Firebase를 연결할 때는 load() / save() 두 곳만 바꾸면 됩니다.
======================================== */

const STORAGE_KEY = "aureum-platform-v1";

const GROUPS = [
    { id: 1, name: "1반" },
    { id: 2, name: "2반" },
    { id: 3, name: "3반" },
    { id: 4, name: "4반" }
];

/* color: 팀을 구분하는 색 */
const TEAMS = [
    { id: "peace",     name: "평화팀",     group: 1, color: "#4a7de0" },
    { id: "love",      name: "사랑팀",     group: 1, color: "#e0638f" },
    { id: "ho",        name: "호!팀",      group: 2, color: "#2e9d78" },
    { id: "universe",  name: "우주팀",     group: 2, color: "#6b5bd2" },
    { id: "donggwang", name: "동광팀",     group: 3, color: "#e08a2e" },
    { id: "earth",     name: "지구팀",     group: 3, color: "#9a7b4f" },
    { id: "butterfly", name: "나비팀",     group: 3, color: "#38a8c9" },
    { id: "cosmos",    name: "코스모스팀", group: 4, color: "#c24fb5" },
    { id: "sunflower", name: "해바라기팀", group: 4, color: "#d4a615" },
    { id: "liang",     name: "리앙팀",     group: 4, color: "#d9534f" }
];

const ROLE_LABEL = { staff: "제공인력", user: "이용인" };
const ROLE_SHORT = { staff: "제공", user: "이용" };
const WHEELCHAIR = "🧑‍🦽";

/* ---------- 작은 도우미들 ---------- */

const $ = selector => document.querySelector(selector);
const teamById = id => TEAMS.find(t => t.id === id);
const groupById = id => GROUPS.find(g => g.id === id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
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
    toastTimer = setTimeout(() => box.classList.remove("show"), 2400);
}

/* ---------- 저장 / 불러오기 ---------- */

function sanitize(raw) {
    const teamIds = new Set(TEAMS.map(t => t.id));

    const members = (Array.isArray(raw?.members) ? raw.members : [])
        .filter(m => m && teamIds.has(m.team)
            && (m.role === "staff" || m.role === "user")
            && typeof m.name === "string" && m.name.trim())
        .map(m => ({
            id: String(m.id || uid()),
            team: m.team,
            role: m.role,
            name: m.name.trim().slice(0, 20),
            wheelchair: m.role === "user" && m.wheelchair === true
        }));

    return { members };
}

function load() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return sanitize(JSON.parse(raw));
    } catch (e) { /* 저장된 값이 없거나 깨진 경우 빈 데이터로 시작 */ }
    return { members: [] };
}

function save() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
        toast("저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.");
    }
}

let state = load();
let currentTeam = null;
let editingMemberId = null;

/* 인원 집계 기준으로 선택한 팀 (기본값: 전체 팀) */
let selectedTeams = new Set(TEAMS.map(t => t.id));
const allSelected = () => selectedTeams.size === TEAMS.length;

function selectAllTeams() {
    selectedTeams = new Set(TEAMS.map(t => t.id));
}

/* 전체 선택 상태에서 팀을 누르면 그 팀만 보기,
   이후에는 눌러서 추가/해제, 모두 해제되면 다시 전체로 돌아감 */
function toggleTeam(id) {
    if (allSelected()) {
        selectedTeams = new Set([id]);
    } else if (selectedTeams.has(id)) {
        selectedTeams.delete(id);
        if (!selectedTeams.size) selectAllTeams();
    } else {
        selectedTeams.add(id);
    }
}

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

    return h("button", {
            type: "button",
            class: ["team-card", !selectedTeams.has(team.id) && "is-dim"],
            style: { "--c": team.color },
            "aria-label": `${team.name} 구성원 관리`,
            onclick: () => openTeam(team.id)
        },
        h("span", { class: "team-head" },
            h("span", { class: "team-name" }, h("i", { class: "dot" }), team.name),
            h("span", { class: "team-meta" }, `${c.staff + c.user}명`)),
        nameRow("staff", membersOf(team.id, "staff")),
        nameRow("user", membersOf(team.id, "user")));
}

function renderOrg() {
    const board = $("#orgBoard");
    board.replaceChildren();

    GROUPS.forEach(group => {
        const teams = TEAMS.filter(t => t.group === group.id);
        const total = teams.reduce((sum, t) => {
            const c = counts(t.id);
            return sum + c.staff + c.user;
        }, 0);

        board.append(
            h("div", { class: "org-group" },
                h("div", { class: "group-heading" },
                    h("span", { class: "group-number" }, pad(group.id)),
                    h("h3", {}, group.name),
                    h("span", { class: "group-count" }, `${total}명`)),
                h("div", { class: "org-teams" }, teams.map(teamCard))));
    });

    renderTeamFilter();

    /* 선택한 팀 기준 요약 */
    const total = { staff: 0, user: 0, wheel: 0 };
    TEAMS.filter(t => selectedTeams.has(t.id)).forEach(t => {
        const c = counts(t.id);
        total.staff += c.staff;
        total.user += c.user;
        total.wheel += c.wheel;
    });

    $("#orgCount").textContent = `${pad(GROUPS.length)} GROUPS · ${pad(TEAMS.length)} TEAMS`;

    $("#orgSummary").replaceChildren(
        h("span", { class: "sel-label" }, allSelected() ? "전체 팀" : `${selectedTeams.size}개 팀 선택`),
        h("span", { class: "stat" }, h("i", { class: "mark staff" }), "제공인력", h("b", {}, `${total.staff}명`)),
        h("span", { class: "stat" }, h("i", { class: "mark user" }), "이용인", h("b", {}, `${total.user}명`)),
        h("span", { class: "stat" }, h("span", { class: "mark-emoji", "aria-hidden": "true" }, WHEELCHAIR),
            "휠체어 이용", h("b", {}, `${total.wheel}명`))
    );
}

/* 팀 선택 칩 */
function renderTeamFilter() {
    const box = $("#teamFilter");
    const focused = document.activeElement?.dataset?.filter;

    box.replaceChildren(
        h("button", {
            type: "button",
            class: "filter-chip all",
            "data-filter": "all",
            "aria-pressed": String(allSelected()),
            onclick: () => { selectAllTeams(); renderAll(); }
        }, "전체"),
        ...TEAMS.map(team => h("button", {
            type: "button",
            class: "filter-chip",
            style: { "--c": team.color },
            "data-filter": team.id,
            "aria-pressed": String(!allSelected() && selectedTeams.has(team.id)),
            onclick: () => { toggleTeam(team.id); renderAll(); }
        }, h("i", { class: "dot" }), team.name)));

    /* 다시 그린 뒤에도 키보드 포커스 유지 */
    if (focused) box.querySelector(`[data-filter="${focused}"]`)?.focus();
}

/* ========================================
   팀 상세 (구성원 등록)
======================================== */

const teamDialog = $("#teamDialog");
const memberForm = $("#memberForm");

function openTeam(teamId) {
    currentTeam = teamId;
    resetMemberForm(false);
    renderTeamDialog();
    teamDialog.showModal();
}

function renderTeamDialog() {
    const team = teamById(currentTeam);
    if (!team) return;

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
                m.wheelchair && h("span", { class: "wheel", role: "img", "aria-label": "휠체어 이용", title: "휠체어 이용" }, WHEELCHAIR))),
        h("div", { class: "row-actions" },
            h("button", { type: "button", class: "link-btn", onclick: () => editMember(m.id) }, "수정"),
            h("button", { type: "button", class: "link-btn danger", onclick: () => deleteMember(m.id) }, "삭제")));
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
    const m = state.members.find(x => x.id === id);
    if (!m || !confirm(`${m.name}님을 삭제할까요?`)) return;

    state.members = state.members.filter(x => x.id !== id);
    if (editingMemberId === id) resetMemberForm(true);
    save();
    renderAll();
    toast("삭제했어요");
}

memberForm.addEventListener("change", e => {
    if (e.target.name === "role") memberForm.dataset.role = e.target.value;
});

memberForm.addEventListener("submit", e => {
    e.preventDefault();

    const fd = new FormData(memberForm);
    const role = fd.get("role") === "user" ? "user" : "staff";
    const name = String(fd.get("name")).trim();
    if (!name) return;

    const data = {
        role,
        name,
        wheelchair: role === "user" && fd.get("wheelchair") === "on"
    };

    if (editingMemberId) {
        const m = state.members.find(x => x.id === editingMemberId);
        if (m) Object.assign(m, data);
        toast("수정했어요");
    } else {
        state.members.push({ id: uid(), team: currentTeam, ...data });
        toast(`${name}님을 등록했어요`);
    }

    save();
    resetMemberForm(true);       /* 연속 등록을 위해 구분은 그대로 유지 */
    renderAll();
    memberForm.elements.name.focus();
});

$("#memberCancel").addEventListener("click", () => resetMemberForm(true));
teamDialog.addEventListener("close", () => { currentTeam = null; });

/* ========================================
   공통 동작
======================================== */

/* 닫기 버튼 / 바깥 영역 클릭으로 닫기 */
teamDialog.addEventListener("click", e => {
    if (e.target === teamDialog) teamDialog.close();
});

document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => btn.closest("dialog").close());
});

/* 다른 탭에서 바꾼 내용 반영 */
window.addEventListener("storage", e => {
    if (e.key === STORAGE_KEY) {
        state = load();
        renderAll();
    }
});

function renderAll() {
    renderOrg();
    if (teamDialog.open) renderTeamDialog();
}

renderAll();
