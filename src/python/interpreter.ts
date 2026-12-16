// A small Python subset that runs in the browser for the lessons: print, input, variables,
// arithmetic, comparisons, and/or/not, if/elif/else, while, for over range() or a string,
// break/continue, += and friends, and the builtins print/input/str/int/float/bool/type/round/len/range/abs/min/max;
// strings: indexes s[0], slices s[1:4], methods (upper, replace, find, split, join…) and f-strings;
// lists [1, 2, 3] with indexes, slices, item assignment and methods (append, pop, sort…), sum/sorted/list;
// functions: def with parameters, default values, keyword arguments, return and local variables —
// with real Python error messages and hints in Russian.

export type PyValue =
  | { t: "int"; v: bigint }
  | { t: "float"; v: number }
  | { t: "str"; v: string }
  | { t: "bool"; v: boolean }
  | { t: "none" }
  | { t: "range"; start: bigint; stop: bigint; step: bigint }
  | { t: "builtin"; name: string }
  /** what type() returns: printed as <class 'int'> */
  | { t: "type"; name: string }
  /** a list: changed in place, shared by every variable that holds it */
  | { t: "list"; items: PyValue[] }
  /** a function made with def */
  | { t: "func"; name: string; params: { name: string; def: PyValue | null }[]; body: Stmt[]; locals: Set<string> };

export type PyErrorInfo = {
  type: string;
  message: string;
  line: number;
  source: string;
  hint: string;
};

export type TermEvent = { k: "out" | "prompt" | "answer"; text: string };

export type RunResult = {
  /** Everything the program wrote to the screen: print output and input() prompts. */
  output: string;
  /** Only what print() produced — used to check answers, independent of prompt wording. */
  printed: string;
  events: TermEvent[];
  /** The program stopped at input() and is waiting for the next answer. */
  waiting: boolean;
  prompts: string[];
  error?: PyErrorInfo;
};

class WaitForInput {}

class PyError extends Error {
  pyType: string;
  pyMessage: string;
  line: number;

  constructor(pyType: string, pyMessage: string, line: number) {
    super(`${pyType}: ${pyMessage}`);
    this.pyType = pyType;
    this.pyMessage = pyMessage;
    this.line = line;
  }
}

type Tok =
  | { k: "name"; v: string }
  | { k: "num"; v: string }
  | { k: "str"; v: string }
  | { k: "op"; v: string }
  /** f"..." — the text with {expressions} still inside */
  | { k: "fstr"; v: string }
  | { k: "eof" };

type Expr =
  | { k: "lit"; val: PyValue }
  | { k: "name"; id: string }
  | { k: "un"; op: string; e: Expr }
  | { k: "not"; e: Expr }
  | { k: "logic"; op: "and" | "or"; l: Expr; r: Expr }
  | { k: "bin"; op: string; l: Expr; r: Expr }
  /** a < b <= c: every neighbouring pair is compared, like in real Python */
  | { k: "cmp"; ops: string[]; items: Expr[] }
  | { k: "call"; fn: Expr; args: Expr[]; kw: { name: string; e: Expr }[] }
  | { k: "index"; obj: Expr; idx: Expr }
  | { k: "slice"; obj: Expr; a: Expr | null; b: Expr | null; c: Expr | null }
  | { k: "method"; obj: Expr; name: string; args: Expr[]; kw: { name: string; e: Expr }[] }
  | { k: "list"; items: Expr[] }
  /** *a inside a call: print(*words) */
  | { k: "star"; e: Expr }
  | { k: "fstr"; parts: (string | { e: Expr; spec: string })[] };

type Simple =
  | { k: "expr"; e: Expr }
  | { k: "assign"; id: string; e: Expr }
  | { k: "aug"; id: string; op: string; e: Expr }
  | { k: "break" }
  | { k: "continue" }
  | { k: "pass" }
  /** a[0] = x (and a[0] += x): lists change, strings end with Python's TypeError */
  | { k: "setitem"; obj: Expr; idx: Expr; op: string | null; e: Expr }
  | { k: "return"; e: Expr | null };

type Stmt =
  | (Simple & { line: number })
  | { k: "if"; branches: { cond: Expr; body: Stmt[]; line: number }[]; orelse: Stmt[] | null; line: number }
  | { k: "while"; cond: Expr; body: Stmt[]; line: number }
  | { k: "for"; id: string; iter: Expr; body: Stmt[]; line: number }
  | { k: "def"; name: string; params: { name: string; def: Expr | null }[]; body: Stmt[]; line: number };

const MAX_OUTPUT = 20000;
const MAX_STRING = 100000;
const MAX_INT_DIGITS = 4300;
const MAX_STEPS = 200000; // a loop that never ends must not freeze the page
const MAX_DEPTH = 200; // a function that calls itself forever
const MAX_LIST = 100000;

const NAME_START = /[A-Za-z_Ѐ-ӿ]/;
const NAME_CHAR = /[A-Za-z0-9_Ѐ-ӿ]/;
const ODD_QUOTES = new Set(["“", "”", "‘", "’", "«", "»", "„"]);
const BUILTINS = new Set(["print", "input", "str", "int", "float", "bool", "type", "round", "len", "range", "abs", "min", "max", "sum", "sorted", "list"]);
const KEYWORDS = new Set(["if", "elif", "else", "while", "for", "in", "break", "continue", "pass", "and", "or", "not", "def", "return", "import", "class", "True", "False", "None", "is"]);

