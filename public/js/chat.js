/**
 * NexusChat — Lógica del cliente WebSocket
 *
 * Responsabilidades:
 * - Conectar al servidor WebSocket
 * - Manejar todos los tipos de mensajes entrantes
 * - Renderizar mensajes, notificaciones y lista de usuarios
 * - Gestionar envío de mensajes y cambio de nombre
 */

// ─────────────────────────────────────────────
// Referencias al DOM
// ─────────────────────────────────────────────
const loginScreen      = document.getElementById("loginScreen");
const chatScreen       = document.getElementById("chatScreen");
const usernameInput    = document.getElementById("usernameInput");
const joinBtn          = document.getElementById("joinBtn");

const connectionBadge  = document.getElementById("connectionBadge");
const myUsername       = document.getElementById("myUsername");
const myAvatar         = document.getElementById("myAvatar");
const userList         = document.getElementById("userList");
const userCount        = document.getElementById("userCount");

const messagesContainer = document.getElementById("messagesContainer");
const messageInput     = document.getElementById("messageInput");
const sendBtn          = document.getElementById("sendBtn");
const charCount        = document.getElementById("charCount");
const charCounter      = charCount.parentElement;

const renameBtn        = document.getElementById("renameBtn");
const renameModal      = document.getElementById("renameModal");
const renameInput      = document.getElementById("renameInput");
const confirmRename    = document.getElementById("confirmRename");
const cancelRename     = document.getElementById("cancelRename");
const sidebarToggle    = document.getElementById("sidebarToggle");
const sidebar          = document.querySelector(".sidebar");

// ─────────────────────────────────────────────
// Estado local del cliente
// ─────────────────────────────────────────────
let socket = null;        // Instancia del WebSocket
let myUserId = null;      // ID único asignado por el servidor
let myName   = null;      // Nombre de usuario actual
let desiredName = "";     // Nombre deseado antes de conectar

// Mapa de colores de avatar por userId (para consistencia visual)
const avatarColors = {};
const colorPalette = [
  "linear-gradient(135deg, #1f6feb, #bc8cff)",
  "linear-gradient(135deg, #238636, #3fb950)",
  "linear-gradient(135deg, #9e6a03, #d29922)",
  "linear-gradient(135deg, #b62324, #f85149)",
  "linear-gradient(135deg, #388bfd, #58a6ff)",
  "linear-gradient(135deg, #8b949e, #c9d1d9)",
];

/**
 * Retorna un color de gradiente consistente para un userId.
 */
function getAvatarColor(userId) {
  if (!avatarColors[userId]) {
    const idx = Object.keys(avatarColors).length % colorPalette.length;
    avatarColors[userId] = colorPalette[idx];
  }
  return avatarColors[userId];
}

/**
 * Genera las iniciales para el avatar a partir de un nombre.
 */
function getInitials(name) {
  return (name || "?").charAt(0).toUpperCase();
}

