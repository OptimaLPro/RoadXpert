export const ensureVoicesReady = () =>
  new Promise((resolve) => {
    const synth = window.speechSynthesis;
    if (!synth) return resolve([]);
    const voices = synth.getVoices();
    if (voices && voices.length) return resolve(voices);
    const onChange = () => {
      synth.removeEventListener("voiceschanged", onChange);
      resolve(synth.getVoices());
    };
    synth.addEventListener("voiceschanged", onChange);
    setTimeout(() => resolve(synth.getVoices()), 500);
  });

export const warmupSpeech = async (voiceName) => {
  const synth = window.speechSynthesis;
  if (!synth) return;
  await ensureVoicesReady();
  synth.cancel();
  const u = new SpeechSynthesisUtterance(" ");
  if (voiceName) {
    const v = synth.getVoices().find((x) => x.name === voiceName);
    if (v) u.voice = v;
  }
  await new Promise((r) => setTimeout(r, 50));
  synth.speak(u);
};

export const warmupAudio = async (sampleUrl = "/sounds/DinDin.mp3") => {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      const ctx = new Ctx();
      if (ctx.state === "suspended") await ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.value = 0.0001;
      osc.start();
      osc.stop(ctx.currentTime + 0.03);
    }
  } catch {}
  try {
    const a = new Audio(sampleUrl);
    a.volume = 0;
    await a.play().catch(() => {});
    a.pause();
    a.currentTime = 0;
  } catch {}
};
