import type { ThemeRegistrationRaw } from "shiki";

const palette = {
  foreground: ["#272C2B", "#EAE6DC"],
  background: ["#ECE8DF", "#272D2B"],
  keyword: ["#84612E", "#D2AC73"],
  string: ["#426B50", "#8AB795"],
  number: ["#476D80", "#8CB6C9"],
  function: ["#655039", "#E5C696"],
  operator: ["#595D55", "#BFC3B9"],
  comment: ["#6D675C", "#A6A79D"],
  constant: ["#A4483D", "#E38E7E"],
};

function theme(type: "light" | "dark"): ThemeRegistrationRaw {
  const color = (token: keyof typeof palette) => palette[token][type === "light" ? 0 : 1];
  const rule = (token: keyof typeof palette, ...scope: string[]) => ({
    scope,
    settings: { foreground: color(token) },
  });
  return {
    name: `brief-${type}`,
    type,
    settings: [
      { settings: { foreground: color("foreground"), background: color("background") } },
      rule("keyword", "keyword", "storage"),
      rule("string", "string"),
      rule("function", "entity.name.function", "support.function", "meta.function-call.identifier"),
      rule("operator", "keyword.operator", "punctuation.separator"),
      rule("constant", "constant", "variable.other.constant"),
      rule("number", "constant.numeric"),
      rule("comment", "comment", "punctuation.definition.comment"),
    ],
  };
}

export const latchThemes = { light: theme("light"), dark: theme("dark") };
