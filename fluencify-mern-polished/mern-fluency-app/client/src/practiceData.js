import { PASSAGES } from "./passages.js";

// Exercises keyed by fluency metric (same keys as the score breakdown). Supportive, general-purpose techniques,
// not a clinical programme.
export const EXERCISES = {
  block_frequency: {
    title: "Gentle onset and controlled speaking",
    why: "Words got stuck before they came out. Starting softly and breathing out first reduces tension at the start of words.",
    steps: ["Breathe in, then let a little air out before you speak.", "Start the first word softly, like a quiet sigh turning into the sound.", "Read two sentences aloud slowly, pausing at each comma.", "Record yourself reading a passage using the same soft starts."],
    prompt: "Read the passage with soft, easy starts to your words. Keep the pace slow and controlled.",
  },
  prolongation_ratio: {
    title: "Light contacts and smooth transitions",
    why: "Some sounds were stretched. Touching the lips, tongue and teeth lightly helps you glide into the next sound.",
    steps: ["Say a few words that start with p, b, t or d using very light lips and tongue.", "Move straight into the next sound without holding the first.", "Read a short passage in small phrases, gliding between words."],
    prompt: "Read the passage using light touches on each sound and glide from word to word.",
  },
  repetition_rate: {
    title: "Pause and continue",
    why: "Sounds or words were repeated. Pausing briefly and continuing forward breaks the repeat loop.",
    steps: ["When you notice a repeat, stop for one calm breath.", "Say the word once, slowly, and move on.", "Practise with a passage, deliberately pausing after each phrase."],
    prompt: "Read the passage in short phrases. Pause after each phrase and continue calmly if you repeat anything.",
  },
  speech_rate_stability: {
    title: "Steady pacing",
    why: "Your speaking pace changed a lot. A steady, slightly slower rhythm makes speech easier to control.",
    steps: ["Tap your finger once per phrase to keep a steady beat.", "Read at about 80% of your normal speed.", "Keep the same pace from start to finish, even on harder words."],
    prompt: "Read the passage at one steady, slightly slower pace from beginning to end.",
  },
  pause_regularity: {
    title: "Planned phrase pauses",
    why: "Your pauses were uneven. Planning pauses at natural phrase boundaries makes speech feel more even.",
    steps: ["Mark a slash after each comma and full stop in the passage.", "Pause for about one second at every slash.", "Read the passage using exactly those pauses."],
    prompt: "Read the passage pausing for about one second at each comma and full stop.",
  },
  smoothness: {
    title: "Phrasing and soft linking",
    why: "Flow was uneven. Speaking in short word groups linked softly keeps speech continuous.",
    steps: ["Group the sentence into 3 to 5 word chunks.", "Link the end of one word into the start of the next.", "Read the passage chunk by chunk, then once more without stopping."],
    prompt: "Read the passage in short word groups, linking each group smoothly to the next.",
  },
  recovery_speed: {
    title: "Calm recovery",
    why: "After a hesitation it took you a while to continue. Practising a calm restart builds confidence.",
    steps: ["Pick a sentence and stop in the middle on purpose.", "Take one breath and carry on from where you stopped.", "Repeat with three different sentences."],
    prompt: "Read the passage. If you hesitate, take one breath and carry on from the same spot instead of starting over.",
  },
};

export const STARTER = {
  title: "Build your baseline",
  why: "You don't have a reliable recording yet. Read a passage for 20 to 30 seconds to get a first personalised plan.",
  steps: ["Choose a quiet place.", "Read the passage at a comfortable pace.", "Record at least 20 seconds."],
  prompt: "Read the passage aloud at your own comfortable pace.",
};

export const PICTURES = [
  { id: "beach", scene: "🏖️ 🧒 🐕 ⛱️ 🌊", text: "A child and a dog playing on a sunny beach." },
  { id: "kitchen", scene: "🍳 👩‍🍳 🥕 🍅 🍞", text: "Someone cooking breakfast in a busy kitchen." },
  { id: "park", scene: "🌳 🚲 🧑‍🤝‍🧑 🦆 ⛲", text: "Friends cycling past a pond in the park." },
  { id: "rain", scene: "🌧️ ☂️ 🚌 🏙️ 🧥", text: "People waiting at a bus stop on a rainy day." },
  { id: "market", scene: "🛒 🍎 🥭 👨‍🌾 🧺", text: "A fruit seller and customers at a street market." },
  { id: "school", scene: "🏫 📚 ✏️ 🧑‍🏫 🎒", text: "Students arriving at school in the morning." },
];

export const TOPICS = [
  { id: "weekend", prompt: "Talk about what you usually do at the weekend." },
  { id: "food", prompt: "Talk about your favourite food and how it is made." },
  { id: "hometown", prompt: "Talk about the place where you grew up." },
  { id: "hobby", prompt: "Talk about a hobby you enjoy and why." },
  { id: "friend", prompt: "Talk about a friend or family member you admire." },
  { id: "trip", prompt: "Talk about a place you would like to visit." },
];

export const QUESTIONS = [
  { id: "morning", prompt: "What did you do this morning?" },
  { id: "weather", prompt: "How is the weather today, and how does it make you feel?" },
  { id: "meal", prompt: "What was the last meal you ate? Describe it." },
  { id: "learn", prompt: "What is one thing you learned recently?" },
  { id: "plan", prompt: "What are your plans for tomorrow?" },
  { id: "advice", prompt: "What advice would you give a new student in your class?" },
];

const pick = (arr, n) => arr[((n % arr.length) + arr.length) % arr.length];
export const dayNumber = (d = new Date()) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
export const dayString = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Four short tasks per day, same for everyone on a given date (rotates daily).
export function dailyTasks(d = new Date()) {
  const n = dayNumber(d);
  const p = pick(PASSAGES, n);
  const pic = pick(PICTURES, n);
  const t = pick(TOPICS, n);
  const q = pick(QUESTIONS, n);
  return [
    { id: `read-${p.id}`, type: "Read a paragraph", title: p.title, prompt: "Read this paragraph aloud at your own pace.", body: p.text, target: "20–30 seconds" },
    { id: `picture-${pic.id}`, type: "Describe a picture", title: "Describe the scene", prompt: "Describe what you see and what might be happening.", scene: pic.scene, body: pic.text, target: "15–30 seconds" },
    { id: `topic-${t.id}`, type: "Speak about a familiar topic", title: "Familiar topic", prompt: t.prompt, target: "30 seconds" },
    { id: `question-${q.id}`, type: "Answer a simple question", title: "Quick question", prompt: q.prompt, target: "15–20 seconds" },
  ];
}

// Look up any task (daily or personalised) by id so the Record page can show its prompt.
export function findTask(id, d = new Date()) {
  if (!id) return null;
  const daily = dailyTasks(d).find((t) => t.id === id);
  if (daily) return daily;
  if (id.startsWith("focus-")) {
    const ex = EXERCISES[id.slice(6)];
    if (ex) return { id, type: "Personalised exercise", title: ex.title, prompt: ex.prompt, body: PASSAGES[dayNumber(d) % PASSAGES.length].text, target: "20–30 seconds" };
  }
  return null;
}
