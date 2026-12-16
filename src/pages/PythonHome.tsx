import { FileCode } from "lucide-react";
import { CatalogBanner } from "../components/CatalogBanner";
import { TopicGroups } from "../components/TopicGrid";

export function PythonHome() {
  return (
    <div>
      <div className="mb-8">
        <CatalogBanner
          image="python"
          icon={<FileCode className="h-8 w-8" strokeWidth={2} />}
          kicker="main.py — файл с программой на Python"
          title="Тренажёр по Python"
          note="Учимся писать настоящие программы. В каждой теме — игра с живым терминалом, где сразу видно, что напечатает твой код, а потом практика с заданиями."
        />
      </div>
      <TopicGroups
        groups={[
          { title: "Первые программы", note: "Вывод, ввод, переменные и типы.", ids: ["python-print", "python-input", "python-variables", "python-types"] },
          { title: "Условия и циклы", note: "Программа выбирает и повторяет.", ids: ["python-if", "python-logic", "python-for", "python-while"] },
          { title: "Строки, списки, словари", note: "Как хранить много данных и работать с ними.", ids: ["python-strings", "python-string-methods", "python-lists", "python-list-methods", "python-dicts"] },
          { title: "Функции", note: "Свои команды.", ids: ["python-functions"] },
          { title: "Библиотеки", note: "Готовые команды от других программистов: встроенные и те, что нужно установить.", ids: ["python-modules", "python-packages"] },
        ]}
      />
    </div>
  );
}