function tokenize(line: string, lineNo: number): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (ch === " " || ch === "\t") {
      i++;
      continue;
    }
    if (ch === "#") break;

    const isF = (ch === "f" || ch === "F") && (line[i + 1] === '"' || line[i + 1] === "'");
    if (ch === '"' || ch === "'" || isF) {
      const quote = isF ? line[i + 1] : ch;
      let j = i + (isF ? 2 : 1);
      let value = "";
      let closed = false;
      while (j < line.length) {
        const c = line[j];
        if (c === "\\" && j + 1 < line.length) {
          const n = line[j + 1];
          const escapes: Record<string, string> = { n: "\n", t: "\t", "\\": "\\", "'": "'", '"': '"', r: "\r" };
          value += n in escapes ? escapes[n] : "\\" + n;
          j += 2;
          continue;
        }
        if (c === quote) {
          closed = true;
          break;
        }
        value += c;
        j++;
      }
      if (!closed) throw new PyError("SyntaxError", `unterminated string literal (detected at line ${lineNo})`, lineNo);
      toks.push(isF ? { k: "fstr", v: value } : { k: "str", v: value });
      i = j + 1;
      continue;
    }

    const num = /^(\d[\d_]*(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(line.slice(i));
    if (num && (/\d/.test(ch) || (ch === "." && /\d/.test(line[i + 1] ?? "")))) {
      const after = line[i + num[0].length];
      if (after && NAME_START.test(after)) throw new PyError("SyntaxError", "invalid decimal literal", lineNo);
      toks.push({ k: "num", v: num[0] });
      i += num[0].length;
      continue;
    }

    if (NAME_START.test(ch)) {
      let j = i;
      while (j < line.length && NAME_CHAR.test(line[j])) j++;
      toks.push({ k: "name", v: line.slice(i, j) });
      i = j;
      continue;
    }

    const three = line.slice(i, i + 3);
    if (three === "//=") {
      toks.push({ k: "op", v: three });
      i += 3;
      continue;
    }
    const two = line.slice(i, i + 2);
    if (["**", "//", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%="].includes(two)) {
      toks.push({ k: "op", v: two });
      i += 2;
      continue;
    }
    if ("+-*/%(),=<>:[].".includes(ch)) {
      toks.push({ k: "op", v: ch });
      i++;
      continue;
    }

    if (ODD_QUOTES.has(ch)) {
      const code = ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0");
      throw new PyError("SyntaxError", `invalid character '${ch}' (U+${code})`, lineNo);
    }
    throw new PyError("SyntaxError", "invalid syntax", lineNo);
  }
  toks.push({ k: "eof" });
  return toks;
}

class Parser {
  private toks: Tok[];
  private pos = 0;
  private line: number;

  constructor(toks: Tok[], line: number) {
    this.toks = toks;
    this.line = line;
  }

  peek(offset = 0): Tok {
    return this.toks[Math.min(this.pos + offset, this.toks.length - 1)];
  }

  isOp(v: string, offset = 0) {
    const t = this.peek(offset);
    return t.k === "op" && t.v === v;
  }

  isWord(v: string, offset = 0) {
    const t = this.peek(offset);
    return t.k === "name" && t.v === v;
  }

  atEnd() {
    return this.peek().k === "eof";
  }

  private next(): Tok {
    return this.toks[this.pos++];
  }

  fail(message = "invalid syntax"): never {
    throw new PyError("SyntaxError", message, this.line);
  }

  /** The keyword that starts a block line (if, elif, else, while, for), or null. */
  headerKeyword(): string | null {
    const t = this.peek();
    return t.k === "name" && ["if", "elif", "else", "while", "for", "def"].includes(t.v) ? t.v : null;
  }

  /** Parses "if x > 0:" / "while ...:" / "for i in ...:" / "else:" up to and including the colon. */
  parseHeader(): { kw: string; cond?: Expr; id?: string; iter?: Expr; params?: { name: string; def: Expr | null }[] } {
    const kw = (this.next() as { v: string }).v;
    let result: { kw: string; cond?: Expr; id?: string; iter?: Expr; params?: { name: string; def: Expr | null }[] } = { kw };
    if (kw === "if" || kw === "elif" || kw === "while") {
      if (this.isOp(":") || this.atEnd()) this.fail();
      result.cond = this.parseExpr();
    } else if (kw === "for") {
      const v = this.peek();
      if (v.k !== "name" || KEYWORDS.has(v.v)) this.fail();
      this.next();
      if (!this.isWord("in")) this.fail("invalid syntax. Did you mean 'in'?");
      this.next();
      result = { kw, id: v.v, iter: this.parseExpr() };
    } else if (kw === "def") {
      // def name(a, b=2):
      const v = this.peek();
      if (v.k !== "name" || KEYWORDS.has(v.v)) this.fail();
      this.next();
      if (!this.isOp("(")) this.fail("expected '('");
      this.next();
      const params: { name: string; def: Expr | null }[] = [];
      while (!this.isOp(")")) {
        const p = this.peek();
        if (p.k === "eof") this.fail("'(' was never closed");
        if (p.k !== "name" || KEYWORDS.has(p.v)) this.fail();
        if (params.some((x) => x.name === p.v)) this.fail(`duplicate argument '${p.v}' in function definition`);
        this.next();
        let def: Expr | null = null;
        if (this.isOp("=")) {
          this.next();
          def = this.parseExpr();
        } else if (params.some((x) => x.def)) this.fail("parameter without a default follows parameter with a default");
        params.push({ name: p.v, def });
        if (this.isOp(",")) this.next();
        else if (!this.isOp(")")) this.fail(this.atEnd() ? "'(' was never closed" : "invalid syntax. Perhaps you forgot a comma?");
      }
      this.next();
      result = { kw, id: v.v, params };
    }
    if (this.isOp("=")) this.fail("invalid syntax. Maybe you meant '==' or ':=' instead of '='?");
    if (!this.isOp(":")) this.fail("expected ':'");
    this.next();
    return result;
  }

  parseSimple(loopDepth: number, inFunc = false): Simple {
    const first = this.peek();
    const second = this.peek(1);

    if (first.k === "name" && first.v === "return") {
      if (!inFunc) this.fail("'return' outside function");
      this.next();
      if (this.atEnd()) return { k: "return", e: null };
      const e = this.parseExpr();
      this.expectEnd();
      return { k: "return", e };
    }

    if (first.k === "name" && first.v === "print" && second.k !== "eof" && !(second.k === "op" && (second.v === "(" || second.v === "="))) {
      this.fail("Missing parentheses in call to 'print'. Did you mean print(...)?");
    }
    if (first.k === "name" && (first.v === "break" || first.v === "continue" || first.v === "pass")) {
      this.next();
      this.expectEnd();
      if (first.v !== "pass" && loopDepth === 0) this.fail(`'${first.v}' outside loop`);
      return { k: first.v } as Simple;
    }
    if (first.k === "name" && ["elif", "else"].includes(first.v)) this.fail();

    if (first.k === "name" && this.isOp("=", 1)) {
      if (["True", "False", "None"].includes(first.v)) this.fail(`cannot assign to ${first.v}`);
      if (KEYWORDS.has(first.v)) this.fail();
      this.pos += 2;
      const e = this.parseExpr();
      this.expectEnd();
      return { k: "assign", id: first.v, e };
    }
    if (first.k === "name" && second.k === "op" && ["+=", "-=", "*=", "/=", "//=", "%="].includes(second.v)) {
      if (KEYWORDS.has(first.v)) this.fail();
      this.pos += 2;
      const e = this.parseExpr();
      this.expectEnd();
      return { k: "aug", id: first.v, op: second.v.slice(0, -1), e };
    }

    const e = this.parseExpr();
    const t = this.peek();
    if (t.k === "op" && ["=", "+=", "-=", "*=", "/=", "//=", "%="].includes(t.v)) {
      // a[0] = 5, a[i] += 1
      if (e.k !== "index") this.fail(t.v === "=" ? "cannot assign to expression here. Maybe you meant '==' instead of '='?" : "'expression' is an illegal expression for augmented assignment");
      this.next();
      const value = this.parseExpr();
      this.expectEnd();
      return { k: "setitem", obj: e.obj, idx: e.idx, op: t.v === "=" ? null : t.v.slice(0, -1), e: value };
    }
    this.expectEnd();
    return { k: "expr", e };
  }

  expectEnd() {
    const t = this.peek();
    if (t.k === "eof") return;
    if (t.k === "op" && t.v === ")") this.fail("unmatched ')'");
    if (t.k === "op" && t.v === ":") this.fail();
    this.fail();
  }

  parseExpr(): Expr {
    return this.parseOr();
  }

  private parseOr(): Expr {
    let l = this.parseAnd();
    while (this.isWord("or")) {
      this.next();
      l = { k: "logic", op: "or", l, r: this.parseAnd() };
    }
    return l;
  }

  private parseAnd(): Expr {
    let l = this.parseNot();
    while (this.isWord("and")) {
      this.next();
      l = { k: "logic", op: "and", l, r: this.parseNot() };
    }
    return l;
  }

  private parseNot(): Expr {
    if (this.isWord("not")) {
      this.next();
      return { k: "not", e: this.parseNot() };
    }
    return this.parseComparison();
  }

  private parseComparison(): Expr {
    const first = this.parseArith();
    const ops: string[] = [];
    const items: Expr[] = [first];
    while (true) {
      const t = this.peek();
      if (t.k === "op" && ["==", "!=", "<", ">", "<=", ">="].includes(t.v)) {
        this.next();
        ops.push(t.v);
      } else if (this.isWord("in")) {
        this.next();
        ops.push("in");
      } else if (this.isWord("not") && this.isWord("in", 1)) {
        this.pos += 2;
        ops.push("not in");
      } else if (this.isWord("is")) {
        this.next();
        if (this.isWord("not")) {
          this.next();
          ops.push("is not");
        } else ops.push("is");
      } else break;
      items.push(this.parseArith());
    }
    return ops.length ? { k: "cmp", ops, items } : first;
  }

  private parseArith(): Expr {
    let l = this.parseTerm();
    while (this.isOp("+") || this.isOp("-")) {
      const op = (this.next() as { v: string }).v;
      l = { k: "bin", op, l, r: this.parseTerm() };
    }
    return l;
  }

  private parseTerm(): Expr {
    let l = this.parseUnary();
    while (this.isOp("*") || this.isOp("/") || this.isOp("//") || this.isOp("%")) {
      const op = (this.next() as { v: string }).v;
      l = { k: "bin", op, l, r: this.parseUnary() };
    }
    return l;
  }

  private parseUnary(): Expr {
    if (this.isOp("-") || this.isOp("+")) {
      const op = (this.next() as { v: string }).v;
      return { k: "un", op, e: this.parseUnary() };
    }
    return this.parsePower();
  }

  private parsePower(): Expr {
    const base = this.parsePrimary();
    if (this.isOp("**")) {
      this.next();
      return { k: "bin", op: "**", l: base, r: this.parseUnary() };
    }
    return base;
  }

  private parsePrimary(): Expr {
    let e = this.parseAtom();
    while (true) {
      if (this.isOp("(")) {
        this.next();
        e = this.parseCall(e);
      } else if (this.isOp("[")) {
        this.next();
        e = this.parseSubscript(e);
      } else if (this.isOp(".")) {
        this.next();
        const name = this.peek();
        if (name.k !== "name") this.fail();
        this.next();
        if (!this.isOp("(")) this.fail(`'${name.v}' без скобок: методы вызываются со скобками, например .${name.v}()`);
        this.next();
        const call = this.parseCall({ k: "name", id: name.v }) as Extract<Expr, { k: "call" }>;
        e = { k: "method", obj: e, name: name.v, args: call.args, kw: call.kw };
      } else break;
    }
    return e;
  }

  /** After "[": an index s[2] or a slice s[1:4], s[::-1]. */
  private parseSubscript(obj: Expr): Expr {
    const end = () => {
      if (this.peek().k === "eof") this.fail("'[' was never closed");
      if (!this.isOp("]")) this.fail();
      this.next();
    };
    const part = () => (this.isOp(":") || this.isOp("]") ? null : this.parseExpr());
    if (this.isOp("]")) this.fail();
    const a = part();
    if (!this.isOp(":")) {
      end();
      return { k: "index", obj, idx: a! };
    }
    this.next();
    const b = part();
    let c: Expr | null = null;
    if (this.isOp(":")) {
      this.next();
      c = part();
    }
    end();
    return { k: "slice", obj, a, b, c };
  }

  private parseCall(fn: Expr): Expr {
    const args: Expr[] = [];
    const kw: { name: string; e: Expr }[] = [];
    if (this.isOp(")")) {
      this.next();
      return { k: "call", fn, args, kw };
    }
    while (true) {
      const t = this.peek();
      if (t.k === "eof") this.fail("'(' was never closed");
      if (t.k === "name" && this.isOp("=", 1)) {
        this.pos += 2;
        kw.push({ name: t.v, e: this.parseExpr() });
      } else if (this.isOp("*")) {
        this.next();
        args.push({ k: "star", e: this.parseExpr() });
      } else {
        if (kw.length) this.fail("positional argument follows keyword argument");
        args.push(this.parseExpr());
      }
      const after = this.peek();
      if (after.k === "op" && after.v === ",") {
        this.next();
        if (this.isOp(")")) {
          this.next();
          break;
        }
        continue;
      }
      if (after.k === "op" && after.v === ")") {
        this.next();
        break;
      }
      if (after.k === "eof") this.fail("'(' was never closed");
      this.fail("invalid syntax. Perhaps you forgot a comma?");
    }
    return { k: "call", fn, args, kw };
  }

  private parseAtom(): Expr {
    const t = this.peek();
    if (t.k === "num") {
      this.next();
      const clean = t.v.replace(/_/g, "");
      if (/[.eE]/.test(clean)) return { k: "lit", val: { t: "float", v: Number(clean) } };
      return { k: "lit", val: { t: "int", v: BigInt(clean) } };
    }
    if (t.k === "fstr") {
      this.next();
      return { k: "fstr", parts: parseFString(t.v, this.line) };
    }
    if (t.k === "str") {
      let value = "";
      while (this.peek().k === "str") value += (this.next() as { v: string }).v;
      return { k: "lit", val: { t: "str", v: value } };
    }
    if (t.k === "name") {
      if (t.v === "True") return this.next(), { k: "lit", val: { t: "bool", v: true } };
      if (t.v === "False") return this.next(), { k: "lit", val: { t: "bool", v: false } };
      if (t.v === "None") return this.next(), { k: "lit", val: { t: "none" } };
      if (KEYWORDS.has(t.v)) this.fail();
      this.next();
      return { k: "name", id: t.v };
    }
    if (t.k === "op" && t.v === "[") {
      // [1, 2, 3]
      this.next();
      const items: Expr[] = [];
      while (!this.isOp("]")) {
        if (this.atEnd()) this.fail("'[' was never closed");
        items.push(this.parseExpr());
        if (this.isOp(",")) this.next();
        else if (!this.isOp("]")) this.fail(this.atEnd() ? "'[' was never closed" : "invalid syntax. Perhaps you forgot a comma?");
      }
      this.next();
      return { k: "list", items };
    }
    if (t.k === "op" && t.v === "(") {
      this.next();
      if (this.isOp(")")) this.fail();
      const e = this.parseExpr();
      if (this.peek().k === "eof") this.fail("'(' was never closed");
      if (!this.isOp(")")) this.fail();
      this.next();
      return e;
    }
    this.fail();
  }
}

/** f"Привет, {name}! {x:.2f}" → text pieces and expressions (with an optional format after ':'). */
function parseFString(text: string, line: number): (string | { e: Expr; spec: string })[] {
  const parts: (string | { e: Expr; spec: string })[] = [];
  let lit = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "{" && text[i + 1] === "{") {
      lit += "{";
      i += 2;
      continue;
    }
    if (ch === "}" && text[i + 1] === "}") {
      lit += "}";
      i += 2;
      continue;
    }
    if (ch === "}") throw new PyError("SyntaxError", "f-string: single '}' is not allowed", line);
    if (ch !== "{") {
      lit += ch;
      i++;
      continue;
    }
    // an expression up to the matching } ; a ':' outside brackets and quotes starts the format
    let j = i + 1;
    let depth = 0;
    let quote = "";
    let colon = -1;
    for (; j < text.length; j++) {
      const c = text[j];
      if (quote) {
        if (c === quote) quote = "";
        continue;
      }
      if (c === '"' || c === "'") quote = c;
      else if (c === "(" || c === "[") depth++;
      else if (c === ")" || c === "]") depth--;
      else if (c === ":" && depth === 0 && colon < 0) colon = j;
      else if (c === "}" && depth === 0) break;
    }
    if (j >= text.length) throw new PyError("SyntaxError", "f-string: expecting '}'", line);
    const exprText = text.slice(i + 1, colon >= 0 ? colon : j);
    if (!exprText.trim()) throw new PyError("SyntaxError", "f-string: valid expression required before '}'", line);
    const parser = new Parser(tokenize(exprText, line), line);
    const e = parser.parseExpr();
    parser.expectEnd();
    if (lit) parts.push(lit);
    lit = "";
    parts.push({ e, spec: colon >= 0 ? text.slice(colon + 1, j) : "" });
    i = j + 1;
  }
  if (lit) parts.push(lit);
  return parts;
}

