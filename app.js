const INTERESTS = ["gaming", "coding", "art", "homework"];
const STORAGE = {
  profile: "rquest.profile",
  groups: "rquest.groups",
  activeGroupId: "rquest.activeGroupId",
  demoLoaded: "rquest.demoLoaded"
};

const SAMPLE_GROUPS = [
  {
    id: "sample-minecraft",
    title: "Need 2 players for Minecraft",
    tags: ["gaming"],
    maxPlayers: 4,
    members: ["BlockFox", "CaveCoder"],
    chat: [
      { sender: "BlockFox", text: "Building a cozy base before exploring.", time: Date.now() - 120000 }
    ]
  },
  {
    id: "sample-homework",
    title: "Homework focus sprint",
    tags: ["homework"],
    maxPlayers: 5,
    members: ["StudySprout", "NoteNinja", "QuietQuest"],
    chat: [
      { sender: "StudySprout", text: "25 minutes focused, then a tiny break?", time: Date.now() - 90000 }
    ]
  },
  {
    id: "sample-art",
    title: "Draw silly creature ideas",
    tags: ["art"],
    maxPlayers: 6,
    members: ["SketchMoth"],
    chat: [
      { sender: "SketchMoth", text: "Prompt idea: dragon but shaped like a teapot.", time: Date.now() - 80000 }
    ]
  },
  {
    id: "sample-coding",
    title: "Make a tiny game in Scratch",
    tags: ["coding", "gaming"],
    maxPlayers: 4,
    members: ["LoopLynx", "BugBaker"],
    chat: [
      { sender: "LoopLynx", text: "Let's make the player dodge falling stars.", time: Date.now() - 70000 }
    ]
  },
  {
    id: "sample-study-art",
    title: "Design a homework tracker",
    tags: ["coding", "art", "homework"],
    maxPlayers: 3,
    members: ["PlannerPanda"],
    chat: [
      { sender: "PlannerPanda", text: "Thinking bright colors and simple checkboxes.", time: Date.now() - 60000 }
    ]
  }
];

const state = {
  profile: null,
  groups: [],
  activeGroupId: null,
  featuredIndex: 0,
  demoLoaded: false
};

const screens = {
  onboarding: document.querySelector("#onboarding-screen"),
  main: document.querySelector("#main-screen"),
  lobby: document.querySelector("#lobby-screen"),
  create: document.querySelector("#create-screen"),
  profile: document.querySelector("#profile-screen")
};

const bottomNav = document.querySelector(".bottom-nav");
const toast = document.querySelector("#toast");

document.addEventListener("DOMContentLoaded", init);

function init() {
  renderInterestChoices("onboarding-interests", "interests");
  renderInterestChoices("create-tags", "groupTags");
  renderInterestChoices("profile-interests", "profileInterests");
  loadState();
  bindEvents();

  if (state.profile) {
    showScreen(state.activeGroupId ? "lobby" : "main");
  } else {
    showScreen("onboarding");
  }
}

function bindEvents() {
  document.querySelector("#onboarding-form").addEventListener("submit", saveOnboarding);
  document.querySelector("#create-form").addEventListener("submit", createGroup);
  document.querySelector("#profile-form").addEventListener("submit", saveProfile);
  document.querySelector("#chat-form").addEventListener("submit", sendMessage);
  document.querySelector("#leave-group").addEventListener("click", leaveGroup);
  document.querySelector("#quick-join").addEventListener("click", quickJoin);
  document.querySelector("#shuffle-groups").addEventListener("click", shuffleFeatured);
  document.querySelector("#lobby-report").addEventListener("click", () => reportGroup(state.activeGroupId));
  document.querySelector("#load-demo").addEventListener("click", loadDemo);
  document.querySelector("#preview-demo").addEventListener("click", previewDemo);
  document.querySelector("#clear-data").addEventListener("click", clearLocalData);

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-screen]");
    if (button) {
      const target = button.dataset.screen;
      if (!state.profile) {
        showToast("Create your Rquest profile first.");
        showScreen("onboarding");
        return;
      }
      showScreen(target);
    }
  });
}

function loadState() {
  state.profile = readJson(STORAGE.profile, null);
  state.groups = readJson(STORAGE.groups, []);
  state.activeGroupId = localStorage.getItem(STORAGE.activeGroupId);
  state.demoLoaded = localStorage.getItem(STORAGE.demoLoaded) === "true";
  saveGroups();
}

