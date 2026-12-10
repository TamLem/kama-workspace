export function markdownHtml(markdown: string): string;
export function mountMarkdownEditor(
  host: HTMLElement,
  options: {
    label: string;
    value?: string;
    placeholder?: string;
    limit?: number;
    onChange?: (value: string) => void;
    allowPreview?: boolean;
    initialMode?: "visual" | "markdown" | "preview";
  },
): {
  readonly value: string;
  destroy: () => void;
  focus: () => void;
};