/** The format after ':' in an f-string: width, alignment and digits after the point — {x:.2f}, {n:>5}, {n:d}. */
function formatValue(v: PyValue, spec: string, line: number): string {
  const m = /^([<>^]?)(\d*)(?:\.(\d+))?([fd]?)$/.exec(spec);
  if (!m) throw new PyError("ValueError", `Invalid format specifier '${spec}' for object of type '${typeName(v)}'`, line);
  const [, align, width, prec, kind] = m;
  let out: string;
  if (kind === "d") {
    if (!isIntLike(v)) throw new PyError("ValueError", `Unknown format code 'd' for object of type '${typeName(v)}'`, line);
    out = toBig(v).toString();
  } else if (kind === "f" || (prec !== undefined && isNumeric(v))) {
    if (!isNumeric(v)) throw new PyError("ValueError", `Unknown format code 'f' for object of type '${typeName(v)}'`, line);
    out = toNum(v).toFixed(prec === undefined ? 6 : Number(prec));
  } else {
    out = toStr(v, line);
  }
  const w = Number(width || 0);
  if (out.length < w) {
    const pad = w - out.length;
    const a = align || (isNumeric(v) ? ">" : "<");
    out = a === ">" ? " ".repeat(pad) + out : a === "^" ? " ".repeat(Math.floor(pad / 2)) + out + " ".repeat(Math.ceil(pad / 2)) : out + " ".repeat(pad);
  }
  return out;
}

/** The positions a slice [a:b:c] takes from a sequence of length n — exactly like Python. */
function sliceIndexes(n: number, a: number | null, b: number | null, c: number | null, line: number): number[] {
  const step = c ?? 1;
  if (step === 0) throw new PyError("ValueError", "slice step cannot be zero", line);
  const norm = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x < 0 ? x + n : x));
  const out: number[] = [];
  if (step > 0) {
    const start = a === null ? 0 : norm(a, 0, n);
    const stop = b === null ? n : norm(b, 0, n);
    for (let i = start; i < stop; i += step) out.push(i);
  } else {
    const start = a === null ? n - 1 : norm(a, -1, n - 1);
    const stop = b === null ? -1 : norm(b, -1, n - 1);
    for (let i = start; i > stop; i += step) out.push(i);
  }
  return out;
}

function typeName(v: PyValue): string {
  switch (v.t) {
    case "int":
      return "int";
    case "float":
      return "float";
    case "str":
      return "str";
    case "bool":
      return "bool";
    case "none":
      return "NoneType";
    case "range":
      return "range";
    case "builtin":
      return "builtin_function_or_method";
    case "type":
      return "type";
    case "list":
      return "list";
    case "func":
      return "function";
  }
}

function floatRepr(x: number): string {
  if (Number.isNaN(x)) return "nan";
  if (!Number.isFinite(x)) return x > 0 ? "inf" : "-inf";
  if (x === 0) return Object.is(x, -0) ? "-0.0" : "0.0";
  const abs = Math.abs(x);
  if (abs >= 1e16 || abs < 1e-4) {
    const [mantissa, exp] = x.toExponential().split("e");
    return `${mantissa}e${exp[0]}${exp.slice(1).padStart(2, "0")}`;
  }
  if (Number.isInteger(x)) return x.toFixed(1);
  return String(x);
}

function toStr(v: PyValue, line: number): string {
  switch (v.t) {
    case "int": {
      const s = v.v.toString();
      if (s.replace("-", "").length > MAX_INT_DIGITS) {
        throw new PyError("ValueError", `Exceeds the limit (${MAX_INT_DIGITS} digits) for integer string conversion`, line);
      }
      return s;
    }
    case "float":
      return floatRepr(v.v);
    case "str":
      return v.v;
    case "bool":
      return v.v ? "True" : "False";
    case "none":
      return "None";
    case "range":
      return v.step === 1n ? `range(${v.start}, ${v.stop})` : `range(${v.start}, ${v.stop}, ${v.step})`;
    case "builtin":
      return `<built-in function ${v.name}>`;
    case "type":
      return `<class '${v.name}'>`;
    case "list":
      return listStr(v, line, new Set());
    case "func":
      return `<function ${v.name}>`;
  }
}

function listStr(v: Extract<PyValue, { t: "list" }>, line: number, seen: Set<PyValue>): string {
  if (seen.has(v)) return "[...]";
  seen.add(v);
  const out = "[" + v.items.map((x) => (x.t === "list" ? listStr(x, line, seen) : repr(x, line))).join(", ") + "]";
  seen.delete(v);
  return out;
}

function repr(v: PyValue, line: number): string {
  // like Python: 'text', or "text" when it has an apostrophe inside
  if (v.t === "str") return v.v.includes("'") && !v.v.includes('"') ? `"${v.v}"` : `'${v.v}'`;
  return toStr(v, line);
}

function checkSize(n: number, line: number) {
  if (n > MAX_LIST) throw new PyError("MemoryError", "", line);
}

const isNumeric = (v: PyValue) => v.t === "int" || v.t === "float" || v.t === "bool";
const toBig = (v: PyValue) => (v.t === "int" ? v.v : v.t === "bool" ? (v.v ? 1n : 0n) : 0n);
const toNum = (v: PyValue) => (v.t === "float" ? v.v : Number(toBig(v)));
const isIntLike = (v: PyValue) => v.t === "int" || v.t === "bool";

