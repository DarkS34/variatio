import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { StepCounter } from "@/components/StepCounter";
import { doorsGrouped, stepStates, STUDENT_READS, usesFor } from "@/lib/steps";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { ChoicePill } from "./choice";
import { Tabs } from "./tabs";

describe("Cobalto controls", () => {
  it("announces partial selection even when the select-all box is disabled", () => {
    const html = render(h(Checkbox, {
      label: "All files", checked: false, indeterminate: true, disabled: true, onCheckedChange() {},
    }));
    expect(html).toContain('aria-checked="mixed"');
    expect(html).toContain('aria-label="All files"');
    expect(html).toContain('disabled=""');
  });

  it("names an icon action and keeps a choice distinct from a submit button", () => {
    expect(render(h(Button, { size: "icon", "aria-label": "Close" }))).toContain('aria-label="Close"');
    const radio = render(h(ChoicePill, { chosen: true }, "English"));
    expect(radio).toContain('role="radio" aria-checked="true"');
    expect(radio).toContain('type="button"');
  });

  it("keeps exactly one tab in the focus order across a separator", () => {
    const items = [{ value: "a", label: "A" }, { value: "b", label: "B", separated: true }];
    const html = render(h(Tabs, { items, value: "b", onChange() {} }));
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-selected="true" tabindex="0"[^>]*>B</);
    expect(html).toMatch(/aria-selected="false" tabindex="-1"[^>]*>A</);
  });
});

describe("navigation indicators", () => {
  it("only fills the next step and replaces its number during a run", () => {
    const states = stepStates([], true);
    expect(states).toEqual(["done", "now", "later"]);
    const html = states.map((state, index) => render(h(StepCounter, { state, n: String(index + 1) })));
    expect(html[0]).toContain("lucide-check");
    expect(html[1]).toContain("bg-attention-fill");
    expect(html[2]).not.toContain("bg-attention-fill");
    expect(render(h(StepCounter, { state: "now", busy: true, n: "2" }))).toContain("lucide-loader");
  });

  it("keeps the two student readings separate from grouped functions", () => {
    expect(STUDENT_READS.map((item) => item.path)).toEqual(["/prepare/graph", "/prepare/bank"]);
    const doors = usesFor({ evaluation: true, tutor: true, chat: true, generate: true });
    expect(doorsGrouped(doors)).toBe(true);
    expect(doorsGrouped(doors.slice(0, 3))).toBe(false);
  });
});