// ─────────────────────────────────────────────
// Formateo de hora
// ─────────────────────────────────────────────
function formatTime(isoString) {
  try {
    const d = new Date(isoString);
    return d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

// ─────────────────────────────────────────────
// Conexión WebSocket
// ─────────────────────────────────────────────

/**
 * Inicia la conexión WebSocket al servidor.
 * Usa la misma URL del host pero con protocolo ws:// (o wss:// en HTTPS).
 */
function connect() {
  const protocol = location.protocol === "https:" ? "wss" : "ws";
  const wsUrl    = `${protocol}://${location.host}`;

  socket = new WebSocket(wsUrl);

  // ── Conexión abierta ──
  socket.addEventListener("open", () => {
    console.log("✅ WebSocket conectado");
    setBadge("connected", "En línea");
    enableInput(true);
  });

  // ── Mensaje recibido del servidor ──
  socket.addEventListener("message", (event) => {
    let data;
    try { data = JSON.parse(event.data); }
    catch (e) { console.warn("Mensaje no parseable:", event.data); return; }

    handleServerMessage(data);
  });

  // ── Conexión cerrada ──
  socket.addEventListener("close", () => {
    console.warn("🔌 WebSocket desconectado");
    setBadge("error", "Desconectado");
    enableInput(false);
    appendSystemNotice("🔌 Desconectado del servidor. Recarga la página para reconectar.", "leave");
  });

  // ── Error de conexión ──
  socket.addEventListener("error", (err) => {
    console.error("⛔ Error de WebSocket:", err);
    setBadge("error", "Error");
  });
}

// ─────────────────────────────────────────────
// Manejo de mensajes del servidor
// ─────────────────────────────────────────────

function handleServerMessage(data) {
  switch (data.type) {

    // El servidor nos da la bienvenida, nuestro ID, historial y lista de usuarios
    case "welcome":
      myUserId = data.userId;
      myName   = data.username;

      // Si el usuario escribió un nombre deseado, enviarlo al servidor
      if (desiredName && desiredName !== myName) {
        sendRename(desiredName);
      }

      updateMyProfile(myName);
      updateUserList(data.users);

      // Renderizar historial
      if (data.history && data.history.length > 0) {
        data.history.forEach(renderMessage);
      }
      scrollToBottom();
      break;

    // Nuevo mensaje de chat
    case "message":
      renderMessage(data);
      scrollToBottom();
      break;

    // Un usuario se unió
    case "user_joined":
      updateUserList(data.users);
      appendSystemNotice(`👋 ${data.username} se unió al chat`, "join");
      scrollToBottom();
      break;

    // Un usuario se fue
    case "user_left":
      updateUserList(data.users);
      appendSystemNotice(`👋 ${data.username} salió del chat`, "leave");
      scrollToBottom();
      break;

    // Un usuario cambió su nombre
    case "user_renamed":
      updateUserList(data.users);
      // Actualizar nuestro nombre si somos nosotros
      if (data.userId === myUserId) {
        myName = data.newUsername;
        updateMyProfile(myName);
      }
      appendSystemNotice(`✏️ ${data.oldUsername} ahora se llama ${data.newUsername}`, "rename");
      scrollToBottom();
      break;

    default:
      console.log("Mensaje desconocido:", data);
  }
}

// ─────────────────────────────────────────────
// Envío de mensajes al servidor
// ─────────────────────────────────────────────

/** Envía un mensaje de chat al servidor. */
function sendMessage() {
  const text = messageInput.value.trim();
  if (!text || !socket || socket.readyState !== WebSocket.OPEN) return;

  socket.send(JSON.stringify({ type: "message", text }));
  messageInput.value = "";
  updateCharCount();
}

/** Envía una solicitud de cambio de nombre al servidor. */
function sendRename(newName) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  socket.send(JSON.stringify({ type: "rename", username: newName }));
}

// ─────────────────────────────────────────────
// Renderizado de la UI
// ─────────────────────────────────────────────

/**
 * Renderiza un mensaje de chat en el contenedor de mensajes.
 * Distingue entre mensajes propios y ajenos.
 */
function renderMessage(msg) {
  // Ocultar pantalla vacía de bienvenida si existe
  const welcome = messagesContainer.querySelector(".messages-welcome");
  if (welcome) welcome.remove();

  const isOwn = msg.userId === myUserId;
  const color = getAvatarColor(msg.userId);
  const initials = getInitials(msg.username);

  const row = document.createElement("div");
  row.className = `message-row${isOwn ? " own-message" : ""}`;
  row.innerHTML = `
    <div class="msg-avatar">
      <div class="avatar small" style="background: ${color}">${initials}</div>
    </div>
    <div class="msg-content">
      <div class="msg-header">
        <span class="msg-username">${escapeHtml(msg.username)}${isOwn ? " (tú)" : ""}</span>
        <span class="msg-time">${formatTime(msg.timestamp)}</span>
      </div>
      <div class="msg-text">${escapeHtml(msg.text)}</div>
    </div>
  `;
  messagesContainer.appendChild(row);
}

/**
 * Agrega una notificación de sistema (unión, salida, rename).
 * @param {string} text - Texto a mostrar
 * @param {string} type - 'join' | 'leave' | 'rename'
 */
function appendSystemNotice(text, type = "") {
  const el = document.createElement("div");
  el.className = `system-notice ${type}`;
  el.innerHTML = `
    <div class="notice-line"></div>
    <span class="notice-text">${escapeHtml(text)}</span>
    <div class="notice-line"></div>
  `;
  messagesContainer.appendChild(el);
}

/**
 * Actualiza la sección "Tu Perfil" en el sidebar.
 */
function updateMyProfile(name) {
  myUsername.textContent = name;
  myAvatar.textContent   = getInitials(name);
}

/**
 * Re-renderiza la lista de usuarios conectados.
 */
function updateUserList(users) {
  userList.innerHTML = "";
  userCount.textContent = users.length;

  users.forEach((user) => {
    const isMe = user.id === myUserId;
    const color = getAvatarColor(user.id);
    const initials = getInitials(user.username);

    const li = document.createElement("li");
    li.className = "user-list-item";
    li.innerHTML = `
      <div class="avatar" style="width:26px;height:26px;font-size:11px;background:${color}">${initials}</div>
      <span class="user-name-label ${isMe ? "is-me" : ""}">${escapeHtml(user.username)}${isMe ? " (tú)" : ""}</span>
      <div class="online-dot"></div>
    `;
    userList.appendChild(li);
  });
}

/** Hace scroll hasta el último mensaje. */
function scrollToBottom() {
  requestAnimationFrame(() => {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  });
}

/** Activa o desactiva el campo de texto y el botón de enviar. */
function enableInput(enabled) {
  messageInput.disabled = !enabled;
  sendBtn.disabled      = !enabled;
  if (enabled) messageInput.focus();
}

/** Cambia el badge de estado de conexión. */
function setBadge(type, label) {
  connectionBadge.className = `badge badge-${type}`;
  connectionBadge.textContent = label;
}

/** Actualiza el contador de caracteres del input. */
function updateCharCount() {
  const len = messageInput.value.length;
  charCount.textContent = len;
  charCounter.className = len > 450 ? "char-counter danger" : len > 350 ? "char-counter warn" : "char-counter";
}

/**
 * Escapa HTML para evitar inyección de código.
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ─────────────────────────────────────────────
// Eventos de la interfaz
// ─────────────────────────────────────────────

// ── Botón "Unirse al chat" ──
joinBtn.addEventListener("click", () => {
  desiredName = usernameInput.value.trim();
  loginScreen.classList.add("hidden");
  chatScreen.classList.remove("hidden");
  connect();
});

// ── Enter en el campo de nombre (login) ──
usernameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") joinBtn.click();
});

// ── Enter para enviar mensaje ──
messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// ── Botón enviar ──
sendBtn.addEventListener("click", sendMessage);

// ── Contador de caracteres en tiempo real ──
messageInput.addEventListener("input", updateCharCount);

// ── Toggle sidebar ──
sidebarToggle.addEventListener("click", () => {
  sidebar.classList.toggle("collapsed");
});

// ── Abrir modal de renombrar ──
renameBtn.addEventListener("click", () => {
  renameInput.value = myName || "";
  renameModal.classList.remove("hidden");
  renameInput.focus();
  renameInput.select();
});

// ── Confirmar nuevo nombre ──
confirmRename.addEventListener("click", () => {
  const newName = renameInput.value.trim();
  if (newName) sendRename(newName);
  renameModal.classList.add("hidden");
});

// ── Cancelar renombrar ──
cancelRename.addEventListener("click", () => {
  renameModal.classList.add("hidden");
});

// ── Enter dentro del modal ──
renameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") confirmRename.click();
  if (e.key === "Escape") cancelRename.click();
});

// ── Cerrar modal al hacer clic fuera ──
renameModal.addEventListener("click", (e) => {
  if (e.target === renameModal) cancelRename.click();
});