function binary(op: string, a: PyValue, b: PyValue, line: number): PyValue {
  const unsupported = () =>
    new PyError("TypeError", `unsupported operand type(s) for ${op}: '${typeName(a)}' and '${typeName(b)}'`, line);

  if (op === "+") {
    if (a.t === "str" && b.t === "str") {
      if (a.v.length + b.v.length > MAX_STRING) throw new PyError("MemoryError", "", line);
      return { t: "str", v: a.v + b.v };
    }
    if (a.t === "str") throw new PyError("TypeError", `can only concatenate str (not "${typeName(b)}") to str`, line);
  }

  if (op === "+" && a.t === "list") {
    if (b.t !== "list") throw new PyError("TypeError", `can only concatenate list (not "${typeName(b)}") to list`, line);
    checkSize(a.items.length + b.items.length, line);
    return { t: "list", items: [...a.items, ...b.items] };
  }
  if (op === "*" && (a.t === "list" || b.t === "list")) {
    const l = a.t === "list" ? a : b;
    const n = a.t === "list" ? b : a;
    if (l.t !== "list") throw unsupported();
    if (!isIntLike(n)) throw new PyError("TypeError", `can't multiply sequence by non-int of type '${typeName(n)}'`, line);
    const count = Number(toBig(n));
    if (count <= 0) return { t: "list", items: [] };
    checkSize(l.items.length * count, line);
    const items: PyValue[] = [];
    for (let i = 0; i < count; i++) items.push(...l.items);
    return { t: "list", items };
  }

  if (op === "*" && (a.t === "str" || b.t === "str")) {
    const s = a.t === "str" ? a : b;
    const n = a.t === "str" ? b : a;
    if (s.t !== "str") throw unsupported();
    if (!isIntLike(n)) throw new PyError("TypeError", `can't multiply sequence by non-int of type '${typeName(n)}'`, line);
    const count = toBig(n);
    if (count <= 0n) return { t: "str", v: "" };
    if (BigInt(s.v.length) * count > BigInt(MAX_STRING)) throw new PyError("MemoryError", "", line);
    return { t: "str", v: s.v.repeat(Number(count)) };
  }

  if (!isNumeric(a) || !isNumeric(b)) throw unsupported();

  if (isIntLike(a) && isIntLike(b) && op !== "/") {
    const x = toBig(a);
    const y = toBig(b);
    switch (op) {
      case "+":
        return { t: "int", v: x + y };
      case "-":
        return { t: "int", v: x - y };
      case "*":
        return { t: "int", v: x * y };
      case "//": {
        if (y === 0n) throw new PyError("ZeroDivisionError", "integer division or modulo by zero", line);
        let q = x / y;
        if (x % y !== 0n && x < 0n !== y < 0n) q -= 1n;
        return { t: "int", v: q };
      }
      case "%": {
        if (y === 0n) throw new PyError("ZeroDivisionError", "integer modulo by zero", line);
        let r = x % y;
        if (r !== 0n && r < 0n !== y < 0n) r += y;
        return { t: "int", v: r };
      }
      case "**": {
        if (y < 0n) {
          if (x === 0n) throw new PyError("ZeroDivisionError", "0.0 cannot be raised to a negative power", line);
          return { t: "float", v: Math.pow(Number(x), Number(y)) };
        }
        const absX = x < 0n ? -x : x;
        if (absX > 1n && y > 20000n) throw new PyError("OverflowError", "result too large", line);
        return { t: "int", v: x ** y };
      }
    }
  }

  const x = toNum(a);
  const y = toNum(b);
  switch (op) {
    case "+":
      return { t: "float", v: x + y };
    case "-":
      return { t: "float", v: x - y };
    case "*":
      return { t: "float", v: x * y };
    case "/":
      if (y === 0) throw new PyError("ZeroDivisionError", "division by zero", line);
      return { t: "float", v: x / y };
    case "//":
      if (y === 0) throw new PyError("ZeroDivisionError", "float floor division by zero", line);
      return { t: "float", v: Math.floor(x / y) };
    case "%":
      if (y === 0) throw new PyError("ZeroDivisionError", "float modulo", line);
      return { t: "float", v: x - y * Math.floor(x / y) };
    case "**": {
      const r = Math.pow(x, y);
      if (!Number.isFinite(r)) throw new PyError("OverflowError", "(34, 'Numerical result out of range')", line);
      return { t: "float", v: r };
    }
  }
  throw unsupported();
}

function compare(op: string, a: PyValue, b: PyValue, line: number): PyValue {
  let c: number | null = null;
  if (isNumeric(a) && isNumeric(b)) {
    if (isIntLike(a) && isIntLike(b)) {
      const x = toBig(a);
      const y = toBig(b);
      c = x < y ? -1 : x > y ? 1 : 0;
    } else {
      const x = toNum(a);
      const y = toNum(b);
      c = x < y ? -1 : x > y ? 1 : 0;
    }
  } else if (a.t === "str" && b.t === "str") {
    c = a.v < b.v ? -1 : a.v > b.v ? 1 : 0;
  } else if (a.t === "list" && b.t === "list") {
    c = 0;
    const n = Math.min(a.items.length, b.items.length);
    for (let i = 0; i < n && c === 0; i++) {
      const x = a.items[i];
      const y = b.items[i];
      if ((compare("==", x, y, line) as { v: boolean }).v) continue;
      if (op === "==" || op === "!=") {
        c = 1;
        break;
      }
      c = (compare("<", x, y, line) as { v: boolean }).v ? -1 : 1;
    }
    if (c === 0) c = a.items.length < b.items.length ? -1 : a.items.length > b.items.length ? 1 : 0;
  }

  if (op === "==" || op === "!=") {
    const typeOf = (x: PyValue) => (x.t === "type" ? x.name : x.t === "builtin" && ["int", "float", "str", "bool", "list"].includes(x.name) ? x.name : null);
    const ta = typeOf(a);
    const tb = typeOf(b);
    const equal = ta !== null || tb !== null ? ta === tb : c !== null ? c === 0 : a === b || (a.t === "none" && b.t === "none");
    return { t: "bool", v: op === "==" ? equal : !equal };
  }
  if (c === null) {
    throw new PyError("TypeError", `'${op}' not supported between instances of '${typeName(a)}' and '${typeName(b)}'`, line);
  }
  const result = op === "<" ? c < 0 : op === ">" ? c > 0 : op === "<=" ? c <= 0 : c >= 0;
  return { t: "bool", v: result };
}

class BreakSignal {}
class ContinueSignal {}
class ReturnSignal {
  value: PyValue;
  constructor(value: PyValue) {
    this.value = value;
  }
}

/** The variables of one function call; `locals` — names the function assigns (they never read the outer ones). */
type Frame = { vars: Map<string, PyValue>; locals: Set<string> };

/** Names a function body writes to: they are its own (local) variables, like in Python. */
function assignedNames(body: Stmt[], out = new Set<string>()): Set<string> {
  for (const s of body) {
    if (s.k === "assign" || s.k === "aug") out.add(s.id);
    else if (s.k === "for") {
      out.add(s.id);
      assignedNames(s.body, out);
    } else if (s.k === "while") assignedNames(s.body, out);
    else if (s.k === "if") {
      s.branches.forEach((b) => assignedNames(b.body, out));
      if (s.orelse) assignedNames(s.orelse, out);
    } else if (s.k === "def") out.add(s.name);
  }
  return out;
}

class Machine {
  output = "";
  printed = "";
  events: TermEvent[] = [];
  prompts: string[] = [];
  private env = new Map<string, PyValue>();
  private frames: Frame[] = [];
  private inputs: string[];
  private nextInput = 0;
  private steps = 0;

  constructor(inputs: string[]) {
    this.inputs = inputs;
  }

  private write(kind: "out" | "prompt", text: string, line: number) {
    if (this.output.length + text.length > MAX_OUTPUT) {
      throw new PyError("OutputLimit", "слишком много текста в терминале", line);
    }
    this.output += text;
    if (kind === "out") this.printed += text;
    if (text) this.events.push({ k: kind, text });
  }

  private tick(line: number) {
    if (++this.steps > MAX_STEPS) throw new PyError("Timeout", "программа работает слишком долго", line);
  }

  runBlock(body: Stmt[]) {
    for (const s of body) this.run(s);
  }

  private get frame(): Frame | undefined {
    return this.frames[this.frames.length - 1];
  }

  private lookup(id: string, line: number): PyValue | undefined {
    const f = this.frame;
    if (f && f.locals.has(id)) {
      const v = f.vars.get(id);
      if (!v && (this.env.has(id) || BUILTINS.has(id))) {
        throw new PyError("UnboundLocalError", `cannot access local variable '${id}' where it is not associated with a value`, line);
      }
      return v;
    }
    return this.env.get(id);
  }

  private assign(id: string, v: PyValue) {
    (this.frame ? this.frame.vars : this.env).set(id, v);
  }

  private run(s: Stmt) {
    this.tick(s.line);
    switch (s.k) {
      case "expr":
        this.eval(s.e, s.line);
        return;
      case "assign":
        this.assign(s.id, this.eval(s.e, s.line));
        return;
      case "aug": {
        const cur = this.lookup(s.id, s.line);
        if (!cur) throw new PyError("NameError", `name '${s.id}' is not defined`, s.line);
        const value = this.eval(s.e, s.line);
        if (cur.t === "list" && s.op === "+") {
          // a += [4] changes the list itself
          const add = [...iterate(value, s.line)];
          checkSize(cur.items.length + add.length, s.line);
          cur.items.push(...add);
          return;
        }
        this.assign(s.id, binary(s.op, cur, value, s.line));
        return;
      }
      case "def":
        this.assign(s.name, {
          t: "func",
          name: s.name,
          params: s.params.map((p) => ({ name: p.name, def: p.def ? this.eval(p.def, s.line) : null })),
          body: s.body,
          locals: assignedNames(s.body, new Set(s.params.map((p) => p.name))),
        });
        return;
      case "return":
        throw new ReturnSignal(s.e ? this.eval(s.e, s.line) : { t: "none" });
      case "pass":
        return;
      case "setitem": {
        const obj = this.eval(s.obj, s.line);
        if (obj.t !== "list") throw new PyError("TypeError", `'${typeName(obj)}' object does not support item assignment`, s.line);
        const i = listIndex(obj, this.eval(s.idx, s.line), s.line, "assignment");
        const value = this.eval(s.e, s.line);
        obj.items[i] = s.op ? binary(s.op, obj.items[i], value, s.line) : value;
        return;
      }
      case "break":
        throw new BreakSignal();
      case "continue":
        throw new ContinueSignal();
      case "if": {
        for (const b of s.branches) {
          if (truthy(this.eval(b.cond, b.line))) {
            this.runBlock(b.body);
            return;
          }
        }
        if (s.orelse) this.runBlock(s.orelse);
        return;
      }
      case "while":
        while (truthy(this.eval(s.cond, s.line))) {
          this.tick(s.line);
          try {
            this.runBlock(s.body);
          } catch (signal) {
            if (signal instanceof BreakSignal) break;
            if (signal instanceof ContinueSignal) continue;
            throw signal;
          }
        }
        return;
      case "for": {
        const iterable = this.eval(s.iter, s.line);
        for (const item of iterate(iterable, s.line)) {
          this.tick(s.line);
          this.assign(s.id, item);
          try {
            this.runBlock(s.body);
          } catch (signal) {
            if (signal instanceof BreakSignal) break;
            if (signal instanceof ContinueSignal) continue;
            throw signal;
          }
        }
        return;
      }
    }
  }

