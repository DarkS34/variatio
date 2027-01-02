import "./i18n";

import { beforeAll, describe, expect, it } from "vitest";

import { ensureCatalogue, translator } from "@/lib/i18n";

import { exercise, SUBJECTS, TOPICS, VARIANTS } from "./examples";

beforeAll(() => ensureCatalogue("en"));

describe.each(["es", "en"] as const)("study examples in %s", (language) => {
  const { t } = translator(language);

  it.each(SUBJECTS)("offers six variants of every topic and format in %s", (subject) => {
    for (const topic of TOPICS) {
      const statements = new Set<string>();
      for (const variant of VARIANTS) {
        const test = exercise(t, subject, topic, false, variant);
        const open = exercise(t, subject, topic, true, variant);
        expect(new Set(test.values).size).toBe(3);
        expect(test.solution).toContain(test.values[0]);
        expect(open.solution).toEqual(test.solution);
        expect(open.values).toEqual(test.values);
        expect([test.question, test.body]).not.toEqual([open.question, open.body]);
        expect(JSON.stringify([test, open])).not.toMatch(/landing\.example\.|\{\w+\}/);
        statements.add(test.body + test.chain?.join());
      }
      expect(statements.size).toBe(6);
    }
  });

  it("uses the same distance, speed and time across physics questions", () => {
    for (const variant of VARIANTS) {
      const [v, d, s] = TOPICS.map((topic) =>
        parseFloat(exercise(t, "physics", topic, false, variant).values[0])
      );
      expect(v * s).toBe(d);
    }
  });

  it("follows the branch and excludes the upper bound", () => {
    expect(VARIANTS.map((n) => exercise(t, "programming", 0, false, n).values[0])).toEqual(["10", "6", "1", "7", "2", "1"]);
    expect(VARIANTS.map((n) => exercise(t, "programming", 1, false, n).values[0])).toEqual(["7", "12", "18", "10", "15", "21"]);
  });
});
