const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'leaderboard.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Ensure persistent JSON storage
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
let db = { leaderboard: [], profiles: {} };
if (fs.existsSync(DB_FILE)) {
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch (e) {}
}
function saveDB() {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// Active rooms & connected players
// roomId -> { mode, timePreset, players: Map<socketId, state> }
const rooms = new Map();

function getOrCreateRoom(roomId, mode = 'race', timePreset = 'sunset') {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, { id: roomId, mode, timePreset, players: new Map(), createdAt: Date.now() });
  }
  return rooms.get(roomId);
}

// REST API endpoints
app.get('/api/health', (req, res) => {
  res.json({ ok: true, rooms: rooms.size, uptime: process.uptime() });
});

app.get('/api/rooms', (req, res) => {
  const list = [];
  rooms.forEach((r) => {
    list.push({
      id: r.id,
      mode: r.mode,
      timePreset: r.timePreset,
      players: r.players.size
    });
  });
  res.json({ rooms: list });
});

app.get('/api/leaderboard', (req, res) => {
  const sorted = [...db.leaderboard].sort((a, b) => a.time - b.time).slice(0, 20);
  res.json({ leaderboard: sorted });
});

app.post('/api/leaderboard', (req, res) => {
  const { name, time, mode, carColor } = req.body || {};
  if (!name || typeof time !== 'number' || time <= 0) {
    return res.status(400).json({ error: 'Invalid name or time' });
  }
  const entry = {
    name: String(name).slice(0, 20),
    time: Number(time.toFixed(3)),
    mode: mode || 'race',
    carColor: carColor || '#b91c1c',
    recordedAt: new Date().toISOString()
  };
  db.leaderboard.push(entry);
  db.leaderboard = db.leaderboard.sort((a, b) => a.time - b.time).slice(0, 100);
  saveDB();
  res.json({ saved: true, entry });
});

app.get('/api/profile/:id', (req, res) => {
  const id = String(req.params.id).slice(0, 40);
  res.json({ profile: db.profiles[id] || { cash: 2500, xp: 0, upgrades: { engine: 1, grip: 1, nitro: 1 } } });
});

app.post('/api/profile/:id', (req, res) => {
  const id = String(req.params.id).slice(0, 40);
  const { cash, xp, upgrades } = req.body || {};
  db.profiles[id] = {
    cash: Number(cash) || 2500,
    xp: Number(xp) || 0,
    upgrades: upgrades || { engine: 1, grip: 1, nitro: 1 },
    updatedAt: new Date().toISOString()
  };
  saveDB();
  res.json({ saved: true, profile: db.profiles[id] });
});

// Real-time Socket.IO multiplayer loop
io.on('connection', (socket) => {
  let activeRoomId = null;

  socket.on('joinRoom', ({ roomId = 'coastal-1', name = 'Driver', color = '#b91c1c', mode = 'race', timePreset = 'sunset' }) => {
    const cleanRoom = String(roomId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'coastal-1';
    if (activeRoomId && rooms.has(activeRoomId)) {
      rooms.get(activeRoomId).players.delete(socket.id);
      socket.leave(activeRoomId);
      io.to(activeRoomId).emit('playerLeft', { id: socket.id });
    }
    const room = getOrCreateRoom(cleanRoom, mode, timePreset);
    activeRoomId = cleanRoom;
    socket.join(cleanRoom);

    const playerObj = {
      id: socket.id,
      name: String(name).slice(0, 16),
      color,
      x: 0, y: 0, z: 0, heading: 0, speed: 0, steer: 0, braking: false, nitro: false, lap: 1, progress: 0
    };
    room.players.set(socket.id, playerObj);

    socket.emit('roomJoined', {
      roomId: cleanRoom,
      mode: room.mode,
      timePreset: room.timePreset,
      selfId: socket.id,
      players: Array.from(room.players.values())
    });
    socket.to(cleanRoom).emit('playerJoined', playerObj);
  });

  socket.on('stateUpdate', (state) => {
    if (!activeRoomId || !rooms.has(activeRoomId)) return;
    const room = rooms.get(activeRoomId);
    const p = room.players.get(socket.id);
    if (!p) return;
    Object.assign(p, {
      x: Number(state.x) || 0,
      y: Number(state.y) || 0,
      z: Number(state.z) || 0,
      heading: Number(state.heading) || 0,
      speed: Number(state.speed) || 0,
      steer: Number(state.steer) || 0,
      braking: Boolean(state.braking),
      nitro: Boolean(state.nitro),
      lap: Number(state.lap) || 1,
      progress: Number(state.progress) || 0
    });
    socket.to(activeRoomId).emit('playerMoved', p);
  });

  socket.on('chat', (msg) => {
    if (!activeRoomId || !rooms.has(activeRoomId)) return;
    const p = rooms.get(activeRoomId).players.get(socket.id);
    if (!p) return;
    io.to(activeRoomId).emit('chatMessage', {
      name: p.name,
      text: String(msg || '').slice(0, 120),
      ts: Date.now()
    });
  });

  socket.on('disconnect', () => {
    if (!activeRoomId || !rooms.has(activeRoomId)) return;
    const room = rooms.get(activeRoomId);
    room.players.delete(socket.id);
    socket.to(activeRoomId).emit('playerLeft', { id: socket.id });
    if (room.players.size === 0) rooms.delete(activeRoomId);
  });
});

server.listen(PORT, () => {
  console.log(`APEX Full-Stack Server running at http://localhost:${PORT}`);
});
