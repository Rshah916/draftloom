import { DEFAULT_AUTO_LAYOUT, DEFAULT_CONSTRAINTS, type DesignNode, type DtcgTokenDocument } from '@/types/editor';

export type StylePresetId =
  | 'minimal'
  | 'glassmorphism'
  | 'neumorphism'
  | 'neo-brutalism'
  | 'claymorphism'
  | 'bento'
  | 'swiss'
  | 'retro'
  | 'dark-futuristic';

export interface StylePreset {
  id: StylePresetId;
  label: string;
  description: string;
  surface: string;
  bg: string;
  text: string;
  accent: string;
  border: string;
  borderWidth: number;
  radius: number;
  shadowBlur: number;
  shadowColor: string;
}

export const STYLE_PRESETS: StylePreset[] = [
  { id: 'minimal', label: 'Minimal', description: 'Calm whitespace, hairline borders', surface: '#FFFFFF', bg: '#F5F6F8', text: '#0F172A', accent: '#2563EB', border: '#E2E8F0', borderWidth: 1, radius: 8, shadowBlur: 0, shadowColor: 'transparent' },
  { id: 'glassmorphism', label: 'Glassmorphism', description: 'Translucent frosted layers', surface: 'rgba(255,255,255,0.72)', bg: '#E0E7FF', text: '#0F172A', accent: '#4F46E5', border: 'rgba(255,255,255,0.65)', borderWidth: 1.5, radius: 16, shadowBlur: 18, shadowColor: 'rgba(79,70,229,0.18)' },
  { id: 'neumorphism', label: 'Neumorphism', description: 'Soft extruded monochrome depth', surface: '#E8ECF1', bg: '#E8ECF1', text: '#1E293B', accent: '#3B82F6', border: 'transparent', borderWidth: 0, radius: 14, shadowBlur: 14, shadowColor: 'rgba(100,116,139,0.28)' },
  { id: 'neo-brutalism', label: 'Neo-Brutalism', description: 'Bold outlines & crisp offset shadows', surface: '#FEF08A', bg: '#FFFBEB', text: '#0A0A0A', accent: '#EC4899', border: '#0A0A0A', borderWidth: 3, radius: 4, shadowBlur: 0, shadowColor: '#0A0A0A' },
  { id: 'claymorphism', label: 'Claymorphism', description: 'Puffy rounded tactile surfaces', surface: '#FDE8E8', bg: '#FDF2F8', text: '#1F2937', accent: '#E11D48', border: '#FFFFFF', borderWidth: 2, radius: 22, shadowBlur: 18, shadowColor: 'rgba(225,29,72,0.16)' },
  { id: 'bento', label: 'Bento', description: 'Structured modular rounded tiles', surface: '#FFFFFF', bg: '#EEF2F6', text: '#0F172A', accent: '#0D9488', border: '#CBD5E1', borderWidth: 1, radius: 18, shadowBlur: 6, shadowColor: 'rgba(15,23,42,0.06)' },
  { id: 'swiss', label: 'Swiss', description: 'Grid rigor, sharp geometry & bold type', surface: '#FFFFFF', bg: '#F4F4F5', text: '#09090B', accent: '#DC2626', border: '#09090B', borderWidth: 1, radius: 0, shadowBlur: 0, shadowColor: 'transparent' },
  { id: 'retro', label: 'Retro', description: 'Warm nostalgic cream & terracotta', surface: '#FDF6E3', bg: '#EFE6CC', text: '#3B2F2F', accent: '#C2410C', border: '#8B6F47', borderWidth: 2, radius: 6, shadowBlur: 0, shadowColor: '#3B2F2F' },
  { id: 'dark-futuristic', label: 'Dark Futuristic', description: 'Obsidian neon accent telemetry', surface: '#111827', bg: '#030712', text: '#F9FAFB', accent: '#22D3EE', border: '#0EA5E9', borderWidth: 1, radius: 10, shadowBlur: 16, shadowColor: 'rgba(34,211,238,0.28)' }
];

export interface DesignSystemEntry {
  id: string;
  name: string;
  repoSlug: string;
  license: string;
  accent: string;
  radius: number;
  note: string;
}