  private eval(e: Expr, line: number): PyValue {
    switch (e.k) {
      case "lit":
        return e.val;
      case "list":
        return { t: "list", items: e.items.map((x) => this.eval(x, line)) };
      case "star":
        throw new PyError("SyntaxError", "can't use starred expression here", line);
      case "name": {
        const v = this.lookup(e.id, line);
        if (v) return v;
        if (BUILTINS.has(e.id)) return { t: "builtin", name: e.id };
        throw new PyError("NameError", `name '${e.id}' is not defined`, line);
      }
      case "un": {
        const v = this.eval(e.e, line);
        if (!isNumeric(v)) throw new PyError("TypeError", `bad operand type for unary ${e.op}: '${typeName(v)}'`, line);
        if (e.op === "+") return isIntLike(v) ? { t: "int", v: toBig(v) } : v;
        return isIntLike(v) ? { t: "int", v: -toBig(v) } : { t: "float", v: -toNum(v) };
      }
      case "not":
        return { t: "bool", v: !truthy(this.eval(e.e, line)) };
      case "logic": {
        const l = this.eval(e.l, line);
        if (e.op === "and") return truthy(l) ? this.eval(e.r, line) : l;
        return truthy(l) ? l : this.eval(e.r, line);
      }
      case "bin":
        return binary(e.op, this.eval(e.l, line), this.eval(e.r, line), line);
      case "cmp": {
        let left = this.eval(e.items[0], line);
        for (let i = 0; i < e.ops.length; i++) {
          const right = this.eval(e.items[i + 1], line);
          const op = e.ops[i];
          const ok =
            op === "in" || op === "not in"
              ? contains(right, left, line) === (op === "in")
              : op === "is" || op === "is not"
                ? same(left, right) === (op === "is")
                : (compare(op, left, right, line) as { v: boolean }).v;
          if (!ok) return { t: "bool", v: false };
          left = right;
        }
        return { t: "bool", v: true };
      }
      case "call":
        return this.call(e, line);
      case "index": {
        const obj = this.eval(e.obj, line);
        const idx = this.eval(e.idx, line);
        if (obj.t === "list") return obj.items[listIndex(obj, idx, line, "")];
        if (obj.t !== "str") throw new PyError("TypeError", `'${typeName(obj)}' object is not subscriptable`, line);
        if (!isIntLike(idx)) throw new PyError("TypeError", `string indices must be integers, not '${typeName(idx)}'`, line);
        const chars = [...obj.v];
        let i = Number(toBig(idx));
        if (i < 0) i += chars.length;
        if (i < 0 || i >= chars.length) throw new PyError("IndexError", "string index out of range", line);
        return { t: "str", v: chars[i] };
      }
      case "slice": {
        const obj = this.eval(e.obj, line);
        if (obj.t !== "str" && obj.t !== "list") throw new PyError("TypeError", `'${typeName(obj)}' object is not subscriptable`, line);
        const num = (x: Expr | null) => {
          if (!x) return null;
          const v = this.eval(x, line);
          if (v.t === "none") return null;
          if (!isIntLike(v)) throw new PyError("TypeError", "slice indices must be integers or None or have an __index__ method", line);
          return Number(toBig(v));
        };
        if (obj.t === "list") return { t: "list", items: sliceIndexes(obj.items.length, num(e.a), num(e.b), num(e.c), line).map((i) => obj.items[i]) };
        const chars = [...obj.v];
        return { t: "str", v: sliceIndexes(chars.length, num(e.a), num(e.b), num(e.c), line).map((i) => chars[i]).join("") };
      }
      case "method": {
        const obj = this.eval(e.obj, line);
        const args = this.args(e.args, line);
        const kw = e.kw.map((k) => ({ name: k.name, v: this.eval(k.e, line) }));
        if (obj.t === "list") return this.listMethod(obj, e.name, args, kw, line);
        if (kw.length) throw new PyError("TypeError", `str.${e.name}() takes no keyword arguments`, line);
        return this.method(obj, e.name, args, line);
      }
      case "fstr":
        return { t: "str", v: e.parts.map((part) => (typeof part === "string" ? part : formatValue(this.eval(part.e, line), part.spec, line))).join("") };
    }
  }

