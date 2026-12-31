import type { Page } from '@/payload-types'

type RichText = NonNullable<Page['hero']['richText']>

// First HTTP rendering gate: the native Lexical converter receives only plain paragraphs.
// Relationships, links, embeds, uploads and block rendering are qualified separately.
export function isPlainRichText(value: unknown): value is RichText {
  if (!value || typeof value !== 'object' || !('root' in value)) return false
  const root = value.root
  if (!root || typeof root !== 'object' || !('type' in root) || root.type !== 'root' ||
      !('children' in root) || !Array.isArray(root.children)) return false
  return root.children.length <= 100 && root.children.every(paragraph =>
    paragraph && typeof paragraph === 'object' && paragraph.type === 'paragraph' &&
    Array.isArray(paragraph.children) && paragraph.children.length <= 100 &&
    paragraph.children.every((node: unknown) =>
      Boolean(node && typeof node === 'object' && 'type' in node && node.type === 'text' &&
        'text' in node && typeof node.text === 'string' && node.text.length <= 10000 &&
        'style' in node && node.style === '')))
}
