/**
 * NexusChat - Servidor Principal
 * Chat colaborativo en tiempo real con WebSocket
 *
 * Tecnologías: Node.js + Express + ws (WebSocket nativo)
 */

const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const path = require("path");

// ─────────────────────────────────────────────
// Configuración inicial
// ─────────────────────────────────────────────
const app = express();
const PORT = process.env.PORT || 3000;

// Servir archivos estáticos del cliente (carpeta public/)
app.use(express.static(path.join(__dirname, "../public")));

// Crear servidor HTTP sobre Express
const server = http.createServer(app);

// Crear servidor WebSocket sobre el mismo servidor HTTP
const wss = new WebSocket.Server({ server });

// ─────────────────────────────────────────────
// Estado del servidor
// ─────────────────────────────────────────────

/** Mapa de clientes conectados: ws → { id, username } */
const clients = new Map();

/** Historial de mensajes (máx. 50 mensajes) */
const messageHistory = [];
const MAX_HISTORY = 50;

/** Contador para generar IDs únicos de usuario */
let userCounter = 0;

// ─────────────────────────────────────────────
// Utilidades
// ─────────────────────────────────────────────

/**
 * Genera un nombre de usuario temporal único.
 * Ej: "Usuario_42"
 */
function generateUsername() {
  userCounter++;
  return `Usuario_${userCounter}`;
}

/**
 * Envía un objeto JSON a un cliente específico.
 * Verifica que la conexión esté abierta antes de enviar.
 */
function sendToClient(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

/**
 * Emite un mensaje a todos los clientes conectados.
 * @param {object} data - Objeto a enviar
 * @param {WebSocket} [exclude] - Cliente a excluir del broadcast (opcional)
 */
function broadcast(data, exclude = null) {
  wss.clients.forEach((client) => {
    if (client !== exclude && client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
}

/**
 * Retorna la lista de usuarios conectados actualmente.
 */
function getConnectedUsers() {
  return Array.from(clients.values()).map((u) => ({
    id: u.id,
    username: u.username,
  }));
}

// ─────────────────────────────────────────────
// Lógica de conexiones WebSocket
// ─────────────────────────────────────────────

wss.on("connection", (ws) => {
  // Asignar identidad temporal al nuevo cliente
  const userId = `uid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const username = generateUsername();

  // Registrar cliente en el mapa
  clients.set(ws, { id: userId, username });

  console.log(`✅ [${new Date().toLocaleTimeString()}] ${username} conectado. Total: ${wss.clients.size}`);

  // 1. Enviar al nuevo cliente: bienvenida + historial + lista de usuarios
  sendToClient(ws, {
    type: "welcome",
    userId,
    username,
    history: messageHistory,
    users: getConnectedUsers(),
  });

  // 2. Notificar a los demás que un usuario se unió
  broadcast(
    {
      type: "user_joined",
      userId,
      username,
      users: getConnectedUsers(),
      timestamp: new Date().toISOString(),
    },
    ws // excluir al que recién se unió
  );

  // ──────────────────────────────────────────
  // Manejo de mensajes entrantes del cliente
  // ──────────────────────────────────────────
  ws.on("message", (rawData) => {
    let parsed;

    // Parsear el mensaje JSON
    try {
      parsed = JSON.parse(rawData);
    } catch {
      console.warn("⚠️  Mensaje no válido recibido:", rawData);
      return;
    }

    const user = clients.get(ws);
    if (!user) return;

    // ── Tipo: cambio de nombre de usuario ──
    if (parsed.type === "rename") {
      const newName = (parsed.username || "").trim().slice(0, 30);
      if (!newName) return;

      const oldName = user.username;
      user.username = newName;

      // Notificar a todos el cambio de nombre
      broadcast({
        type: "user_renamed",
        userId: user.id,
        oldUsername: oldName,
        newUsername: newName,
        users: getConnectedUsers(),
        timestamp: new Date().toISOString(),
      });

      console.log(`✏️  ${oldName} → ${newName}`);
      return;
    }

    // ── Tipo: mensaje de chat ──
    if (parsed.type === "message") {
      const text = (parsed.text || "").trim().slice(0, 500);
      if (!text) return;

      const msgObj = {
        type: "message",
        userId: user.id,
        username: user.username,
        text,
        timestamp: new Date().toISOString(),
      };

      // Guardar en historial
      messageHistory.push(msgObj);
      if (messageHistory.length > MAX_HISTORY) messageHistory.shift();

      // Emitir a todos (incluido el remitente para confirmar envío)
      broadcast(msgObj);

      console.log(`💬 [${user.username}]: ${text}`);
      return;
    }
  });

  // ──────────────────────────────────────────
  // Manejo de desconexión
  // ──────────────────────────────────────────
  ws.on("close", () => {
    const user = clients.get(ws);
    if (!user) return;

    clients.delete(ws);

    console.log(`❌ [${new Date().toLocaleTimeString()}] ${user.username} desconectado. Total: ${wss.clients.size}`);

    // Notificar a todos la desconexión
    broadcast({
      type: "user_left",
      userId: user.id,
      username: user.username,
      users: getConnectedUsers(),
      timestamp: new Date().toISOString(),
    });
  });

  // ──────────────────────────────────────────
  // Manejo de errores de conexión
  // ──────────────────────────────────────────
  ws.on("error", (err) => {
    console.error("⛔ Error de WebSocket:", err.message);
  });
});

// ─────────────────────────────────────────────
// Iniciar servidor
// ─────────────────────────────────────────────
server.listen(PORT, () => {
  console.log("─────────────────────────────────────────");
  console.log(`🚀 NexusChat corriendo en http://localhost:${PORT}`);
  console.log(`📡 WebSocket activo en ws://localhost:${PORT}`);
  console.log("─────────────────────────────────────────");
});
