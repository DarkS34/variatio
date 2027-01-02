import type { Translate } from "@/lib/i18n";

export const SUBJECTS = ["programming", "physics", "biology", "language"] as const;
export type Subject = (typeof SUBJECTS)[number];
export const TOPICS = [0, 1, 2] as const;
export type Topic = (typeof TOPICS)[number];
export const VARIANTS = [0, 1, 2, 3, 4, 5] as const;
export type Variant = (typeof VARIANTS)[number];

export const SYMBOLS = {
  programming: ["if", "for", "//"],
  physics: ["v", "d", "t"],
  biology: ["01", "02", "03"],
  language: ["N", "V", "Adj"],
};

type T = Translate["t"];

interface Exercise {
  question: string;
  body: string;
  chain?: string[];
  values: string[];
  solution: string;
}

/** Keep the correct answer at index zero; rotate its position only when displaying it. */
export function exercise(t: T, subject: Subject, topic: Topic, open: boolean, n: Variant): Exercise {
  switch (subject) {
    case "programming": return python(t, topic, open, n);
    case "physics": return physics(t, topic, open, n);
    case "biology": return biology(t, topic, open, n);
    case "language": return language(t, topic, open, n);
  }
}

function python(t: T, topic: Topic, open: boolean, n: Variant): Exercise {
  const question = t(open ? "landing.example.programming.open" : "landing.example.programming.statement");
  function program(lines: string[], values: number[], reason: string) {
    return { question, body: lines.join("\n"), values: values.map(String), solution: `${reason} = ${values[0]}.` };
  }
  if (topic === 0) {
    const x = [7, 4, 5, 9, 3, 6][n];
    const k = [3, 2, 4, 2, 1, 5][n];
    const op = n % 2 ? " < 5" : " > 5";
    const yes = n % 2 ? x < 5 : x > 5;
    const branch = t(yes ? "landing.example.programming.true" : "landing.example.programming.false", { condition: x + op });
    return program(
      [`x = ${x}`, "if x" + op + ":", `    x += ${k}`, "else:", `    x -= ${k}`, "print(x)"],
      [yes ? x + k : x - k, x, yes ? x - k : x + k],
      `${branch} ${x} ${yes ? "+" : "−"} ${k}`,
    );
  }
  if (topic === 1) {
    const limit = 3 + n % 3;
    const base = n + 1;
    const sum = (limit * (limit + 1)) / 2;
    const terms = [base, ...Array.from({ length: limit }, (_, i) => i + 1)];
    return program(
      [`s = ${base}`, `for i in range(1, ${limit + 1}):`, "    s += i", "print(s)"],
      [sum + base, sum, sum + base + 1],
      `${t("landing.example.programming.range")} ${terms.join(" + ")}`,
    );
  }
  const a = [17, 23, 19, 32, 14, 26][n];
  const b = [5, 4, 6, 5, 4, 7][n];
  const q = Math.floor(a / b);
  return program(
    [`x = ${a}`, `q = x // ${b}`, "print(q)"],
    [q, a % b, q + 1],
    `${t("landing.example.programming.division")} ${a} = ${b} × ${q} + ${a % b}. ${a} // ${b}`,
  );
}

function physics(t: T, topic: Topic, open: boolean, n: Variant): Exercise {
  const v = [6, 5, 8, 7, 4, 9][n];
  const s = [15, 20, 12, 10, 30, 16][n];
  const d = v * s;
  const formula = [`v = d / t = ${d} m / ${s} s`, `d = v × t = ${v} m/s × ${s} s`, `t = d / v = ${d} m / (${v} m/s)`][topic];
  const result = [v, d, s][topic];
  const delta = topic === 1 ? v : 2;
  const unit = ["m/s", "m", "s"][topic];
  const values = [result, result + delta, result - delta].map((x) => `${x} ${unit}`);
  const statement = t(`landing.example.physics.case${topic}`, { d, s, v });
  return {
    question: t(`landing.example.physics.question${topic}`),
    body: open ? statement + " " + t("landing.example.physics.show") : statement,
    values,
    solution: `${formula} = ${values[0]}.`,
  };
}

function biology(t: T, topic: Topic, open: boolean, n: Variant): Exercise {
  const chain = [
    t(`landing.example.biology.producer${n}`),
    t(`landing.example.biology.herbivore${n}`),
    t(`landing.example.biology.predator${n}`),
  ];
  return {
    question: t(`landing.example.biology.question${topic}`),
    body: t(open ? "landing.example.biology.explain" : "landing.example.biology.chain"),
    chain,
    values: [...chain.slice(topic), ...chain.slice(0, topic)],
    solution: `${chain[topic]}. ${t(`landing.example.biology.reason${topic}`)}`,
  };
}

function language(t: T, topic: Topic, open: boolean, n: Variant): Exercise {
  const noun = t(`landing.example.language.noun${n}`);
  const verb = t(`landing.example.language.verb${n}`);
  const adjective = t(`landing.example.language.adjective${n}`);
  const words = [noun, verb, adjective];
  const question = t(`landing.example.language.question${topic}`);
  return {
    question: open ? question + " " + t("landing.example.language.justify") : question,
    body: t(`landing.example.language.sentence${n}`),
    values: [...words.slice(topic), ...words.slice(0, topic)],
    solution: t(`landing.example.language.reason${topic}`, { noun, verb, adjective }),
  };
}
