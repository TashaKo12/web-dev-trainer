import { lazy, type ComponentType } from "react";
import { CoursePage } from "./CoursePage";
import type { Lang, TopicSpec } from "./spec";

// Addresses of the topics written as data. The texts are loaded only when a topic is opened.

const page = (lang: Lang, load: () => Promise<TopicSpec>) =>
  lazy(async () => {
    const topic = await load();
    return { default: () => <CoursePage lang={lang} topic={topic} /> };
  });

const basics = () => import("./js/basics");
const control = () => import("./js/control");
const texts = () => import("./js/texts");
const more = () => import("./js/more");

export const COURSE_TOPICS: [path: string, page: ComponentType][] = [
  ["python/string-methods", page("py", () => import("./python/stringMethods").then((m) => m.STRING_METHODS))],
  ["python/list-methods", page("py", () => import("./python/listMethods").then((m) => m.LIST_METHODS))],
  ["python/dicts", page("py", () => import("./python/dicts").then((m) => m.DICTS))],
  ["python/modules", page("py", () => import("./python/modules").then((m) => m.MODULES))],
  ["python/packages", page("py", () => import("./python/packages").then((m) => m.PIP_PACKAGES))],
  ["js/log", page("js", () => basics().then((m) => m.LOG))],
  ["js/prompt", page("js", () => basics().then((m) => m.PROMPT))],
  ["js/variables", page("js", () => basics().then((m) => m.VARIABLES))],
  ["js/types", page("js", () => basics().then((m) => m.TYPES))],
  ["js/if", page("js", () => control().then((m) => m.IF))],
  ["js/logic", page("js", () => control().then((m) => m.LOGIC))],
  ["js/for", page("js", () => control().then((m) => m.FOR))],
  ["js/while", page("js", () => control().then((m) => m.WHILE))],
  ["js/strings", page("js", () => texts().then((m) => m.STRINGS))],
  ["js/string-methods", page("js", () => texts().then((m) => m.STRING_METHODS))],
  ["js/arrays", page("js", () => texts().then((m) => m.ARRAYS))],
  ["js/array-methods", page("js", () => texts().then((m) => m.ARRAY_METHODS))],
  ["js/objects", page("js", () => more().then((m) => m.OBJECTS))],
  ["js/functions", page("js", () => more().then((m) => m.FUNCTIONS))],
  ["js/builtins", page("js", () => more().then((m) => m.BUILTINS))],
  ["js/npm", page("js", () => more().then((m) => m.NPM_PACKAGES))],
];
