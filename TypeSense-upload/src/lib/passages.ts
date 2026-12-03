import type { Difficulty, PracticeConfig } from '../types';

// Original practice text written for TypeSense.

const BEGINNER: string[] = [
  'the sun came up over the hills and the town began to wake. a dog ran across the road and a man opened his shop. the air was cool and the sky was clear.',
  'she likes to read a good book on the train. each day she finds a new seat by the window and watches the fields go by. time moves fast when the story is good.',
  'we walked down to the lake after lunch. the water was calm and we could see small fish near the rocks. my friend sat on the dock and told me about his new job.',
  'a small garden can grow a lot of food. plant the seeds in good soil, give them water each morning, and keep the weeds away. in a few weeks you will see green leaves.',
  'the class starts at nine and ends at noon. after that we eat lunch in the hall and talk about our plans. some of us go to the park and some go home to rest.',
  'my old bike has a red frame and a loud bell. i ride it to the store when the weather is nice. it is not fast, but it never lets me down on the way back home.',
  'it rained all night and the streets were wet in the morning. kids jumped in the puddles on the way to school. the clouds left by noon and the sun dried the road.',
  'learning to type well takes a bit of practice each day. keep your hands relaxed, look at the screen, and trust your fingers to find the keys on their own.',
  'there is a quiet cafe near the river where i like to work. the coffee is warm, the music is soft, and nobody minds if you stay for a few hours with a laptop.',
  'the team met on friday to plan the next week. each person shared what they had done and what they would do next. the meeting was short and everyone left happy.',
  'we cooked dinner together and made a big pot of rice and beans. my sister cut the onions while i stirred the sauce. the whole house smelled great by seven.',
  'the moon was bright and the stars were out. we lay on the grass and named the shapes we saw in the sky. it was late, but none of us wanted to go inside.',
];

const INTERMEDIATE: string[] = [
  'Good habits are built in small steps. Instead of practicing for three hours once a week, try fifteen focused minutes every day. Your fingers learn through repetition, not intensity.',
  'The library opened a new study room last month. It has long wooden tables, bright lamps, and plenty of power outlets. Students fill it quickly, so arriving early is a smart move.',
  'When Maya joined the robotics club, she knew almost nothing about motors. By the end of the semester, she was wiring sensors, writing control code, and teaching newer members.',
  'Typing quickly is useful, but typing accurately is essential. Every mistake costs time: you notice it, stop, delete it, and type the word again. Precision is the foundation of speed.',
  'The museum was quieter than expected on Tuesday. We spent an hour in the science wing, where a huge model of the solar system hung from the ceiling and slowly rotated above us.',
  'Before you start a project, write down what "done" looks like. A clear goal helps you decide what to build first, what to skip, and when it is finally time to ship.',
  'Our train was delayed by forty minutes, so we explored the station. There was a small bookshop, a bakery selling fresh bread, and a piano that anyone was allowed to play.',
  'Clean code reads like a well-written paragraph. Each function has one job, names explain intent, and the structure guides the reader from the big picture down to the details.',
  'Last summer, Arjun cycled along the coast for five days. He slept in small guesthouses, ate whatever the locals recommended, and filled an entire notebook with sketches.',
  'Feedback is most useful when it is specific. Instead of saying "this is confusing," explain which part lost you and why. Clear notes help people improve much faster.',
  'The weather changed quickly in the mountains. One moment the sky was blue; the next, heavy clouds rolled over the ridge and the temperature dropped by several degrees.',
  'Some of the best ideas come from combining two unrelated fields. Biology has inspired new materials, music theory has shaped algorithms, and games have changed how we learn.',
];

const ADVANCED: string[] = [
  'In Q3 2025, revenue grew 18.4% year-over-year to $2.73M, while operating costs fell by roughly 6%. The board approved a follow-on round (Series B) at a $41M valuation.',
  'To install the CLI, run `npm install -g typesense-cli@1.4.2`, then export TS_HOME="~/.typesense" and verify the setup with `ts --version`. Expected output: v1.4.2 (build #8812).',
  'The algorithm runs in O(n log n) time and O(n) space; for inputs above 10^6 elements, switch to the streaming variant, which processes chunks of 4,096 items at a time.',
  "Dr. Okafor's paper (pp. 112-147) argues that \"latency, not bandwidth, is the binding constraint\" for 87% of real-world workloads - a claim that sparked heated debate at the conference.",
  'Order #A-7731 shipped on 03/14 via express; the invoice lists 12 units @ $19.99 each, a 15% discount, and $8.50 shipping. Total due: $212.37 (incl. tax), payable within 30 days.',
  'Configure the server with { "port": 8080, "workers": 4, "timeout_ms": 2500 }; if the health check at /api/v2/status returns anything other than 200, roll back immediately.',
  'Photosynthesis converts roughly 1-2% of incident sunlight into chemical energy: 6CO2 + 6H2O -> C6H12O6 + 6O2. The remaining energy is reflected, transmitted, or lost as heat.',
  'Between 1969 and 1972, twelve astronauts walked on the Moon; Apollo 17 (December 7-19, 1972) remains the most recent crewed lunar landing, logging over 75 hours on the surface.',
  'Use regular expressions sparingly: a pattern like ^[A-Z]{3}-\\d{4}$ is readable, but nested quantifiers such as (a+)+ can trigger catastrophic backtracking on adversarial input.',
  'The quarterly survey (n = 1,284) found that 62% of respondents prefer hybrid work, 23% favor fully remote setups, and 15% want to return to the office five days a week.',
  'Peculiar, quixotic, and occasionally exasperating, the professor insisted on handwritten proofs; his rationale? "Keyboards encourage verbosity, whereas pencils demand precision."',
  'At 06:45 UTC, the monitoring dashboard flagged p99 latency spiking to 1,850ms; engineers traced it to a misconfigured cache TTL (set to 0s instead of 300s) and patched it by 07:10.',
];

