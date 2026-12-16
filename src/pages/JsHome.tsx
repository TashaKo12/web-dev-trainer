import { TopicGroups } from "../components/TopicGrid";

/** «JavaScript: синтаксис»: the language itself, without a web page. The topics follow the Python course. */
export function JsHome() {
  return (
    <div>
      <h1 className="mb-2 text-3xl font-extrabold text-slate-800 sm:text-4xl">JavaScript: синтаксис</h1>
      <p className="mb-8 max-w-2xl text-slate-600">
        Учим сам язык, без HTML и веб-страниц: программа печатает в консоль и задаёт вопросы. Темы идут в том же порядке, что и в Python, поэтому
        языки легко сравнивать.
      </p>
      <TopicGroups
        groups={[
          { title: "Первые программы", note: "Вывод, ввод, переменные и типы.", ids: ["jsc-log", "jsc-prompt", "jsc-variables", "jsc-types"] },
          { title: "Условия и циклы", note: "Программа выбирает и повторяет.", ids: ["jsc-if", "jsc-logic", "jsc-for", "jsc-while"] },
          { title: "Строки, массивы, объекты", note: "Как хранить много данных и работать с ними.", ids: ["jsc-strings", "jsc-string-methods", "jsc-arrays", "jsc-array-methods", "jsc-objects"] },
          { title: "Функции", note: "Свои команды.", ids: ["jsc-functions"] },
          { title: "Готовые команды", note: "Встроенные помощники и пакеты, которые нужно установить.", ids: ["jsc-builtins", "jsc-npm"] },
        ]}
      />
    </div>
  );
}