export const DESIGN_SYSTEM_ENTRIES: DesignSystemEntry[] = [
  { id: 'inter-clean', name: 'Calm Studio (Original)', repoSlug: 'draftloom/original', license: 'MIT / OFL-1.1 / ISC', accent: '#2563EB', radius: 12, note: 'Original Apple-inspired proportions using Inter & Lucide. No SF Pro, SF Symbols, or Apple logos.' },
  { id: 'shadcn', name: 'shadcn/ui Patterns', repoSlug: 'shadcn-ui/ui', license: 'MIT', accent: '#18181B', radius: 6, note: 'Clean accessible radix-style primitives rebuilt as editable layers.' },
  { id: 'material', name: 'Material 3 Patterns', repoSlug: 'material-components/material-web', license: 'Apache-2.0', accent: '#6750A4', radius: 20, note: 'Material Web 3 tonal elevation & pill controls rebuilt natively.' },
  { id: 'fluent', name: 'Fluent Patterns', repoSlug: 'microsoft/fluentui', license: 'MIT (code only)', accent: '#0F6CBD', radius: 4, note: 'Code patterns only — zero Microsoft logos, icons, or brand fonts.' },
  { id: 'carbon', name: 'Carbon Patterns', repoSlug: 'carbon-design-system/carbon', license: 'Apache-2.0', accent: '#0F62FE', radius: 0, note: '8pt grid & sharp enterprise hierarchy rebuilt natively.' },
  { id: 'primer', name: 'Primer Patterns', repoSlug: 'primer/react', license: 'MIT', accent: '#1F883D', radius: 6, note: 'Developer-focused UI primitives rebuilt as editable layers.' },
  { id: 'antd', name: 'Ant Design Patterns', repoSlug: 'ant-design/ant-design', license: 'MIT', accent: '#1677FF', radius: 6, note: 'Data-dense enterprise controls rebuilt as editable layers.' },
  { id: 'lucide', name: 'Lucide Icon Set', repoSlug: 'lucide-icons/lucide', license: 'ISC (+ Feather MIT)', accent: '#F97316', radius: 8, note: 'Consistent 24px stroke icons bundled directly in Draftloom.' }
];

export type LibraryComponentKind =
  | 'button'
  | 'input'
  | 'card'
  | 'navbar'
  | 'tab-bar'
  | 'modal'
  | 'list'
  | 'toggle'
  | 'dropdown'
  | 'avatar';

export const LIBRARY_COMPONENT_KINDS: Array<{ id: LibraryComponentKind; label: string; width: number; height: number }> = [
  { id: 'button', label: 'Button', width: 144, height: 44 },
  { id: 'input', label: 'Input', width: 260, height: 44 },
  { id: 'card', label: 'Card', width: 300, height: 180 },
  { id: 'navbar', label: 'Navbar', width: 390, height: 56 },
  { id: 'tab-bar', label: 'Tab Bar', width: 390, height: 64 },
  { id: 'modal', label: 'Modal', width: 340, height: 220 },
  { id: 'list', label: 'List Item', width: 320, height: 64 },
  { id: 'toggle', label: 'Toggle', width: 52, height: 30 },
  { id: 'dropdown', label: 'Dropdown', width: 220, height: 44 },
  { id: 'avatar', label: 'Avatar', width: 48, height: 48 }
];

export function buildTokenDocFromStyle(preset: StylePreset): DtcgTokenDocument {
  return {
    $schema: 'https://tr.designtokens.org/format/',
    modes: [
      { id: 'light', name: 'Light' },
      { id: 'dark', name: 'Dark' }
    ],
    variables: [
      { collection: preset.label, name: 'surface', type: 'color', valuesByMode: { light: preset.surface, dark: '#181C24' } },
      { collection: preset.label, name: 'bg', type: 'color', valuesByMode: { light: preset.bg, dark: '#0F1115' } },
      { collection: preset.label, name: 'text', type: 'color', valuesByMode: { light: preset.text, dark: '#F1F5F9' } },
      { collection: preset.label, name: 'accent', type: 'color', valuesByMode: { light: preset.accent, dark: preset.accent } },
      { collection: preset.label, name: 'radius', type: 'number', valuesByMode: { light: preset.radius, dark: preset.radius } }
    ]
  };
}