function saveOnboarding(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const interests = getCheckedValues(form, "interests");

  if (!interests.length) {
    showToast("Choose at least one interest.");
    return;
  }

  state.profile = {
    username: cleanText(form.username.value),
    ageRange: form.ageRange.value,
    interests
  };

  localStorage.setItem(STORAGE.profile, JSON.stringify(state.profile));
  populateProfileForm();
  showToast(`Welcome to Rquest, ${state.profile.username}.`);
  showScreen("main");
}

function saveProfile(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const oldUsername = state.profile.username;
  const interests = getCheckedValues(form, "profileInterests");

  if (!interests.length) {
    showToast("Keep at least one interest on your profile.");
    return;
  }

  state.profile = {
    username: cleanText(document.querySelector("#profile-username").value),
    ageRange: document.querySelector("#profile-age-range").value,
    interests
  };

  if (oldUsername !== state.profile.username) {
    state.groups = state.groups.map((group) => ({
      ...group,
      members: group.members.map((member) => member === oldUsername ? state.profile.username : member),
      chat: group.chat.map((message) => ({
        ...message,
        sender: message.sender === oldUsername ? state.profile.username : message.sender
      }))
    }));
    saveGroups();
  }

  localStorage.setItem(STORAGE.profile, JSON.stringify(state.profile));
  showToast("Profile saved.");
  renderAll();
}

function createGroup(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const tags = getCheckedValues(form, "groupTags");

  if (!tags.length) {
    showToast("Pick at least one tag.");
    return;
  }

  const group = {
    id: `group-${getId()}`,
    title: cleanText(document.querySelector("#group-title").value),
    tags,
    maxPlayers: Number(document.querySelector("#max-players").value),
    members: [state.profile.username],
    chat: [
      {
        sender: "Rquest",
        text: `${state.profile.username} created this group. Keep chat friendly and group-only.`,
        time: Date.now()
      }
    ]
  };

  state.groups.unshift(group);
  setActiveGroup(group.id);
  saveGroups();
  form.reset();
  showToast("Group created.");
  showScreen("lobby");
}

function renderAll() {
  renderDiscovery();
  renderLobby();
  populateProfileForm();
}

function renderDiscovery() {
  const openGroups = getOpenGroups();
  const featured = openGroups[state.featuredIndex % Math.max(openGroups.length, 1)];
  const featuredCard = document.querySelector("#featured-card");
  const groupList = document.querySelector("#group-list");

  if (!featured) {
    featuredCard.innerHTML = `
      <div>
        <p class="eyebrow">Real local mode</p>
        <h3>Create the first activity.</h3>
        <p class="safety-note">No groups are preloaded in the real app. Create one, or load demo groups to preview how discovery works.</p>
      </div>
      <div class="card-actions">
        <button class="primary-button" type="button" data-screen="create">Create group</button>
        <button class="ghost-button" type="button" data-load-demo>View demo</button>
      </div>
    `;
    featuredCard.querySelector("[data-load-demo]").addEventListener("click", loadDemo);
    groupList.innerHTML = `<p class="empty-state">No open groups yet.</p>`;
    return;
  }

  featuredCard.innerHTML = `
    <div>
      <p class="eyebrow">Up next</p>
      <h3>${escapeHtml(featured.title)}</h3>
      <div class="tag-row">${renderTags(featured.tags)}</div>
      <p class="player-count">${featured.members.length}/${featured.maxPlayers} players</p>
    </div>
    <div class="card-actions">
      <button class="primary-button" type="button" data-join="${featured.id}">Join group</button>
      <button class="ghost-button" type="button" data-skip>Skip</button>
      <button class="ghost-button" type="button" data-report="${featured.id}">Report</button>
    </div>
  `;

  featuredCard.querySelector("[data-join]").addEventListener("click", () => joinGroup(featured.id));
  featuredCard.querySelector("[data-skip]").addEventListener("click", skipFeatured);
  featuredCard.querySelector("[data-report]").addEventListener("click", () => reportGroup(featured.id));

  groupList.innerHTML = openGroups.map(renderGroupCard).join("");
  groupList.querySelectorAll("[data-join]").forEach((button) => {
    button.addEventListener("click", () => joinGroup(button.dataset.join));
  });
  groupList.querySelectorAll("[data-report]").forEach((button) => {
    button.addEventListener("click", () => reportGroup(button.dataset.report));
  });
}