  /** The string methods the lessons use. */
  private method(obj: PyValue, name: string, args: PyValue[], line: number): PyValue {
    if (obj.t !== "str") throw new PyError("AttributeError", `'${typeName(obj)}' object has no attribute '${name}'`, line);
    const s = obj.v;
    const want = (min: number, max: number) => {
      if (args.length < min || args.length > max) {
        const n = min === max ? `exactly ${min} argument${min === 1 ? "" : "s"}` : `at most ${max} arguments`;
        throw new PyError("TypeError", `str.${name}() takes ${n} (${args.length} given)`, line);
      }
    };
    const strArg = (i: number) => {
      const a = args[i];
      if (a.t !== "str") throw new PyError("TypeError", `${name}() argument ${i + 1} must be str, not ${typeName(a)}`, line);
      return a.v;
    };
    const str = (v: string): PyValue => ({ t: "str", v });
    const bool = (v: boolean): PyValue => ({ t: "bool", v });
    const int = (v: number): PyValue => ({ t: "int", v: BigInt(v) });
    const strip = (side: "both" | "left" | "right") => {
      want(0, 1);
      const set = args[0] && args[0].t !== "none" ? strArg(0) : null;
      const skip = (c: string) => (set === null ? /\s/.test(c) : set.includes(c));
      const chars = [...s];
      let a = 0;
      let b = chars.length;
      if (side !== "right") while (a < b && skip(chars[a])) a++;
      if (side !== "left") while (b > a && skip(chars[b - 1])) b--;
      return str(chars.slice(a, b).join(""));
    };
    switch (name) {
      case "upper":
        return want(0, 0), str(s.toUpperCase());
      case "lower":
        return want(0, 0), str(s.toLowerCase());
      case "capitalize":
        return want(0, 0), str(s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s);
      case "title":
        return want(0, 0), str(s.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase()));
      case "swapcase":
        return want(0, 0), str([...s].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join(""));
      case "strip":
        return strip("both");
      case "lstrip":
        return strip("left");
      case "rstrip":
        return strip("right");
      case "replace": {
        want(2, 3);
        const [from, to] = [strArg(0), strArg(1)];
        let count = args[2] ? Number(toBig(args[2])) : -1;
        if (count < 0) return str(from === "" ? s : s.split(from).join(to));
        let out = "";
        let rest = s;
        while (count-- > 0 && from !== "" && rest.includes(from)) {
          const k = rest.indexOf(from);
          out += rest.slice(0, k) + to;
          rest = rest.slice(k + from.length);
        }
        return str(out + rest);
      }
      case "count": {
        want(1, 1);
        const sub = strArg(0);
        return int(sub === "" ? [...s].length + 1 : s.split(sub).length - 1);
      }
      case "find":
      case "index": {
        want(1, 1);
        const k = s.indexOf(strArg(0));
        if (k < 0 && name === "index") throw new PyError("ValueError", "substring not found", line);
        return int(k < 0 ? -1 : [...s.slice(0, k)].length);
      }
      case "startswith":
        return want(1, 1), bool(s.startsWith(strArg(0)));
      case "endswith":
        return want(1, 1), bool(s.endsWith(strArg(0)));
      case "isdigit":
        return want(0, 0), bool(/^\d+$/.test(s));
      case "isalpha":
        return want(0, 0), bool(/^\p{L}+$/u.test(s));
      case "isupper":
        return want(0, 0), bool(/\p{L}/u.test(s) && s === s.toUpperCase());
      case "islower":
        return want(0, 0), bool(/\p{L}/u.test(s) && s === s.toLowerCase());
      case "isspace":
        return want(0, 0), bool(/^\s+$/.test(s));
      case "split": {
        want(0, 1);
        const sep = args[0] && args[0].t !== "none" ? strArg(0) : null;
        if (sep === "") throw new PyError("ValueError", "empty separator", line);
        const parts = sep === null ? s.split(/\s+/).filter((x) => x !== "") : s.split(sep);
        return { t: "list", items: parts.map(str) };
      }
      case "join": {
        want(1, 1);
        const items = [...iterate(args[0], line)];
        items.forEach((x, i) => {
          if (x.t !== "str") throw new PyError("TypeError", `sequence item ${i}: expected str instance, ${typeName(x)} found`, line);
        });
        return str(items.map((x) => (x as { v: string }).v).join(s));
      }
    }
    throw new PyError("AttributeError", `'str' object has no attribute '${name}'`, line);
  }

  /** The list methods the lessons use. */
  private listMethod(obj: Extract<PyValue, { t: "list" }>, name: string, args: PyValue[], kw: { name: string; v: PyValue }[], line: number): PyValue {
    const a = obj.items;
    const none: PyValue = { t: "none" };
    const want = (min: number, max: number) => {
      if (args.length < min || args.length > max) {
        const n = min === max ? (min === 0 ? "no arguments" : "exactly one argument") : `at most ${max} arguments`;
        throw new PyError("TypeError", `list.${name}() takes ${n} (${args.length} given)`, line);
      }
    };
    if (kw.length && name !== "sort") throw new PyError("TypeError", `list.${name}() takes no keyword arguments`, line);
    const find = (x: PyValue) => a.findIndex((y) => (compare("==", y, x, line) as { v: boolean }).v);
    switch (name) {
      case "append":
        want(1, 1);
        checkSize(a.length + 1, line);
        a.push(args[0]);
        return none;
      case "extend": {
        want(1, 1);
        const add = [...iterate(args[0], line)];
        checkSize(a.length + add.length, line);
        a.push(...add);
        return none;
      }
      case "insert": {
        if (args.length !== 2) throw new PyError("TypeError", `insert expected 2 arguments, got ${args.length}`, line);
        if (!isIntLike(args[0])) throw new PyError("TypeError", `'${typeName(args[0])}' object cannot be interpreted as an integer`, line);
        let i = Number(toBig(args[0]));
        if (i < 0) i = Math.max(0, i + a.length);
        checkSize(a.length + 1, line);
        a.splice(Math.min(i, a.length), 0, args[1]);
        return none;
      }
      case "pop": {
        want(0, 1);
        if (!a.length) throw new PyError("IndexError", "pop from empty list", line);
        const i = args.length ? listIndex(obj, args[0], line, "pop") : a.length - 1;
        return a.splice(i, 1)[0];
      }
      case "remove": {
        want(1, 1);
        const i = find(args[0]);
        if (i < 0) throw new PyError("ValueError", "list.remove(x): x not in list", line);
        a.splice(i, 1);
        return none;
      }
      case "index": {
        want(1, 1);
        const i = find(args[0]);
        if (i < 0) throw new PyError("ValueError", `${repr(args[0], line)} is not in list`, line);
        return { t: "int", v: BigInt(i) };
      }
      case "count":
        want(1, 1);
        return { t: "int", v: BigInt(a.filter((y) => (compare("==", y, args[0], line) as { v: boolean }).v).length) };
      case "sort": {
        want(0, 0);
        let reverse = false;
        for (const k of kw) {
          if (k.name !== "reverse") throw new PyError("TypeError", `'${k.name}' is an invalid keyword argument for sort()`, line);
          reverse = truthy(k.v);
        }
        a.splice(0, a.length, ...sortValues(a, reverse, line));
        return none;
      }
      case "reverse":
        want(0, 0);
        a.reverse();
        return none;
      case "clear":
        want(0, 0);
        a.length = 0;
        return none;
      case "copy":
        want(0, 0);
        return { t: "list", items: [...a] };
    }
    throw new PyError("AttributeError", `'list' object has no attribute '${name}'`, line);
  }

  /** Calls a function made with def. */
  private callUser(fn: Extract<PyValue, { t: "func" }>, args: PyValue[], kw: { name: string; v: PyValue }[], line: number): PyValue {
    const vars = new Map<string, PyValue>();
    const n = fn.params.length;
    if (args.length > n) {
      const need = fn.params.filter((p) => !p.def).length;
      const takes = need === n ? `${n} positional argument${n === 1 ? "" : "s"}` : `from ${need} to ${n} positional arguments`;
      throw new PyError("TypeError", `${fn.name}() takes ${takes} but ${args.length} ${args.length === 1 ? "was" : "were"} given`, line);
    }
    args.forEach((v, i) => vars.set(fn.params[i].name, v));
    for (const k of kw) {
      if (!fn.params.some((p) => p.name === k.name)) throw new PyError("TypeError", `${fn.name}() got an unexpected keyword argument '${k.name}'`, line);
      if (vars.has(k.name)) throw new PyError("TypeError", `${fn.name}() got multiple values for argument '${k.name}'`, line);
      vars.set(k.name, k.v);
    }
    const missing = fn.params.filter((p) => !vars.has(p.name) && !p.def).map((p) => `'${p.name}'`);
    if (missing.length) {
      const list = missing.length === 1 ? missing[0] : missing.slice(0, -1).join(", ") + " and " + missing[missing.length - 1];
      throw new PyError("TypeError", `${fn.name}() missing ${missing.length} required positional argument${missing.length === 1 ? "" : "s"}: ${list}`, line);
    }
    for (const p of fn.params) if (!vars.has(p.name)) vars.set(p.name, p.def!);
    if (this.frames.length >= MAX_DEPTH) throw new PyError("RecursionError", "maximum recursion depth exceeded", line);
    this.frames.push({ vars, locals: fn.locals });
    try {
      this.runBlock(fn.body);
    } catch (signal) {
      if (signal instanceof ReturnSignal) return signal.value;
      throw signal;
    } finally {
      this.frames.pop();
    }
    return { t: "none" };
  }

  /** The values of the arguments; *a spreads a list (or a string, a range) into separate ones. */
  private args(list: Expr[], line: number): PyValue[] {
    const out: PyValue[] = [];
    for (const a of list) {
      if (a.k === "star") out.push(...iterate(this.eval(a.e, line), line));
      else out.push(this.eval(a, line));
    }
    return out;
  }

  private call(e: Extract<Expr, { k: "call" }>, line: number): PyValue {
    const fn = this.eval(e.fn, line);
    if (fn.t === "func") {
      const args = this.args(e.args, line);
      return this.callUser(fn, args, e.kw.map((k) => ({ name: k.name, v: this.eval(k.e, line) })), line);
    }
    if (fn.t !== "builtin") throw new PyError("TypeError", `'${typeName(fn)}' object is not callable`, line);
    const args = this.args(e.args, line);

    if (fn.name === "sorted") {
      if (args.length !== 1) throw new PyError("TypeError", `sorted expected 1 argument, got ${args.length}`, line);
      let reverse = false;
      for (const k of e.kw) {
        if (k.name !== "reverse") throw new PyError("TypeError", `'${k.name}' is an invalid keyword argument for sort()`, line);
        reverse = truthy(this.eval(k.e, line));
      }
      return { t: "list", items: sortValues([...iterate(args[0], line)], reverse, line) };
    }

    if (fn.name === "print") {
      let sep = " ";
      let end = "\n";
      for (const { name, e: valueExpr } of e.kw) {
        if (name !== "sep" && name !== "end") {
          throw new PyError("TypeError", `'${name}' is an invalid keyword argument for print()`, line);
        }
        const value = this.eval(valueExpr, line);
        if (value.t !== "str" && value.t !== "none") {
          throw new PyError("TypeError", `${name} must be None or a string, not ${typeName(value)}`, line);
        }
        const text = value.t === "str" ? value.v : name === "sep" ? " " : "\n";
        if (name === "sep") sep = text;
        else end = text;
      }
      this.write("out", args.map((a) => toStr(a, line)).join(sep) + end, line);
      return { t: "none" };
    }

    if (fn.name === "input") {
      if (e.kw.length) throw new PyError("TypeError", "input() takes no keyword arguments", line);
      if (args.length > 1) throw new PyError("TypeError", `input expected at most 1 argument, got ${args.length}`, line);
      const prompt = args[0] ? toStr(args[0], line) : "";
      this.prompts.push(prompt);
      this.write("prompt", prompt, line);
      if (this.nextInput >= this.inputs.length) throw new WaitForInput();
      const answer = this.inputs[this.nextInput++];
      this.events.push({ k: "answer", text: answer });
      return { t: "str", v: answer };
    }

    if (e.kw.length) {
      throw new PyError("TypeError", `${fn.name}() takes no keyword arguments`, line);
    }

    if (fn.name === "range") {
      if (!args.length) throw new PyError("TypeError", "range expected at least 1 argument, got 0", line);
      if (args.length > 3) throw new PyError("TypeError", `range expected at most 3 arguments, got ${args.length}`, line);
      for (const a of args) {
        if (!isIntLike(a)) throw new PyError("TypeError", `'${typeName(a)}' object cannot be interpreted as an integer`, line);
      }
      const n = args.map(toBig);
      const [start, stop, step] = n.length === 1 ? [0n, n[0], 1n] : [n[0], n[1], n[2] ?? 1n];
      if (step === 0n) throw new PyError("ValueError", "range() arg 3 must not be zero", line);
      return { t: "range", start, stop, step };
    }

    if (fn.name === "min" || fn.name === "max") {
      const items = args.length === 1 ? [...iterate(args[0], line)] : args;
      if (!items.length) throw new PyError("ValueError", `${fn.name}() arg is an empty sequence`, line);
      return items.reduce((best, x) => ((compare(fn.name === "min" ? "<" : ">", x, best, line) as { v: boolean }).v ? x : best));
    }

    if (fn.name === "sum") {
      if (!args.length || args.length > 2) throw new PyError("TypeError", `sum() takes at most 2 arguments (${args.length} given)`, line);
      let total: PyValue = args[1] ?? { t: "int", v: 0n };
      for (const x of iterate(args[0], line)) total = binary("+", total, x, line);
      return total;
    }

    if (fn.name === "list") {
      if (args.length > 1) throw new PyError("TypeError", `list expected at most 1 argument, got ${args.length}`, line);
      const items = args.length ? [...iterate(args[0], line)] : [];
      checkSize(items.length, line);
      return { t: "list", items };
    }

    if (fn.name === "len") {
      if (args.length !== 1) throw new PyError("TypeError", `len() takes exactly one argument (${args.length} given)`, line);
      const [v] = args;
      if (v.t === "list") return { t: "int", v: BigInt(v.items.length) };
      if (v.t === "str") return { t: "int", v: BigInt([...v.v].length) };
      if (v.t === "range") return { t: "int", v: BigInt(rangeLength(v)) };
      throw new PyError("TypeError", `object of type '${typeName(v)}' has no len()`, line);
    }

    if (fn.name === "type") {
      if (args.length !== 1) throw new PyError("TypeError", "type() takes 1 argument", line);
      return { t: "type", name: typeName(args[0]) };
    }

    if (fn.name === "round") {
      if (!args.length || args.length > 2) throw new PyError("TypeError", `round() takes at most 2 arguments (${args.length} given)`, line);
      const [x, nd] = args;
      if (!isNumeric(x)) throw new PyError("TypeError", `type ${typeName(x)} doesn't define __round__ method`, line);
      if (nd && !isIntLike(nd)) throw new PyError("TypeError", `'${typeName(nd)}' object cannot be interpreted as an integer`, line);
      if (isIntLike(x)) return { t: "int", v: toBig(x) };
      if (!nd) {
        // Python rounds halves to the even number: round(2.5) == 2, round(3.5) == 4
        const f = Math.floor(x.v);
        const diff = x.v - f;
        const r = diff > 0.5 ? f + 1 : diff < 0.5 ? f : f % 2 === 0 ? f : f + 1;
        return { t: "int", v: BigInt(r) };
      }
      const k = Number(toBig(nd));
      return { t: "float", v: Number(x.v.toFixed(Math.max(0, Math.min(15, k)))) };
    }

    if (args.length > 1) throw new PyError("TypeError", `${fn.name}() takes at most 1 argument (${args.length} given)`, line);
    const v = args[0];

    if (fn.name === "bool") return { t: "bool", v: v ? truthy(v) : false };

    if (fn.name === "abs") {
      if (!v || !isNumeric(v)) throw new PyError("TypeError", `bad operand type for abs(): '${v ? typeName(v) : "NoneType"}'`, line);
      return isIntLike(v) ? { t: "int", v: toBig(v) < 0n ? -toBig(v) : toBig(v) } : { t: "float", v: Math.abs(toNum(v)) };
    }

    if (fn.name === "str") return { t: "str", v: v ? toStr(v, line) : "" };

    if (fn.name === "int") {
      if (!v) return { t: "int", v: 0n };
      if (isIntLike(v)) return { t: "int", v: toBig(v) };
      if (v.t === "float") {
        if (!Number.isFinite(v.v)) throw new PyError("OverflowError", "cannot convert float infinity to integer", line);
        return { t: "int", v: BigInt(Math.trunc(v.v)) };
      }
      if (v.t === "str" && /^\s*[+-]?\d[\d_]*\s*$/.test(v.v)) return { t: "int", v: BigInt(v.v.trim().replace(/_/g, "")) };
      if (v.t === "str") throw new PyError("ValueError", `invalid literal for int() with base 10: ${repr(v, line)}`, line);
      throw new PyError("TypeError", `int() argument must be a string or a number, not '${typeName(v)}'`, line);
    }

    // float()
    if (!v) return { t: "float", v: 0 };
    if (isNumeric(v)) return { t: "float", v: toNum(v) };
    if (v.t === "str" && v.v.trim() !== "" && !Number.isNaN(Number(v.v.trim()))) return { t: "float", v: Number(v.v.trim()) };
    if (v.t === "str") throw new PyError("ValueError", `could not convert string to float: ${repr(v, line)}`, line);
    throw new PyError("TypeError", `float() argument must be a string or a real number, not '${typeName(v)}'`, line);
  }
}

