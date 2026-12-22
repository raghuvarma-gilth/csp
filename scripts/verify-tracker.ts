import assert from "node:assert/strict";
import dsaTopics from "../src/components/practice/dsa-tracker/data/dsaTopics";
import { problemsMap } from "../src/components/practice/dsa-tracker/data/problemsMap";
import quotes from "../src/components/practice/dsa-tracker/data/quotes";

let checks = 0;
function check(cond: unknown, msg: string) {
  assert.ok(cond, msg);
  checks++;
}

// 1. Quotes dataset sanity
check(Array.isArray(quotes) && quotes.length >= 20, "Quotes dataset should contain quotes");
for (const q of quotes) {
  check(q.text.trim().length > 0 && q.author.trim().length > 0, `Invalid quote: ${JSON.stringify(q)}`);
}

// 2. DSA topics structural & link integrity
const seenTopicIds = new Set<string>();
let totalSubtopics = 0;
let totalItems = 0;
let linkedArenaItems = 0;

for (const topic of dsaTopics) {
  check(topic.id.trim().length > 0, "Topic id must be non-empty");
  check(!seenTopicIds.has(topic.id), `Duplicate topic id: ${topic.id}`);
  seenTopicIds.add(topic.id);
  check(topic.title.trim().length > 0, `Missing title on topic ${topic.id}`);
  check(topic.subtopics.length > 0, `Topic ${topic.id} has no subtopics`);

  const seenSubIds = new Set<string>();
  for (const sub of topic.subtopics) {
    totalSubtopics++;
    check(sub.id.trim().length > 0, `Empty subtopic id in ${topic.id}`);
    check(!seenSubIds.has(sub.id), `Duplicate subtopic id ${sub.id} in ${topic.id}`);
    seenSubIds.add(sub.id);

    const children = sub.children ?? [];
    check(children.length > 0, `Subtopic ${topic.id}/${sub.id} has no child problems`);
    for (const item of children) {
      totalItems++;
      check(item.name.trim().length > 0, `Unnamed item in ${topic.id}/${sub.id}`);
      if (item.practiceId) {
        linkedArenaItems++;
        check(
          Boolean(problemsMap[item.practiceId]),
          `Unknown practiceId "${item.practiceId}" referenced in ${topic.id}/${sub.id}`,
        );
      }
    }
  }
}

check(linkedArenaItems >= Object.keys(problemsMap).length, "Every Practice Arena problem should be linked in dsaTopics");

// 3. Practice Arena problemsMap validation (static cases, random tests, and all 4 language starters)
const requiredLanguages = ["python", "cpp", "c", "java"] as const;
const problemEntries = Object.values(problemsMap);
check(problemEntries.length >= 7, `Expected >= 7 Practice Arena problems, got ${problemEntries.length}`);

for (const prob of problemEntries) {
  check(prob.staticTestCases.length >= 3, `${prob.id} should have at least 3 static test cases`);
  for (const tc of prob.staticTestCases) {
    const solved = prob.solve(tc.input).trim();
    check(
      solved === tc.expected.trim(),
      `${prob.id} failed static test "${tc.label}": expected "${tc.expected}", got "${solved}"`,
    );
  }

  for (let i = 0; i < 5; i++) {
    const randInput = prob.generateRandomInput();
    const out = prob.solve(randInput);
    check(typeof out === "string" && out.trim().length > 0, `${prob.id} solver produced empty output on random input`);
  }

  for (const lang of requiredLanguages) {
    check(
      typeof prob.starters[lang] === "string" && prob.starters[lang].trim().length > 20,
      `${prob.id} missing starter template for ${lang}`,
    );
  }
}

console.log(
  `DSA Tracker verification passed: ${dsaTopics.length} topics, ${totalSubtopics} subtopics, ${totalItems} problems, ${problemEntries.length} Arena problems (${linkedArenaItems} topic links), ${checks} checks.`,
);