function renderGroupCard(group) {
  return `
    <article class="panel group-card">
      <div>
        <h3>${escapeHtml(group.title)}</h3>
        <div class="tag-row">${renderTags(group.tags)}</div>
      </div>
      <p class="player-count">${group.members.length}/${group.maxPlayers} players</p>
      <div class="card-actions">
        <button class="primary-button" type="button" data-join="${group.id}">Join</button>
        <button class="ghost-button" type="button" data-report="${group.id}">Report</button>
      </div>
    </article>
  `;
}

function renderLobby() {
  const group = getActiveGroup();
  if (!group) {
    localStorage.removeItem(STORAGE.activeGroupId);
    state.activeGroupId = null;
    return;
  }

  document.querySelector("#lobby-title").textContent = group.title;
  document.querySelector("#lobby-tags").innerHTML = renderTags(group.tags);
  document.querySelector("#capacity-text").textContent = `${group.members.length}/${group.maxPlayers} members`;
  document.querySelector("#capacity-fill").style.width = `${Math.min(100, (group.members.length / group.maxPlayers) * 100)}%`;
  document.querySelector("#member-list").innerHTML = group.members
    .map((member) => `<li>${escapeHtml(member)}</li>`)
    .join("");

  const chatLog = document.querySelector("#chat-log");
  chatLog.innerHTML = group.chat.map((message) => `
    <div class="message ${message.sender === state.profile.username ? "mine" : ""}">
      <strong>${escapeHtml(message.sender)}</strong>
      <span>${escapeHtml(message.text)}</span>
    </div>
  `).join("");
  chatLog.scrollTop = chatLog.scrollHeight;
}

function populateProfileForm() {
  if (!state.profile) return;
  document.querySelector("#profile-username").value = state.profile.username;
  document.querySelector("#profile-age-range").value = state.profile.ageRange;
  setCheckedValues("profileInterests", state.profile.interests);
}

function joinGroup(groupId) {
  const group = state.groups.find((item) => item.id === groupId);
  if (!group) return;

  if (group.members.length >= group.maxPlayers && !group.members.includes(state.profile.username)) {
    showToast("That group is full. Try another one.");
    renderDiscovery();
    return;
  }

  if (!group.members.includes(state.profile.username)) {
    group.members.push(state.profile.username);
    group.chat.push({
      sender: "Rquest",
      text: `${state.profile.username} joined the group.`,
      time: Date.now()
    });
  }

  setActiveGroup(group.id);
  saveGroups();
  showScreen("lobby");
}

function quickJoin() {
  const openGroups = getOpenGroups();
  if (!openGroups.length) {
    showToast("No open groups yet. Create one or view the demo.");
    showScreen("create");
    return;
  }

  const matching = openGroups.filter((group) => {
    return group.tags.some((tag) => state.profile.interests.includes(tag));
  });
  const pool = matching.length ? matching : openGroups;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  joinGroup(pick.id);
}

function leaveGroup() {
  const group = getActiveGroup();
  if (!group) return;

  group.members = group.members.filter((member) => member !== state.profile.username);
  group.chat.push({
    sender: "Rquest",
    text: `${state.profile.username} left the group.`,
    time: Date.now()
  });
  setActiveGroup(null);
  saveGroups();
  showToast("You left the group.");
  showScreen("main");
}

function sendMessage(event) {
  event.preventDefault();
  const input = document.querySelector("#chat-message");
  const text = cleanText(input.value);
  const group = getActiveGroup();

  if (!text || !group) return;

  group.chat.push({
    sender: state.profile.username,
    text,
    time: Date.now()
  });

  input.value = "";
  saveGroups();
  renderLobby();
}

function reportGroup(groupId) {
  const group = state.groups.find((item) => item.id === groupId);
  console.log("Rquest report submitted", {
    groupId,
    groupTitle: group ? group.title : "Unknown group",
    reporter: state.profile ? state.profile.username : "Unknown user",
    timestamp: new Date().toISOString()
  });
  showToast("Report logged. Thanks for helping keep Rquest safe.");
}