/** a is b: the same list or function; for simple values — the same value, like Python does for small ones. */
function same(a: PyValue, b: PyValue): boolean {
  if (a === b) return true;
  if (a.t !== b.t) return false;
  if (a.t === "none") return true;
  if (a.t === "list" || a.t === "func") return false;
  return JSON.stringify(a, (_k, v) => (typeof v === "bigint" ? v.toString() : v)) === JSON.stringify(b, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
}

function truthy(v: PyValue): boolean {
  switch (v.t) {
    case "bool":
      return v.v;
    case "int":
      return v.v !== 0n;
    case "float":
      return v.v !== 0;
    case "str":
      return v.v.length > 0;
    case "none":
      return false;
    case "range":
      return rangeLength(v) > 0;
    case "list":
      return v.items.length > 0;
    default:
      return true;
  }
}

function rangeLength(r: Extract<PyValue, { t: "range" }>) {
  const { start, stop, step } = r;
  if (step > 0n) return stop > start ? Number((stop - start + step - 1n) / step) : 0;
  return start > stop ? Number((start - stop - step - 1n) / -step) : 0;
}

/** The position a list index points to; IndexError if there is no such element. */
function listIndex(l: Extract<PyValue, { t: "list" }>, idx: PyValue, line: number, what: "" | "assignment" | "pop"): number {
  if (!isIntLike(idx)) throw new PyError("TypeError", `list indices must be integers or slices, not ${typeName(idx)}`, line);
  let i = Number(toBig(idx));
  if (i < 0) i += l.items.length;
  if (i < 0 || i >= l.items.length) throw new PyError("IndexError", what === "pop" ? "pop index out of range" : `list ${what ? what + " " : ""}index out of range`, line);
  return i;
}

function sortValues(items: PyValue[], reverse: boolean, line: number): PyValue[] {
  const less = (x: PyValue, y: PyValue) => (compare("<", x, y, line) as { v: boolean }).v;
  const out = [...items].sort((x, y) => (less(x, y) ? -1 : less(y, x) ? 1 : 0));
  return reverse ? out.reverse() : out;
}

function* iterate(v: PyValue, line: number): Generator<PyValue> {
  if (v.t === "list") {
    // like Python: a list that grows while it is walked is walked further
    for (let i = 0; i < v.items.length; i++) yield v.items[i];
    return;
  }
  if (v.t === "str") {
    for (const ch of v.v) yield { t: "str", v: ch };
    return;
  }
  if (v.t === "range") {
    for (let i = v.start; v.step > 0n ? i < v.stop : i > v.stop; i += v.step) yield { t: "int", v: i };
    return;
  }
  throw new PyError("TypeError", `'${typeName(v)}' object is not iterable`, line);
}

function contains(container: PyValue, item: PyValue, line: number): boolean {
  if (container.t === "str") {
    if (item.t !== "str") throw new PyError("TypeError", `'in <string>' requires string as left operand, not ${typeName(item)}`, line);
    return container.v.includes(item.v);
  }
  if (container.t === "list") return container.items.some((y) => (compare("==", y, item, line) as { v: boolean }).v);
  if (container.t === "range") {
    if (!isIntLike(item)) return false;
    const x = toBig(item);
    const { start, stop, step } = container;
    const inside = step > 0n ? x >= start && x < stop : x <= start && x > stop;
    return inside && (x - start) % step === 0n;
  }
  throw new PyError("TypeError", `argument of type '${typeName(container)}' is not iterable`, line);
}

function hintFor(type: string, message: string, source: string): string {
  if (type === "IndexError") {
    if (message.startsWith("pop from empty")) return "Список пустой — из него нечего достать. Проверь перед pop(), что в нём что-то есть: if a:";
    if (message.startsWith("list")) return "Такого элемента в списке нет. Номера начинаются с 0, последний — len(a) - 1. С конца считают так: a[-1].";
    return "Такой буквы в строке нет. Номера букв начинаются с 0, последняя — len(строка) - 1. С конца считают так: s[-1].";
  }
  if (type === "AttributeError") {
    const name = /'([^']+)'$/.exec(message)?.[1] ?? "";
    if (message.startsWith("'str'")) return `У строк нет метода «${name}». Проверь, как он пишется: upper(), lower(), replace(), find(), split()…`;
    if (message.startsWith("'list'")) return `У списков нет метода «${name}». Проверь, как он пишется: append(), pop(), remove(), sort()…`;
    if (message.startsWith("'NoneType'")) return "Здесь None — «ничего». Так бывает, если взять результат функции без return или метода вроде sort(), который меняет список и ничего не возвращает.";
    return "Методы вроде upper() есть у строк, а append() — у списков. Если это число — сначала сделай из него строку: str(x).";
  }
  if (type === "UnboundLocalError") {
    const name = /'([^']+)'/.exec(message)?.[1] ?? "";
    return `Внутри функции есть запись в «${name}», поэтому Python считает её своей, местной переменной — а значения в ней ещё нет. Передай значение в функцию параметром и верни результат через return.`;
  }
  if (type === "RecursionError") return "Функция вызывает сама себя без конца. Должен быть случай, когда она останавливается и просто возвращает ответ.";
  if (type === "TypeError" && message.includes("required positional argument")) return "Функции не хватает значений: сколько параметров в скобках после def, столько аргументов нужно передать при вызове (если у параметра нет значения по умолчанию).";
  if (type === "TypeError" && message.includes("positional argument") && message.includes("given")) return "Передано больше значений, чем параметров у функции. Посмотри на строку def: сколько имён в скобках — столько и аргументов.";
  if (type === "TypeError" && message.includes("unexpected keyword argument")) return "У функции нет параметра с таким именем. Проверь, как он назван в строке def.";
  if (type === "TypeError" && message.startsWith("list indices must be integers")) return "В квадратных скобках нужен номер элемента — целое число: a[0]. Если номер пришёл из input(), оберни его в int(...).";
  if (type === "TypeError" && message.startsWith("can only concatenate list")) return "К списку через + можно прибавить только другой список: a + [5]. Чтобы добавить один элемент, пиши a.append(5).";
  if (type === "TypeError" && message.startsWith("sequence item")) return "join склеивает только строки. Числа сначала преврати в текст: str(x).";
  if (type === "ValueError" && message.includes("not in list")) return "Такого значения в списке нет. Проверь заранее: if x in a:";
  if (type === "SyntaxError" && message.startsWith("f-string")) return "В f-строке внутри фигурных скобок пишут переменную или выражение: f\"Привет, {name}!\". Чтобы напечатать саму скобку, удвой её: {{ или }}.";
  if (type === "TypeError" && message.includes("does not support item assignment") && message.startsWith("'str'")) return "Строку нельзя поменять по одной букве. Создай новую строку: s = s.replace(\"а\", \"о\") или склей её из кусочков.";
  if (type === "TypeError" && message.startsWith("string indices must be integers")) return "В квадратных скобках нужен номер буквы — целое число: s[0]. Если номер пришёл из input(), оберни его в int(...).";
  if (type === "TypeError" && message.includes("is not subscriptable")) {
    if (message.startsWith("'function'")) return "Функцию вызывают круглыми скобками: f(5), а не квадратными.";
    return "Квадратные скобки работают со строками и списками: s[0]. У числа нет букв — сначала сделай из него строку: str(x)[0].";
  }
  if (type === "TypeError" && message.includes("is not callable")) return "Круглые скобки после имени — это вызов функции. Похоже, в этой переменной лежит не функция, а значение.";
  if (type === "ValueError" && message === "substring not found") return "Такого кусочка в строке нет. Метод find() в этом случае не ломается, а возвращает -1.";
  if (type === "ValueError" && message.startsWith("Invalid format specifier")) return "После двоеточия в f-строке пиши формат числа, например {x:.2f} — два знака после точки.";
  if (type === "NameError") {
    const name = /'(.+)'/.exec(message)?.[1] ?? "";
    if (name.toLowerCase() === "print" || BUILTINS.has(name.toLowerCase())) {
      return `Команды в Python пишутся маленькими буквами: ${name.toLowerCase()}, а не ${name}.`;
    }
    return `Python не знает слова «${name}». Если это переменная — сначала создай её: ${name} = ... Если это текст — возьми его в кавычки: "${name}".`;
  }
  if (type === "IndentationError") {
    if (message.startsWith("expected an indented block")) return "После строки с двоеточием : следующие строки должны начинаться с отступа — 4 пробела (или клавиша Tab).";
    if (message.startsWith("unindent")) return "Отступы не совпадают: у строк одного блока должно быть одинаковое число пробелов в начале.";
    return "Лишний отступ: эта строка не внутри if, for, while или def — убери пробелы в начале.";
  }
  if (type === "Timeout") return "Цикл, похоже, никогда не заканчивается. Проверь, что условие while когда-нибудь станет ложным — например, что переменная меняется внутри цикла.";
  if (type === "SyntaxError") {
    if (message === "expected ':'") return "В конце строки с if, elif, else, for, while или def нужно двоеточие :";
    if (message.includes("Maybe you meant '=='")) return "Чтобы сравнить, пиши два знака равно: ==. Один знак = — это запись в переменную.";
    if (message.includes("outside loop")) return "break и continue работают только внутри цикла for или while.";
    if (message.includes("'return' outside function")) return "return пишут только внутри функции — в блоке под def.";
    if (message.includes("parameter without a default")) return "Параметры со значением по умолчанию (b=2) пишут в конце, после обычных.";
    if (message.startsWith("cannot assign to expression")) return "Слева от = должна быть переменная или элемент списка a[0]. Чтобы сравнить, пиши ==.";
    if (message.includes("Did you mean 'in'")) return "Цикл for пишется так: for i in range(5):";
    if (message.startsWith("unterminated string")) return "Кавычка открыта, но не закрыта. Текст должен быть с кавычками с обеих сторон.";
    if (message.includes("was never closed")) return "Не хватает закрывающей скобки ) в конце.";
    if (message.startsWith("unmatched")) return "Лишняя закрывающая скобка ) — у неё нет пары.";
    if (message === "expected '('") return "После имени функции в def нужны скобки: def hello():";
    if (message.startsWith("Missing parentheses")) return "После print обязательно нужны круглые скобки: print(...).";
    if (message.startsWith("invalid character")) return "В коде «кривые» кавычки или странный символ. Используй обычные кавычки \" или '.";
    if (message.includes("forgot a comma")) return "Между значениями внутри print нужна запятая.";
    if (message.startsWith("invalid decimal literal")) return "Число не может сразу переходить в буквы. Если это текст — возьми его в кавычки.";
    if (message.startsWith("positional argument follows")) return "sep= и end= пишутся в самом конце, после всех значений.";
    if (/print\s*\(.*\)\s*\(/.test(source) || /\)\s*\w/.test(source)) return "Проверь, что после закрывающей скобки ничего не написано.";
    return "Python не понял запись. Проверь кавычки, скобки и запятые.";
  }
  if (type === "TypeError") {
    if (message.startsWith("can only concatenate str")) {
      return "Текст и число нельзя склеить через +. В print можно поставить запятую: print(\"Мне\", 12). А если число пришло из input(), там на самом деле текст — оберни его: int(input(...)).";
    }
    if (message.includes("(not \"str\")") || (message.startsWith("unsupported operand") && message.includes("'int' and 'str'"))) {
      return "Здесь встретились число и текст. Помни: input() всегда возвращает текст — чтобы получить число, пиши int(input(...)).";
    }
    if (message.startsWith("unsupported operand") && message.includes("'str'")) return "Нельзя делать математику с текстом. Убери кавычки у чисел.";
    if (message.includes("can't multiply sequence")) return "Текст можно умножить только на целое число.";
    if (message.includes("invalid keyword argument")) return "У print есть только два особых параметра: sep и end.";
    if (message.includes("must be None or a string")) return "Значения sep и end должны быть текстом в кавычках.";
    if (message.includes("cannot be interpreted as an integer")) return "range() принимает только целые числа. Если число пришло из input(), оберни его: int(input()).";
    if (message.includes("not supported between")) return "Сравнивать можно число с числом или текст с текстом. Если число пришло из input(), оберни его в int(...).";
    if (message.includes("is not iterable")) return "Перебирать в for можно range(...), строку или список.";
    return "Значения не подходят друг к другу по типу.";
  }
  if (type === "ZeroDivisionError") return "На ноль делить нельзя — даже Python так не умеет.";
  if (type === "ValueError") return "Программа ждала число, а получила текст, который нельзя превратить в число. Введи цифры.";
  if (type === "OverflowError" || type === "MemoryError") return "Получилось слишком большое значение для тренажёра.";
  if (type === "OutputLimit") return "Программа печатает слишком много. Если это цикл — проверь, что он когда-нибудь заканчивается: переменная в условии while должна меняться.";
  return "";
}

