const socket = io();
const loginPanel = document.getElementById("loginPanel");
const dashboard = document.getElementById("dashboard");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const toast = document.getElementById("toast");
const colors = ["#4f8cff","#29c7a1","#a78bfa","#f5a24f","#f472b6","#22c7df"];
let token = sessionStorage.getItem("forumAdminToken") || "";
let latestState = null;

function notify(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => toast.classList.remove("show"), 2800);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? {"x-admin-token": token} : {})
    }
  });
  const data = response.headers.get("content-type")?.includes("application/json") ? await response.json() : null;
  if (!response.ok) throw new Error(data?.error || "Сұранысты орындау мүмкін болмады.");
  return data;
}

function showDashboard() {
  loginPanel.classList.add("hidden");
  dashboard.classList.remove("hidden");
  socket.emit("admin:join", token);
  api("/api/admin/state").then(render).catch(error => {
    sessionStorage.removeItem("forumAdminToken");
    token = "";
    dashboard.classList.add("hidden");
    loginPanel.classList.remove("hidden");
    loginError.textContent = error.message;
  });
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  const password = document.getElementById("password").value;
  const button = loginForm.querySelector("button");
  button.disabled = true;
  loginError.textContent = "";
  try {
    await fetch("/api/admin/login", {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({password})
    }).then(async r => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Кіру қатесі.");
      return d;
    });
    token = password;
    sessionStorage.setItem("forumAdminToken", token);
    showDashboard();
  } catch (error) {
    loginError.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

function render(state) {
  latestState = state;
  document.getElementById("adminTotal").textContent = state.total || 0;
  document.getElementById("groupTotal").textContent = `${state.total || 0} адам`;
  const bars = document.getElementById("groupBars");
  bars.innerHTML = "";
  (state.groups || []).forEach((group, i) => {
    const row = document.createElement("div");
    const head = document.createElement("div");
    head.className = "group-bar-head";
    const name = document.createElement("span");
    name.textContent = group.name;
    const count = document.createElement("b");
    count.textContent = `${group.count} адам`;
    head.append(name, count);
    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = state.total ? `${group.count / state.total * 100}%` : "0%";
    fill.style.background = colors[i];
    track.appendChild(fill);
    row.append(head, track);
    bars.appendChild(row);
  });
  renderParticipants(state.participants || []);
}

function renderParticipants(participants) {
  const query = document.getElementById("searchInput").value.trim().toLocaleLowerCase("kk");
  const filtered = participants.filter(p =>
    p.fullName.toLocaleLowerCase("kk").includes(query) ||
    p.school.toLocaleLowerCase("kk").includes(query)
  );
  const body = document.getElementById("participantRows");
  body.innerHTML = "";
  if (!filtered.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "empty-row";
    td.textContent = participants.length ? "Іздеу бойынша нәтиже табылмады." : "Әзірге қатысушылар жоқ.";
    tr.appendChild(td); body.appendChild(tr); return;
  }
  filtered.forEach((p, index) => {
    const tr = document.createElement("tr");
    const values = [String(index + 1), p.fullName, p.school];
    values.forEach((value, i) => {
      const td = document.createElement("td");
      td.textContent = value;
      if (i === 0) td.className = "row-number";
      tr.appendChild(td);
    });
    const groupTd = document.createElement("td");
    const chip = document.createElement("span");
    chip.className = "group-chip";
    chip.textContent = `${p.group}-ТОП`;
    chip.style.color = colors[p.group - 1];
    groupTd.appendChild(chip); tr.appendChild(groupTd);
    const dateTd = document.createElement("td");
    dateTd.textContent = new Date(p.createdAt).toLocaleString("kk-KZ", {day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});
    tr.appendChild(dateTd);
    body.appendChild(tr);
  });
}

socket.on("admin:update", state => {
  if (token && !dashboard.classList.contains("hidden")) render(state);
});
document.getElementById("searchInput").addEventListener("input", () => {
  if (latestState) renderParticipants(latestState.participants || []);
});

document.getElementById("shuffleBtn").addEventListener("click", async () => {
  if (!confirm("Барлық қатысушыны қайтадан 6 топқа бөлейік пе?")) return;
  const button = document.getElementById("shuffleBtn");
  button.disabled = true;
  try { render(await api("/api/admin/shuffle", {method:"POST"})); notify("Қатысушылар 6 топқа қайта бөлінді."); }
  catch (error) { notify(error.message); }
  finally { button.disabled = false; }
});

document.getElementById("resetBtn").addEventListener("click", async () => {
  if (!confirm("Барлық тіркелген қатысушыны өшіресіз бе? Бұл әрекетті қайтару мүмкін емес.")) return;
  const button = document.getElementById("resetBtn");
  button.disabled = true;
  try { render(await api("/api/admin/reset", {method:"POST"})); notify("Қатысушылар тізімі тазартылды."); }
  catch (error) { notify(error.message); }
  finally { button.disabled = false; }
});

document.getElementById("exportBtn").addEventListener("click", async () => {
  try {
    const response = await fetch("/api/admin/export.csv", {headers:{"x-admin-token":token}});
    if (!response.ok) {
      const d = await response.json();
      throw new Error(d.error || "CSV жүктелмеді.");
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "forum-participants.csv"; a.click();
    URL.revokeObjectURL(url);
  } catch (error) { notify(error.message); }
});

if (token) showDashboard();
