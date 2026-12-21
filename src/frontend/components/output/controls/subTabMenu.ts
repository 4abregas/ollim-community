export type SubTabMenuItem = { type: "title"; label: string } | { type: "item"; label: string; desc?: string; danger?: boolean; disabled?: boolean; action: () => void }
