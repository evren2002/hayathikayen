// Sesler dosyadan çalınmaz, WebAudio ile üretilir. Ziyaretçi açana kadar hiçbir şey çalmaz.
let audio = null, on = false;

export function toggleSound() {
  on = !on;
  if (on) (audio ||= new AudioContext()).resume();
  return on;
}

function tone(frequency, start, length, volume, type = "sine") {
  const osc = audio.createOscillator(), gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, audio.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + start + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(audio.currentTime + start);
  osc.stop(audio.currentTime + start + length);
}

function noise(length, volume, frequency) {
  const buffer = audio.createBuffer(1, audio.sampleRate * length, audio.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / data.length) ** 2;
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start();
}

export const ring = () => { // eski zil: iki çan, hızlı tokmak
  if (on) for (let i = 0; i < 22; i++) tone(i % 2 ? 1180 : 1420, i * .045, .22, .05, "triangle");
};
export const click = () => { if (on) { noise(.05, .5, 900); tone(140, 0, .08, .2); } };
export const page = () => { if (on) noise(.7, .35, 2400); };