export const PASSAGES: Record<Difficulty, readonly string[]> = {
  beginner: BEGINNER,
  intermediate: INTERMEDIATE,
  advanced: ADVANCED,
};

/** Vocabulary used to build focused drills for specific weak keys. */
const DRILL_WORDS = (
  'the be to of and a in that have it for not on with he as you do at this but his by from they we say her she or ' +
  'an will my one all would there their what so up out if about who get which go me when make can like time no just ' +
  'him know take people into year your good some could them see other than then now look only come its over think also ' +
  'back after use two how our work first well way even new want because any these give day most us great between need ' +
  'large often hand high place hold turn without stand plan quiet quick question queen quality equal square unique ' +
  'zero zone size amazing puzzle frozen lazy jazz jump joke journey major object enjoy just job keep kind key kitchen ' +
  'market think black thank break expect example extra next text fix box mix value voice visit very never seven every ' +
  'level wave fever deep feel tree green speed street between season leave even here these eleven agree free week ' +
  'yellow young yesterday every really study happy system type early always wrong world write word wave window water ' +
  'bring before both between number problem public believe better become below body brown bright river ride round ' +
  'raise rather ready reason record remember result return right room rule care center close course cover cross ' +
  'focus friend front full fact far father field figure fill final find fire follow force form forward found ' +
  'garden general girl glass going ground group grow guess half happen hard head hear heart heavy help hill history ' +
  'idea image include inside instead interest island issue item listen little local long love lower machine material ' +
  'matter measure middle might minute moment money month morning mountain move music nation nature near notice ' +
  'office often open order paper party pass pattern pay peace period person picture piece point position power ' +
  'press pretty price print process produce program provide pull purpose push simple single sister small smile ' +
  'social soft solve song soon sound south space speak special spell spring start state step still stone stop story ' +
  'strong student subject summer support sure surface table teacher team tell thought through today together ' +
  'travel trouble true trust upon usual valley village warm watch weather west whole wide wild winter wonder ' +
  'yard yes yet zip zoo quiz quite quote equip squeeze liquid pixel exact exit tax relax wax fox oxygen'
)
  .split(' ')
  .filter(Boolean);

/** Small deterministic PRNG so passages can be reproduced from a seed. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(xs: readonly T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Characters needed so even a very fast typist (≈170 WPM) won't run out of text. */
export function targetLength(durationSec: number): number {
  return Math.max(260, Math.ceil((durationSec / 60) * 170 * 5));
}

/** Build a passage by concatenating shuffled paragraphs from the chosen difficulty. */
export function buildPassage(difficulty: Difficulty, durationSec: number, seed: number): string {
  const rand = mulberry32(seed);
  const pool = PASSAGES[difficulty];
  const target = targetLength(durationSec);
  const parts: string[] = [];
  let len = 0;
  while (len < target) {
    for (const p of shuffled(pool, rand)) {
      parts.push(p);
      len += p.length + 1;
      if (len >= target) break;
    }
  }
  return parts.join(' ');
}

/** Density of focus characters in a word (0–1). */
function focusScore(word: string, focus: readonly string[]): number {
  let hits = 0;
  for (const ch of word) if (focus.includes(ch)) hits++;
  return hits / word.length;
}

/**
 * Build a drill rich in the given focus keys (lowercase letters or punctuation).
 * Roughly two thirds of the words contain a focus key.
 */
export function buildDrill(focusKeys: readonly string[], durationSec: number, seed: number): string {
  const focus = focusKeys.map((k) => k.toLowerCase());
  const rand = mulberry32(seed);
  const rich = DRILL_WORDS.filter((w) => focusScore(w, focus) > 0).sort(
    (a, b) => focusScore(b, focus) - focusScore(a, focus),
  );
  const filler = DRILL_WORDS.filter((w) => focusScore(w, focus) === 0);
  const richPool = rich.length ? rich : DRILL_WORDS;
  const target = targetLength(durationSec);
  const words: string[] = [];
  let len = 0;
  while (len < target) {
    const useRich = rand() < 0.68;
    const pool = useRich ? richPool : filler.length ? filler : richPool;
    // bias toward the densest focus words
    const idx = useRich ? Math.floor(rand() ** 1.6 * pool.length) : Math.floor(rand() * pool.length);
    const w = pool[idx];
    words.push(w);
    len += w.length + 1;
  }
  return words.join(' ');
}

export function passageFor(config: PracticeConfig, seed: number): string {
  if (config.focusKeys?.length) return buildDrill(config.focusKeys, config.duration, seed);
  return buildPassage(config.difficulty, config.duration, seed);
}
