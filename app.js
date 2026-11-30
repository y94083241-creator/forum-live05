const socket = io();
const form = document.getElementById("registerForm");
const submitBtn = document.getElementById("submitBtn");
const message = document.getElementById("message");
const resultCard = document.getElementById("resultCard");
const groupClasses = ["c1","c2","c3","c4","c5","c6"];
let currentParticipant = null;

function showMessage(text, good = false) {
  message.textContent = text;
  message.style.color = good ? "#65dfbd" : "#ff9b9b";
}

function renderState(state) {
  document.getElementById("totalCount").textContent = state.total ?? 0;
  const holder = document.getElementById("groupPills");
  holder.innerHTML = "";
  (state.groups || []).forEach((group, i) => {
    const item = document.createElement("span");
    item.className = `group-pill ${groupClasses[i] || ""}`;
    item.textContent = `${String(group.id).padStart(2,"0")} · ${group.name} `;
    const count = document.createElement("b");
    count.textContent = group.count;
    item.appendChild(count);
    holder.appendChild(item);
  });
  if (currentParticipant) {
    const own = (state.groups || []).find(g => g.id === currentParticipant.group);
    if (own) document.getElementById("resultGroup").textContent = own.name;
  }
}

function showParticipant(p) {
  currentParticipant = p;
  document.getElementById("resultName").textContent = p.fullName;
  document.getElementById("resultSchool").textContent = p.school;
  document.getElementById("resultGroup").textContent = `${p.group}-ТОП`;
  resultCard.classList.remove("hidden");
  form.classList.add("hidden");
  showMessage("");
}

socket.on("public:update", renderState);
fetch("/api/state").then(r => r.json()).then(renderState).catch(() => {});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const fullName = document.getElementById("fullName").value.trim();
  const school = document.getElementById("school").value.trim();
  if (!fullName || !school) return showMessage("Аты-жөніңіз бен мектеп атауын енгізіңіз.");
  submitBtn.disabled = true;
  submitBtn.innerHTML = "Тіркеліп жатыр…";
  showMessage("");
  try {
    const response = await fetch("/api/register", {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({fullName, school, existingId: localStorage.getItem("forumParticipantId") || ""})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Тіркелу кезінде қате шықты.");
    localStorage.setItem("forumParticipantId", data.id);
    showParticipant(data);
  } catch (error) {
    showMessage(error.message || "Сервермен байланыс орнатылмады.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = 'Тіркелу <span>→</span>';
  }
});

document.getElementById("editBtn").addEventListener("click", () => {
  resultCard.classList.add("hidden");
  form.classList.remove("hidden");
  document.getElementById("fullName").value = currentParticipant?.fullName || "";
  document.getElementById("school").value = currentParticipant?.school || "";
  showMessage("Ескерту: бұрынғы тіркелуді өзгерту емес, жаңа мәліметпен тіркелу жасалады.");
});
