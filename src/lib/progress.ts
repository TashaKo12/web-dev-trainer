import { loadJSON, saveJSON } from "./storage";

export type TrainerId =
  | "html-structure"
  | "box-model"
  | "flexbox"
  | "selectors"
  | "dom-access"
  | "js-functions"
  | "typography"
  | "pseudo-classes"
  | "tables"
  | "page-layout"
  | "image-paths"
  | "tags-attributes"
  | "links"
  | "backgrounds"
  | "shadows"
  | "headings"
  | "paragraphs"
  | "lists"
  | "div-classes"
  | "id-attribute"
  | "images"
  | "css-intro"
  | "text-color"
  | "background-color"
  | "text-align"
  | "buttons"
  | "semantic-tags"
  | "form-basics"
  | "form-fields"
  | "input-types"
  | "font-size"
  | "font-weight"
  | "border"
  | "gradient"
  | "reset-box-sizing"
  | "grid"
  | "opacity"
  | "transitions"
  | "python-print"
  | "python-input"
  | "python-variables"
  | "python-if"
  | "python-logic"
  | "python-for"
  | "python-while"
  | "python-types"
  | "python-strings"
  | "python-lists"
  | "python-functions"
  | "python-string-methods"
  | "python-list-methods"
  | "python-dicts"
  | "python-modules"
  | "python-packages"
  | "jsc-log"
  | "jsc-prompt"
  | "jsc-variables"
  | "jsc-types"
  | "jsc-if"
  | "jsc-logic"
  | "jsc-for"
  | "jsc-while"
  | "jsc-strings"
  | "jsc-string-methods"
  | "jsc-arrays"
  | "jsc-array-methods"
  | "jsc-objects"
  | "jsc-functions"
  | "jsc-builtins"
  | "jsc-npm"
  | "sql-intro"
  | "sql-lifecycle"
  | "sql-algebra"
  | "sql-design"
  | "sql-setup"
  | "sql-types"
  | "sql-tables"
  | "sql-crud"
  | "sql-final"
  | "css-sizes"
  | "text-decoration"
  | "font-style"
  | "position-fixed"
  | "css-units"
  | "design-palette"
  | "max-size"
  | "list-style"
  | "multi-page"
  | "hover-picture"
  | "page-parts";

export type TrainerProgress = {
  score: number;
  total: number;
  completedAt: string;
};

const STORAGE_KEY = "web-dev-trainer:progress";

type ProgressMap = Partial<Record<TrainerId, TrainerProgress>>;

function readAll(): ProgressMap {
  return loadJSON<ProgressMap>(STORAGE_KEY) ?? {};
}

export function getProgress(id: TrainerId): TrainerProgress | undefined {
  return readAll()[id];
}

export function getAllProgress(): ProgressMap {
  return readAll();
}

export function saveProgress(id: TrainerId, score: number, total: number) {
  const all = readAll();
  all[id] = { score, total, completedAt: new Date().toISOString() };
  saveJSON(STORAGE_KEY, all);
}