export function buildEditableComponentNodes(
  kind: LibraryComponentKind,
  system: DesignSystemEntry,
  style: StylePreset,
  pageId: string,
  originX = 120,
  originY = 120
): DesignNode[] {
  const meta = LIBRARY_COMPONENT_KINDS.find((k) => k.id === kind)!;
  const uid = () => `nd_${Math.random().toString(36).slice(2, 10)}`;
  const rootId = uid();
  const radius = Math.round((system.radius + style.radius) / 2);
  const accent = style.accent || system.accent;

  const base = (ov: Partial<DesignNode>): DesignNode => ({
    id: uid(),
    pageId,
    parentId: null,
    childrenIds: [],
    type: 'rect',
    name: 'Layer',
    x: 0,
    y: 0,
    width: 100,
    height: 40,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: style.surface,
    fillOpacity: 1,
    stroke: style.border,
    strokeWidth: style.borderWidth,
    cornerRadius: radius,
    clipContent: false,
    effects:
      style.shadowBlur > 0
        ? [{ id: uid(), type: 'drop-shadow', x: 0, y: 6, blur: style.shadowBlur, color: style.shadowColor, visible: true }]
        : [],
    text: '',
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: 500,
    lineHeight: 1.4,
    letterSpacing: 0,
    textAlign: 'left',
    constraints: { ...DEFAULT_CONSTRAINTS },
    autoLayout: { ...DEFAULT_AUTO_LAYOUT },
    layoutGrids: [],
    absolutePosition: false,
    tokenBindings: {},
    exportPresets: [],
    ...ov
  });

  const children: DesignNode[] = [];
  if (kind === 'button') {
    children.push(base({ parentId: rootId, type: 'text', name: 'Label', x: 16, y: 12, width: meta.width - 32, height: 22, fill: '#FFFFFF', text: 'Continue', textAlign: 'center', fontWeight: 600, stroke: 'transparent', strokeWidth: 0 }));
  } else if (kind === 'input') {
    children.push(base({ parentId: rootId, type: 'text', name: 'Placeholder', x: 14, y: 12, width: meta.width - 28, height: 20, fill: '#64748B', text: 'Enter email address…', stroke: 'transparent', strokeWidth: 0 }));
  } else if (kind === 'card') {
    children.push(base({ parentId: rootId, type: 'text', name: 'Title', x: 20, y: 20, width: 240, height: 26, fill: style.text, text: `${system.name}`, fontSize: 16, fontWeight: 600, stroke: 'transparent', strokeWidth: 0 }));
    children.push(base({ parentId: rootId, type: 'text', name: 'Body', x: 20, y: 52, width: 260, height: 50, fill: '#64748B', text: 'Editable native Draftloom card component.', fontSize: 13, stroke: 'transparent', strokeWidth: 0 }));
    children.push(base({ parentId: rootId, type: 'rect', name: 'CTA', x: 20, y: 120, width: 112, height: 38, fill: accent, cornerRadius: radius, stroke: 'transparent', strokeWidth: 0 }));
  } else if (kind === 'toggle') {
    children.push(base({ parentId: rootId, type: 'ellipse', name: 'Knob', x: 25, y: 3, width: 24, height: 24, fill: '#FFFFFF', stroke: 'transparent', strokeWidth: 0 }));
  } else if (kind === 'avatar') {
    children.push(base({ parentId: rootId, type: 'text', name: 'Initials', x: 0, y: 14, width: 48, height: 24, fill: '#FFFFFF', text: 'DL', textAlign: 'center', fontWeight: 600, stroke: 'transparent', strokeWidth: 0 }));
  } else {
    children.push(base({ parentId: rootId, type: 'text', name: 'Label', x: 16, y: 14, width: meta.width - 32, height: 28, fill: style.text, text: `${meta.label} (${system.name})`, fontWeight: 600, stroke: 'transparent', strokeWidth: 0 }));
  }

  const root = base({
    id: rootId,
    type: 'component',
    name: `${system.name} / ${meta.label}`,
    x: originX,
    y: originY,
    width: meta.width,
    height: meta.height,
    fill: kind === 'button' || kind === 'toggle' || kind === 'avatar' ? accent : style.surface,
    cornerRadius: kind === 'toggle' || kind === 'avatar' ? 999 : radius,
    childrenIds: children.map((c) => c.id),
    componentMeta: {
      componentId: `cmp_${system.id}_${kind}`,
      name: `${system.name} / ${meta.label}`,
      variantProps: { Style: style.label },
      properties: []
    }
  });

  return [root, ...children];
}
