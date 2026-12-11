function extractLexicalText(node: unknown): string {
  if (!node || typeof node !== "object") return "";

  const n = node as {
    type?: unknown;
    text?: unknown;
    children?: unknown;
  };

  if (n.type === "linebreak") return "\n";
  if (typeof n.text === "string") return n.text;

  if (!Array.isArray(n.children)) return "";

  const childTexts = n.children.map((child) => extractLexicalText(child));

  // Bloques que deben separarse por salto de línea.
  if (n.type === "root") {
    return childTexts
      .map((t) => t.trimEnd())
      .filter((t) => t.trim().length > 0)
      .join("\n\n");
  }

  if (n.type === "paragraph" || n.type === "heading" || n.type === "quote") {
    return childTexts.join("");
  }

  if (n.type === "list") {
    return childTexts
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => `• ${t}`)
      .join("\n");
  }

  if (n.type === "listitem") {
    return childTexts.join("").trim();
  }

  if (n.type === "link" || n.type === "autolink") {
    return childTexts.join("");
  }

  return childTexts.join("");
}

export function extractProductDescription(description: unknown): string | null {
  if (typeof description === "string") {
    const trimmed = description.trim();
    return trimmed || null;
  }
  if (!description || typeof description !== "object") return null;

  // Estructura Lexical (Payload richText)
  const root = (description as { root?: unknown }).root;
  if (root && typeof root === "object") {
    const text = extractLexicalText(root).trim();
    return text || null;
  }

  // Fallback defensivo para otras estructuras
  const maybeText = (description as { text?: unknown }).text;
  if (typeof maybeText === "string" && maybeText.trim()) return maybeText.trim();

  return null;
}
