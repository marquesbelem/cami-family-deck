/* Scanner por câmera (heurística de cor dominante de cada carta) */
(function () {
  const { CFG } = DK;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 48;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  let stream = null, timer = null;

  function inRange(h, [a, b]) { return h >= a && h <= b; }
  function rgb2hsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
    return [h, mx ? d / mx : 0, mx];
  }

  DK.Scanner = {
    active: false,
    async start(video, onFrame) {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      video.srcObject = stream; await video.play().catch(() => {});
      this.active = true;
      const k = CFG.scan.camera;
      timer = setInterval(() => {
        if (video.readyState < 2) return;
        cx.drawImage(video, 0, 0, 64, 48);
        const d = cx.getImageData(0, 0, 64, 48).data, n = d.length / 4;
        const count = { samantha: 0, alice: 0, arthur: 0 };
        for (let i = 0; i < d.length; i += 4) {
          const [h, s, v] = rgb2hsv(d[i], d[i + 1], d[i + 2]);
          for (const id in k.colors) {
            const c = k.colors[id];
            if (s >= c.sat && v >= c.val && inRange(h, c.hue)) count[id]++;
          }
        }
        const present = {};
        for (const id in count) present[id] = count[id] / n >= k.minFraction;
        onFrame(present);
      }, k.intervalMs);
    },
    stop() {
      clearInterval(timer); timer = null; this.active = false;
      if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    }
  };
})();
