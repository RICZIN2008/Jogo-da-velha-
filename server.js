const WebSocket = require("ws");
const wss = new WebSocket.Server({ port: process.env.PORT || 3000 });

const rooms = {};

function send(roomId, data) {
  const room = rooms[roomId];
  if (!room) return;

  room.players.forEach(p => {
    if (p.readyState === 1) {
      p.send(JSON.stringify(data));
    }
  });
}

function checkWin(b) {
  const win = [
    [0,1,2],[3,4,5],[6,7,8],
    [0,3,6],[1,4,7],[2,5,8],
    [0,4,8],[2,4,6]
  ];

  for (const [a,b1,c] of win) {
    if (b[a] && b[a] === b[b1] && b[a] === b[c]) return b[a];
  }

  if (b.every(v => v)) return "draw";
  return null;
}

wss.on("connection", (ws) => {

  ws.on("message", (msg) => {
    const data = JSON.parse(msg);

    if (data.type === "join") {
      const id = data.room;

      if (!rooms[id]) {
        rooms[id] = {
          players: [],
          board: Array(9).fill(""),
          turn: "X",
          locked: false
        };
      }

      const room = rooms[id];

      if (room.players.length >= 2) {
        ws.send(JSON.stringify({ type: "full" }));
        return;
      }

      ws.room = id;

      // X primeiro, O segundo
      ws.symbol = room.players.length === 0 ? "X" : "O";

      room.players.push(ws);

      send(id, {
        type: "lobby",
        players: room.players.length
      });

      if (room.players.length === 2) {
        room.locked = true;

        send(id, {
          type: "start",
          turn: "X"
        });
      }
    }

    if (data.type === "move") {
      const room = rooms[ws.room];
      if (!room || !room.locked) return;

      room.board = data.board;
      room.turn = data.turn;

      const result = checkWin(room.board);

      if (result) {
        send(ws.room, {
          type: "end",
          result
        });

        setTimeout(() => {
          room.board = Array(9).fill("");
          room.turn = "X";
          room.locked = true;

          send(ws.room, { type: "reset" });
        }, 5000);
      }

      send(ws.room, {
        type: "update",
        board: room.board,
        turn: room.turn
      });
    }
  });

  ws.on("close", () => {
    const id = ws.room;
    if (!id || !rooms[id]) return;

    rooms[id].players = rooms[id].players.filter(p => p !== ws);

    if (rooms[id].players.length === 0) {
      delete rooms[id];
    } else {
      send(id, {
        type: "lobby",
        players: rooms[id].players.length
      });
    }
  });

});

console.log("server online");