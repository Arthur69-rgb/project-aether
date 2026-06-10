let ws;
let user;

const sessionId = Math.random().toString(36).substring(2,10).toUpperCase();
let startTime = Date.now();
let packetCount = 0;

document.addEventListener("DOMContentLoaded", () => {
  const sid = document.getElementById("session-id");
  if (sid) sid.textContent = sessionId;
  updateDate();
  setInterval(updateUptime, 1000);
  generateStars();

  // Mobile: keep input visible when keyboard opens
  const input = document.getElementById("msg-input");
  if (input) {
    input.addEventListener("focus", () => {
      setTimeout(() => {
        input.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 300);
    });
  }
});

function updateUptime() {
  const seconds = Math.floor((Date.now() - startTime) / 1000);
  const h = String(Math.floor(seconds / 3600)).padStart(2, "0");
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const s = String(seconds % 60).padStart(2, "0");
  const uptime = `${h}:${m}:${s}`;
  const u1 = document.getElementById("uptime");
  const u2 = document.getElementById("uptime2");
  if (u1) u1.textContent = uptime;
  if (u2) u2.textContent = uptime;
}

function updateDate() {
  const d = new Date().toLocaleDateString("en-GB", {
    day: "2-digit", month: "long", year: "numeric"
  }).toUpperCase();
  const badge = document.getElementById("date-badge");
  if (badge) badge.textContent = d;
}

function togglePw() {
  const pw = document.getElementById("access-code");
  pw.type = pw.type === "password" ? "text" : "password";
}

async function login() {
  user = document.getElementById("node-name").value.trim().toUpperCase();
  const code = document.getElementById("access-code").value.trim();

  if (!user) { alert("Enter a node name"); return; }

  try {
    const r = await fetch("/verify/" + encodeURIComponent(code));
    const j = await r.json();

    if (!j.valid) {
      document.getElementById("login-error").classList.remove("hidden");
      return;
    }

    document.getElementById("login-screen").classList.add("hidden");
    document.getElementById("app").classList.remove("hidden");
    document.getElementById("display-node-name").textContent = user;

    // Add self to node list
    addNodeToList(user, true);

    connectWebSocket();
  } catch (err) {
    console.error(err);
    alert("Unable to connect to server");
  }
}

function addNodeToList(name, isSelf = false) {
  const list = document.getElementById("node-list");
  // Avoid duplicates
  if (document.getElementById("node-" + name)) return;
  const li = document.createElement("li");
  li.id = "node-" + name;
  li.innerHTML = `
    <div class="node-dot"></div>
    <div class="node-info">
      <span class="node-name-label">${name} ${isSelf ? '<span class="node-you">(YOU)</span>' : ''}</span>
      <span class="node-status-label">ONLINE</span>
    </div>`;
  list.appendChild(li);
  updateNodeCount();
}

function removeNodeFromList(name) {
  const el = document.getElementById("node-" + name);
  if (el) el.remove();
  updateNodeCount();
}

function updateNodeCount() {
  const count = document.getElementById("node-list").children.length;
  const el = document.getElementById("nodes-online");
  if (el) el.textContent = count;
}

function connectWebSocket() {
  const protocol = location.protocol === "https:" ? "wss://" : "ws://";
  ws = new WebSocket(protocol + location.host + "/ws");

  ws.onopen = () => {
    document.getElementById("conn-status").textContent = "LINK ESTABLISHED";

    // Measure latency
    const ping = Date.now();
    ws.send(JSON.stringify({ type: "ping", user, ts: ping }));

    ws.send(JSON.stringify({ type: "join", user }));
  };

  ws.onmessage = (event) => {
    let data;
    try { data = JSON.parse(event.data); }
    catch (e) { return; }

    if (data.type === "ping") {
      const latency = Date.now() - data.ts;
      const el = document.getElementById("latency");
      if (el) el.textContent = latency + "ms";
      return;
    }

    if (data.type === "join") {
      // Don't add yourself again
      if (data.user !== user) {
        addNodeToList(data.user, false);
        addSystemMessage(`${data.user} JOINED THE CHANNEL`);
      }
      return;
    }

    if (data.type === "leave") {
      removeNodeFromList(data.user);
      addSystemMessage(`${data.user} LEFT THE CHANNEL`);
      return;
    }

    if (data.type === "typing") {
      if (data.user === user) return;
      document.getElementById("typing-name").textContent = data.user;
      document.getElementById("typing-indicator").classList.remove("hidden");
      clearTimeout(window._typingTimer);
      window._typingTimer = setTimeout(() => {
        document.getElementById("typing-indicator").classList.add("hidden");
      }, 1500);
      return;
    }

    if (data.type === "message") {
      // FIX: Only render messages from OTHER users here.
      // Self messages are rendered immediately in sendMessage() for instant feedback.
      if (data.user !== user) {
        addMessage(data.user, data.message, false);
      }
    }
  };

  ws.onclose = () => {
    document.getElementById("conn-status").textContent = "DISCONNECTED";
  };
}

function addSystemMessage(text) {
  const container = document.getElementById("messages");
  const div = document.createElement("div");
  div.className = "sys-msg";
  div.textContent = text;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function addMessage(sender, message, isSelf) {
  const container = document.getElementById("messages");
  packetCount++;
  const el = document.getElementById("packet-count");
  if (el) el.textContent = packetCount;

  const now = new Date();
  const time = now.getHours().toString().padStart(2,"0") + ":" + now.getMinutes().toString().padStart(2,"0");
  const initial = sender.charAt(0).toUpperCase();

  const row = document.createElement("div");
  row.className = "msg-row" + (isSelf ? " self" : "");

  row.innerHTML = `
    <div class="msg-avatar">${initial}</div>
    <div class="msg-bubble">
      <div class="msg-header">
        <span class="msg-sender">${sender}</span>
        <span class="msg-time">${time}</span>
      </div>
      <div class="msg-text">${escapeHtml(message)}</div>
    </div>`;

  container.appendChild(row);
  container.scrollTop = container.scrollHeight;
}

function escapeHtml(str) {
  return str
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;");
}

function sendMessage() {
  const input = document.getElementById("msg-input");
  const text = input.value.trim();
  if (!text) return;
  if (!ws || ws.readyState !== WebSocket.OPEN) return;

  // Render self message immediately (don't wait for echo)
  addMessage(user, text, true);

  ws.send(JSON.stringify({ type: "message", user, message: text }));
  input.value = "";
}

document.getElementById("msg-input").addEventListener("input", () => {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ type: "typing", user }));
});

function generateStars() {
  const container = document.getElementById("stars");
  if (!container) return;
  for (let i = 0; i < 40; i++) {
    const star = document.createElement("div");
    star.className = "star";
    star.style.cssText = `
      left: ${Math.random()*100}%;
      top: ${Math.random()*100}%;
      --d: ${2+Math.random()*4}s;
      --delay: ${Math.random()*3}s;
      opacity: ${0.3+Math.random()*0.7};
    `;
    container.appendChild(star);
  }
}

function toggleExpand() {
  document.querySelector(".right-panel").classList.toggle("expanded");
}

// Allow Enter key on login
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const loginScreen = document.getElementById("login-screen");
    if (loginScreen && !loginScreen.classList.contains("hidden")) {
      login();
    }
  }
});