function skipFeatured() {
  const openGroups = getOpenGroups();
  if (openGroups.length <= 1) {
    showToast("No other open groups yet.");
    return;
  }
  state.featuredIndex = (state.featuredIndex + 1) % openGroups.length;
  renderDiscovery();
}

function shuffleFeatured() {
  const openGroups = getOpenGroups();
  if (!openGroups.length) return;
  state.featuredIndex = Math.floor(Math.random() * openGroups.length);
  renderDiscovery();
}

function showScreen(name) {
  if (name === "lobby" && !getActiveGroup()) {
    name = "main";
  }

  Object.entries(screens).forEach(([screenName, element]) => {
    element.classList.toggle("hidden", screenName !== name);
  });

  bottomNav.classList.toggle("hidden", name === "onboarding");
  document.querySelectorAll(".bottom-nav button").forEach((button) => {
    button.classList.toggle("active", button.dataset.screen === name);
  });

  if (name === "main") renderDiscovery();
  if (name === "lobby") renderLobby();
  if (name === "profile") populateProfileForm();
}

function renderInterestChoices(containerId, name) {
  const container = document.querySelector(`#${containerId}`);
  container.innerHTML = INTERESTS.map((interest) => `
    <label class="pill-choice">
      <input type="checkbox" name="${name}" value="${interest}">
      <span>${interest}</span>
    </label>
  `).join("");
}

function renderTags(tags) {
  return tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
}

function getOpenGroups() {
  return state.groups.filter((group) => {
    return group.members.length < group.maxPlayers && !group.members.includes(state.profile.username);
  });
}

function getActiveGroup() {
  return state.groups.find((group) => group.id === state.activeGroupId);
}

function setActiveGroup(groupId) {
  state.activeGroupId = groupId;
  if (groupId) {
    localStorage.setItem(STORAGE.activeGroupId, groupId);
  } else {
    localStorage.removeItem(STORAGE.activeGroupId);
  }
}

function getCheckedValues(form, name) {
  return [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((input) => input.value);
}

function setCheckedValues(name, values) {
  document.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
    input.checked = values.includes(input.value);
  });
}

function cleanText(value) {
  return value.trim().replace(/\s+/g, " ");
}

function getId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.warn(`Could not read ${key}`, error);
    return fallback;
  }
}

function saveGroups() {
  localStorage.setItem(STORAGE.groups, JSON.stringify(state.groups));
}

function cloneGroups(groups) {
  return groups.map((group) => ({
    ...group,
    tags: [...group.tags],
    members: [...group.members],
    chat: group.chat.map((message) => ({ ...message }))
  }));
}

function loadDemo() {
  const demoGroups = cloneGroups(SAMPLE_GROUPS);
  const existingIds = new Set(state.groups.map((group) => group.id));
  const newDemoGroups = demoGroups.filter((group) => !existingIds.has(group.id));

  if (!newDemoGroups.length) {
    showToast("Demo groups are already loaded.");
    showScreen(state.profile ? "main" : "onboarding");
    return;
  }

  state.groups = [...newDemoGroups, ...state.groups];
  state.demoLoaded = true;
  localStorage.setItem(STORAGE.demoLoaded, "true");
  saveGroups();
  showToast("Demo groups loaded.");

  if (state.profile) {
    showScreen("main");
  }
}

function previewDemo() {
  if (!state.profile) {
    state.profile = {
      username: "DemoRanger",
      ageRange: "13-15",
      interests: [...INTERESTS],
      demoProfile: true
    };
    localStorage.setItem(STORAGE.profile, JSON.stringify(state.profile));
  }

  loadDemo();
  populateProfileForm();
  showScreen("main");
}

function clearLocalData() {
  localStorage.removeItem(STORAGE.profile);
  localStorage.removeItem(STORAGE.groups);
  localStorage.removeItem(STORAGE.activeGroupId);
  localStorage.removeItem(STORAGE.demoLoaded);
  state.profile = null;
  state.groups = [];
  state.activeGroupId = null;
  state.demoLoaded = false;
  state.featuredIndex = 0;
  document.querySelector("#onboarding-form").reset();
  showToast("Local Rquest data cleared.");
  showScreen("onboarding");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
