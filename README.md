# ⬡ NexusChat — Chat Colaborativo en Tiempo Real

Sistema de chat colaborativo en tiempo real construido con **WebSockets**, **Node.js**, **Express** y una interfaz web moderna (SPA).

![NexusChat](https://img.shields.io/badge/WebSocket-Chat-58a6ff?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-18%2B-3fb950?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-bc8cff?style=flat-square)

---

## 📋 Características

- ✅ Comunicación en tiempo real via **WebSocket nativo** (sin polling)
- ✅ Múltiples usuarios conectados simultáneamente
- ✅ Asignación automática de nombre (`Usuario_1`, `Usuario_2`, …)
- ✅ Posibilidad de personalizar el nombre de usuario
- ✅ Notificaciones cuando un usuario se une o se desconecta
- ✅ Historial de mensajes visible (últimos 50)
- ✅ Indicador de estado de conexión (En línea / Desconectado)
- ✅ Lista de usuarios conectados en tiempo real
- ✅ Interfaz web SPA con diseño oscuro moderno

---

## 🗂️ Estructura del proyecto

```
nexuschat/
├── server/
│   └── index.js          # Servidor WebSocket + Express
├── public/
│   ├── index.html         # Cliente SPA (Single Page Application)
│   ├── css/
│   │   └── style.css      # Estilos de la interfaz
│   └── js/
│       └── chat.js        # Lógica WebSocket del cliente
├── package.json
└── README.md
```

---

## 🛠️ Requisitos previos

- [Node.js](https://nodejs.org/) versión **16 o superior**
- [npm](https://www.npmjs.com/) (viene incluido con Node.js)

Verifica tu instalación:
```bash
node --version
npm --version
```

---

## 🚀 Instalación y ejecución

### 1. Clonar o descargar el repositorio

```bash
git clone https://github.com/TU_USUARIO/nexuschat.git
cd nexuschat
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Iniciar el servidor

```bash
npm start
```

Verás en la consola:
```
─────────────────────────────────────────
🚀 NexusChat corriendo en http://localhost:3000
📡 WebSocket activo en ws://localhost:3000
─────────────────────────────────────────
```

### 4. Abrir el chat

Abre tu navegador y visita:
```
http://localhost:3000
```

Para probar con múltiples usuarios, **abre varias pestañas o ventanas** del navegador con la misma URL.

---

## 🔄 Modo desarrollo (recarga automática)

```bash
npm run dev
```

Requiere `nodemon` (ya incluido como dependencia de desarrollo).

---

## 🌐 Protocolo WebSocket — Mensajes

### Servidor → Cliente

| Tipo | Descripción |
|------|-------------|
| `welcome` | Bienvenida inicial con userId, username, historial y lista de usuarios |
| `message` | Nuevo mensaje de chat |
| `user_joined` | Un usuario se conectó |
| `user_left` | Un usuario se desconectó |
| `user_renamed` | Un usuario cambió su nombre |

### Cliente → Servidor

| Tipo | Descripción |
|------|-------------|
| `message` | Enviar un mensaje de chat (`{ type, text }`) |
| `rename` | Cambiar nombre de usuario (`{ type, username }`) |

---

## 🧰 Tecnologías utilizadas

| Capa | Tecnología |
|------|-----------|
| Servidor | Node.js + Express |
| WebSocket | [ws](https://www.npmjs.com/package/ws) (librería nativa) |
| Cliente | HTML5 + CSS3 + JavaScript vanilla |
| Fuentes | Google Fonts (Inter + JetBrains Mono) |

---

## 👥 Equipo

Proyecto desarrollado como parte del curso de Sistemas Distribuidos.

---

## 📄 Licencia

MIT — libre para uso educativo.
