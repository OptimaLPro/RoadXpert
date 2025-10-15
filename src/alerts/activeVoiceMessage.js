import { classToRoiTypeMap } from "./roiMap";

export const classMessageMap = {
  "בן אדם": "Warning: person detected!",
  מכונית: "Warning: vehicle detected!",
  אופניים: "Warning: bicycle detected!",
  אופנוע: "Warning: motorcycle detected!",
  אוטובוס: "Warning: bus detected!",
  משאית: "Warning: truck detected!",
  "רמזור אדום": "Warning: red traffic light ahead!",
  "רמזור ירוק": "Warning: green traffic light ahead!",
  "רמזור לא זמין": "Warning: traffic light not available!",
  בור: "Warning: hole ahead!",
};

const roiMessageMap = {
  topScreen: "Warning: object detected up ahead!",
  pathway: "Caution: obstacle on your path!",
};

function speakText(text) {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  } else {
    alert(text);
  }
}

function playMp3(url) {
  const audio = new Audio(url);
  audio.play().catch(() => {
    // fallback beep
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 800;
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
  });
}

export function activeVoiceMessage(className, voiceModes, getClassIdFromName) {
  // first get the class ID so we can look up the chosen mode
  const classId = getClassIdFromName(className);
  const mode = voiceModes[classId] || "speech";

  
  // decide what text to speak if it's TTS
  let text;
  if (className in classMessageMap) {
    text = classMessageMap[className];
  } else {
    const roiType = classToRoiTypeMap[className];
    text = roiMessageMap[roiType] || `Alert: detected ${className}`;
  }

  if (mode === "speech") {
    return speakText(text);
  } else {
    // mode is something like "sounds/Cheers.mp3"
    return playMp3(mode);
  }
}
