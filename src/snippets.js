import examples from "../examples.json";

const storageKey = "coding-problem-pyodide:snippets";
const textFields = ["name", "input", "code", "output"];

function copyExamples() {
  return examples.map(example => ({ ...example }));
}

function readSnippets() {
  const stored = window.localStorage.getItem(storageKey);
  try {
    const snippets = JSON.parse(stored);
    if (
      Array.isArray(snippets) &&
      snippets.every(
        snippet =>
          snippet &&
          typeof snippet.id === "string" &&
          /^[1-9]\d*$/.test(snippet.id) &&
          Number.isSafeInteger(Number(snippet.id)) &&
          textFields.every(field => typeof snippet[field] === "string")
      )
    ) {
      return snippets;
    }
  } catch (error) {
    // An invalid stored value has the same starting point as a first visit.
  }
  return copyExamples();
}

export function loadSnippets() {
  try {
    return readSnippets();
  } catch (error) {
    return copyExamples();
  }
}

export async function saveSnippet(id, snippet) {
  const save = () => {
    const items = readSnippets();
    const savedId =
      id ||
      String(
        items.reduce((max, item) => Math.max(max, Number(item.id)), 0) + 1
      );
    const entry = { ...snippet, id: savedId };
    if (id) {
      const index = items.findIndex(item => item.id === id);
      if (index === -1) {
        throw new Error("Snippet is missing from browser storage");
      }
      items.splice(index, 1, entry);
    } else {
      items.push(entry);
    }
    window.localStorage.setItem(storageKey, JSON.stringify(items));
    return { items, id: savedId };
  };

  return navigator.locks ? navigator.locks.request(storageKey, save) : save();
}
