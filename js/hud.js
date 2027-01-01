// Round minimap and the Earth hologram
const Hud = {
  RANGE: 150,   // metres from the centre to the edge of the map

  update(time, state) {
    const map = document.getElementById('minimap'), holo = document.getElementById('holo');
    map.hidden = state !== 'playing' || filming();
    holo.hidden = state !== 'playing' || Story.stage !== 'radio';
    if (!map.hidden) this.drawMap(map.getContext('2d'));
    if (!holo.hidden) this.drawHolo(holo.getContext('2d'), time);
  },

  drawMap(c) {
    const R = 90, k = R / this.RANGE, P = Player.pos;
    const cos = Math.cos(Player.yaw), sin = Math.sin(Player.yaw);
    c.clearRect(0, 0, 180, 180);
    c.fillStyle = 'rgba(10,30,45,.75)';
    c.strokeStyle = '#7fd0ff';
    c.lineWidth = 2;
    c.beginPath(); c.arc(R, R, R - 2, 0, 7); c.fill(); c.stroke();
    c.lineWidth = 1;
    c.beginPath(); c.arc(R, R, R / 2, 0, 7); c.stroke();

    // World position to map position (the way you face is up)
    const dot = (x, z, colour, size, keep) => {
      const dx = x - P.x, dz = z - P.z;
      let px = (dx * cos - dz * sin) * k, py = (dx * sin + dz * cos) * k;
      const d = Math.hypot(px, py), max = R - 7;
      if (d > max) {
        if (!keep) return;       // important things stay on the rim
        px *= max / d; py *= max / d;
      }
      c.fillStyle = colour;
      c.beginPath(); c.arc(R + px, R + py, size, 0, 7); c.fill();
    };
    Level.climbable.forEach(t => dot(t.x, t.z, '#d9a93a', 2));
    dot(0, 160, '#ffffff', 5, true);                                   // ship
    const herd = Animals.bulls[0].g.position;
    dot(herd.x, herd.z, '#ff9d4d', 4, true);
    Robots.list.forEach(r => dot(r.position.x, r.position.z, r.userData.broken ? '#667' : '#55e6ff', 2.5));
    Squad.list.filter(s => !s.dead).forEach(s => dot(s.g.position.x, s.g.position.z, '#6dff8a', 3.5));
    if (Story.beast.visible && Story.hp > 0) dot(Story.beast.position.x, Story.beast.position.z, '#ff3b3b', 6, true);
    if (Trap.cage.visible) dot(Trap.cage.position.x, Trap.cage.position.z, '#c9d4ff', 5, true);
    if (Trap.young) dot(Trap.young.position.x, Trap.young.position.z, '#ff3b3b', 4, true);
    if (Drone.revealed()) Drone.SITES.forEach((n, i) => dot(n[0], n[1], i < Nests.done ? '#666' : '#c77dff', 6, true));
    Nests.foes.forEach(f => dot(f.g.position.x, f.g.position.z, '#ff3b3b', 3));
    dot(P.x, P.z - 100000, '#ffffff', 2, true);                        // north
    c.fillStyle = '#fff';
    c.beginPath(); c.moveTo(R, R - 7); c.lineTo(R + 5, R + 5); c.lineTo(R - 5, R + 5); c.fill();
  },

  drawHolo(c, time) {
    const talking = Story.showing && Story.lines[0] && Story.lines[0][0] === 'Earth';
    c.clearRect(0, 0, 200, 240);
    c.globalAlpha = 0.8 + Math.random() * 0.2;         // flicker
    c.strokeStyle = c.fillStyle = talking ? '#8ff4ff' : '#3f9fc4';
    c.lineWidth = 2;
    // Head with turning grid lines, neck and shoulders
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.ellipse(100, 80, Math.abs(Math.sin(time + i * 0.63)) * 36 + 1, 46, 0, 0, 7);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(40, 185); c.quadraticCurveTo(50, 135, 85, 130); c.lineTo(85, 120);
    c.moveTo(115, 120); c.lineTo(115, 130); c.quadraticCurveTo(150, 135, 160, 185);
    c.lineTo(40, 185); c.stroke();
    if (talking) for (let x = 0; x < 9; x++) {          // voice bars
      const h = 3 + Math.abs(Math.sin(time * 14 + x * 1.7)) * 16;
      c.fillRect(66 + x * 8, 165 - h, 4, h);
    }
    for (let y = (time * 30) % 6; y < 190; y += 6) c.fillRect(20, y, 160, 0.5);   // scan lines
    c.font = '16px "Chakra Petch", sans-serif';
    c.textAlign = 'center';
    c.fillText('EARTH COMMAND', 100, 212);
    c.fillText(talking ? 'RECEIVING' : 'TRANSMITTING', 100, 232);
    c.globalAlpha = 1;
  }
};