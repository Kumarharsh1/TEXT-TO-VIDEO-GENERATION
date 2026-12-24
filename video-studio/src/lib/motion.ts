/** Camera motion over a still image, recorded in the browser. This is not AI video. */
export async function motionVideo(image: string, width: number, height: number, seconds: number, prompt: string): Promise<string> {
  const img = new Image();
  img.src = image;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d")!;
  const type = ["video/webm;codecs=vp9", "video/webm", "video/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
  if (!type) throw new Error("This browser cannot record video. Try Chrome or Firefox.");
  const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  const stopped = new Promise((r) => (recorder.onstop = r));

  const pan = /left/i.test(prompt) ? -1 : /right/i.test(prompt) ? 1 : 0;
  const out = /zoom out|pull back/i.test(prompt);
  const cover = Math.max(width / img.width, height / img.height);
  const total = seconds * 1000;
  const draw = (t: number) => {
    const p = Math.min(t / total, 1);
    const zoom = out ? 1.25 - 0.2 * p : 1.05 + 0.2 * p;
    const w = img.width * cover * zoom;
    const h = img.height * cover * zoom;
    const spare = (w - width) / 2;
    g.drawImage(img, -spare - pan * spare * (2 * p - 1), -(h - height) / 2, w, h);
  };
  draw(0);
  recorder.start();
  const start = performance.now();
  await new Promise<void>((done) => {
    const frame = () => {
      const t = performance.now() - start;
      draw(t);
      if (t < total) requestAnimationFrame(frame);
      else done();
    };
    requestAnimationFrame(frame);
  });
  recorder.stop();
  await stopped;
  return URL.createObjectURL(new Blob(chunks, { type }));
}