type SrcLine = { no: number; indent: number; text: string };

/** Turns indented lines into blocks the way Python does: a line ending with ":" opens a block. */
function buildProgram(lines: string[]): Stmt[] {
  const src: SrcLine[] = [];
  lines.forEach((raw, i) => {
    if (/^\s*(#.*)?$/.test(raw)) return;
    const expanded = raw.replace(/\t/g, "    ");
    const indent = expanded.length - expanded.trimStart().length;
    src.push({ no: i + 1, indent, text: expanded.trimStart() });
  });
  let pos = 0;

  const body = (parser: Parser, header: SrcLine, kw: string, outer: number, loops: number, fn: boolean): Stmt[] => {
    if (!parser.atEnd()) {
      // one-line form: if x > 0: print(x)
      return [{ ...parser.parseSimple(loops, fn), line: header.no }];
    }
    const nextLine = src[pos];
    if (!nextLine || nextLine.indent <= outer) {
      throw new PyError("IndentationError", `expected an indented block after ${kw === "function definition" ? kw : `'${kw}' statement`} on line ${header.no}`, nextLine?.no ?? header.no);
    }
    return block(nextLine.indent, loops, fn);
  };

  const block = (indent: number, loops: number, fn: boolean): Stmt[] => {
    const out: Stmt[] = [];
    let afterBlock = false;
    while (pos < src.length) {
      const ln = src[pos];
      if (ln.indent < indent) break;
      if (ln.indent > indent) {
        throw new PyError("IndentationError", afterBlock ? "unindent does not match any outer indentation level" : "unexpected indent", ln.no);
      }
      pos++;
      const parser = new Parser(tokenize(ln.text, ln.no), ln.no);
      const kw = parser.headerKeyword();
      afterBlock = false;

      if (kw === "elif" || kw === "else") parser.fail();

      if (kw === "if") {
        const branches: { cond: Expr; body: Stmt[]; line: number }[] = [];
        const h = parser.parseHeader();
        branches.push({ cond: h.cond!, body: body(parser, ln, "if", indent, loops, fn), line: ln.no });
        let orelse: Stmt[] | null = null;
        while (pos < src.length && src[pos].indent === indent) {
          const nx = src[pos];
          const p2 = new Parser(tokenize(nx.text, nx.no), nx.no);
          const k2 = p2.headerKeyword();
          if (k2 !== "elif" && k2 !== "else") break;
          pos++;
          const h2 = p2.parseHeader();
          if (k2 === "elif") branches.push({ cond: h2.cond!, body: body(p2, nx, "elif", indent, loops, fn), line: nx.no });
          else {
            orelse = body(p2, nx, "else", indent, loops, fn);
            break;
          }
        }
        out.push({ k: "if", branches, orelse, line: ln.no });
        afterBlock = true;
        continue;
      }
      if (kw === "while") {
        const h = parser.parseHeader();
        out.push({ k: "while", cond: h.cond!, body: body(parser, ln, "while", indent, loops + 1, fn), line: ln.no });
        afterBlock = true;
        continue;
      }
      if (kw === "for") {
        const h = parser.parseHeader();
        out.push({ k: "for", id: h.id!, iter: h.iter!, body: body(parser, ln, "for", indent, loops + 1, fn), line: ln.no });
        afterBlock = true;
        continue;
      }
      if (kw === "def") {
        // break and continue do not reach a loop outside the function
        const h = parser.parseHeader();
        out.push({ k: "def", name: h.id!, params: h.params!, body: body(parser, ln, "function definition", indent, 0, true), line: ln.no });
        afterBlock = true;
        continue;
      }
      out.push({ ...parser.parseSimple(loops, fn), line: ln.no });
    }
    return out;
  };

  if (src.length && src[0].indent > 0) throw new PyError("IndentationError", "unexpected indent", src[0].no);
  const program = block(0, 0, false);
  if (pos < src.length) throw new PyError("IndentationError", "unindent does not match any outer indentation level", src[pos].no);
  return program;
}

/**
 * Runs the program from the start, feeding `inputs` to input() in order.
 * If the program asks for more answers than given, it stops with `waiting: true`;
 * the caller collects the answer and runs again with one more input.
 */
export function runPython(code: string, inputs: string[] = []): RunResult {
  const lines = code.replace(/\r\n?/g, "\n").split("\n");
  const empty = { output: "", printed: "", events: [], waiting: false, prompts: [] };

  const toError = (err: unknown): PyErrorInfo => {
    if (!(err instanceof PyError)) throw err;
    const source = lines[err.line - 1] ?? "";
    return { type: err.pyType, message: err.pyMessage, line: err.line, source, hint: hintFor(err.pyType, err.pyMessage, source) };
  };

  let program: Stmt[];
  try {
    program = buildProgram(lines);
  } catch (err) {
    return { ...empty, error: toError(err) };
  }

  const machine = new Machine(inputs);
  const snapshot = () => ({
    output: machine.output,
    printed: machine.printed,
    events: machine.events,
    prompts: machine.prompts,
    waiting: false,
  });
  try {
    machine.runBlock(program);
  } catch (err) {
    if (err instanceof WaitForInput) return { ...snapshot(), waiting: true };
    return { ...snapshot(), error: toError(err) };
  }
  return snapshot();
}

/** Signs that look alike (– — -, ё е, x х ×, « ") and spaces at the ends of lines are not mistakes. */
const plain = (s: string) =>
  s
    .replace(/[‐-―−]/g, "-")
    .replace(/[×хХX]/g, "x")
    .replace(/ё/g, "е")
    .replace(/Ё/g, "Е")
    .replace(/[«»“”„]/g, '"')
    .replace(/…/g, "...")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n+$/, "");

export function sameOutput(actual: string, expected: string) {
  return plain(actual) === plain(expected);
}
