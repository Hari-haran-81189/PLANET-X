// All textures are painted on a canvas in code (no image files needed)
const Textures = {
  make(size, paint, repeat = 1) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    paint(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = 8;   // keeps the ground sharp far away
    return t;
  },

  // Random dots of light and dark, wrapped so the tile has no seams
  speckle(g, size, count, maxR, shades) {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * size, y = Math.random() * size;
      const r = 1 + Math.random() * maxR;
      g.fillStyle = shades[i % shades.length];
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
        g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill();
      }
    }
  },

  ground() {
    return this.make(512, (g, s) => {
      g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, s, s);
      this.speckle(g, s, 140, 34, ['rgba(255,255,255,.14)', 'rgba(60,60,60,.10)']);
      this.speckle(g, s, 2500, 3, ['rgba(40,40,40,.28)', 'rgba(255,255,255,.35)']);
      // Grass blades
      for (let i = 0; i < 2600; i++) {
        const x = Math.random() * s, y = Math.random() * s;
        g.strokeStyle = i % 2 ? 'rgba(255,255,255,.4)' : 'rgba(30,50,30,.35)';
        g.beginPath(); g.moveTo(x, y);
        g.lineTo(x + Math.random() * 6 - 3, y - 4 - Math.random() * 8); g.stroke();
      }
    }, 240);   // one tile covers 5 x 5 metres
  },

  rock() {
    return this.make(256, (g, s) => {
      g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, s, s);
      this.speckle(g, s, 90, 22, ['rgba(255,255,255,.2)', 'rgba(30,30,30,.18)']);
      this.speckle(g, s, 900, 3, ['rgba(20,20,20,.4)', 'rgba(255,255,255,.4)']);
      g.strokeStyle = 'rgba(30,20,40,.55)'; g.lineWidth = 2;
      for (let i = 0; i < 14; i++) {   // cracks
        let x = Math.random() * s, y = Math.random() * s;
        g.beginPath(); g.moveTo(x, y);
        for (let j = 0; j < 5; j++) {
          x += Math.random() * 30 - 15; y += Math.random() * 26 - 8;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    });
  },

  hull() {
    return this.make(256, (g, s) => {
      g.fillStyle = '#c6ccd8'; g.fillRect(0, 0, s, s);
      this.speckle(g, s, 600, 3, ['rgba(60,70,90,.2)', 'rgba(255,255,255,.3)']);
      g.strokeStyle = '#596075'; g.lineWidth = 3;
      for (let p = 0; p < s; p += 64) g.strokeRect(p, -2, 64, s / 2), g.strokeRect(p - 32, s / 2, 64, s / 2);
      g.fillStyle = '#d9773f'; g.fillRect(0, s * 0.45, s, 14);
    }, 2);
  },

  bark() {
    return this.make(128, (g, s) => {
      g.fillStyle = '#7a5568'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 180; i++) {
        g.fillStyle = i % 2 ? 'rgba(30,15,25,.45)' : 'rgba(220,180,190,.25)';
        g.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 3, 10 + Math.random() * 30);
      }
    });
  },

  leaves() {
    return this.make(256, (g, s) => {
      g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, s, s);
      this.speckle(g, s, 700, 7, ['rgba(255,255,255,.45)', 'rgba(30,30,30,.3)']);
    }, 2);
  },

  planet() {
    return this.make(512, (g, s) => {
      const tones = ['#f2c9a0', '#e3a982', '#f7dcb8', '#c98a7a', '#eeb894'];
      for (let y = 0, i = 0; y < s; i++) {   // cloud bands
        const h = 8 + Math.random() * 40;
        g.fillStyle = tones[i % tones.length]; g.fillRect(0, y, s, h); y += h;
      }
      this.speckle(g, s, 500, 9, ['rgba(255,240,220,.18)', 'rgba(130,70,80,.14)']);
    });
  },

  ring() {
    return this.make(512, (g, s) => {
      // Circles from the ring's inner edge to its outer edge
      for (let r = s * 0.36; r < s / 2; r += 3) {
        g.strokeStyle = `rgba(220,180,195,${0.2 + Math.random() * 0.75})`;
        g.lineWidth = 3;
        g.beginPath(); g.arc(s / 2, s / 2, r, 0, 7); g.stroke();
      }
    });
  }
};