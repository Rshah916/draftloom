import { z } from 'zod';
import type { PrototypeInteraction } from './prototype';

export type EditorTool =
  | 'select'
  | 'hand'
  | 'frame'
  | 'section'
  | 'rect'
  | 'ellipse'
  | 'polygon'
  | 'line'
  | 'arrow'
  | 'text'
  | 'pen'
  | 'comment';

export type DesignNodeType =
  | 'frame'
  | 'section'
  | 'group'
  | 'rect'
  | 'ellipse'
  | 'polygon'
  | 'line'
  | 'arrow'
  | 'path'
  | 'text'
  | 'image'
  | 'component'
  | 'instance';

export type HorizontalConstraint = 'left' | 'right' | 'left-right' | 'center' | 'scale';
export type VerticalConstraint = 'top' | 'bottom' | 'top-bottom' | 'center' | 'scale';

export interface NodeConstraints {
  horizontal: HorizontalConstraint;
  vertical: VerticalConstraint;
}

export type AutoLayoutDirection = 'none' | 'horizontal' | 'vertical' | 'wrap';
export type AutoLayoutSizing = 'fixed' | 'hug' | 'fill';
export type AutoLayoutAlign = 'start' | 'center' | 'end' | 'space-between';

export interface AutoLayoutConfig {
  enabled: boolean;
  direction: AutoLayoutDirection;
  gap: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  alignMain: AutoLayoutAlign;
  alignCross: 'start' | 'center' | 'end';
  sizingH: AutoLayoutSizing;
  sizingV: AutoLayoutSizing;
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
}

export interface LayoutGrid {
  id: string;
  kind: 'columns' | 'rows' | 'grid';
  count: number;
  size: number;
  gutter: number;
  margin: number;
  color: string;
  visible: boolean;
}

export interface DropShadowEffect {
  id: string;
  type: 'drop-shadow';
  x: number;
  y: number;
  blur: number;
  color: string;
  visible: boolean;
}

export interface PathPoint {
  x: number;
  y: number;
}

export interface ComponentPropertyDef {
  id: string;
  name: string;
  kind: 'text' | 'boolean' | 'variant';
  defaultValue: string | boolean;
  options?: string[];
  targetNodeId?: string;
}

export interface ComponentMeta {
  componentId: string;
  name: string;
  description?: string;
  variantProps?: Record<string, string>;
  properties: ComponentPropertyDef[];
  publishedLibraryId?: string;
}

export interface ExportPreset {
  id: string;
  scale: 1 | 2 | 3;
  format: 'png' | 'svg' | 'pdf';
  suffix: string;
}

export interface DesignNode {
  id: string;
  pageId: string;
  parentId: string | null;
  childrenIds: string[];
  type: DesignNodeType;
  name: string;

  // Geometry (relative to parentId if parent is frame/section/group/component/instance, else world coords)
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  locked: boolean;

  // Appearance
  fill: string;
  fillOpacity: number;
  stroke: string;
  strokeWidth: number;
  cornerRadius: number;
  clipContent: boolean;
  effects: DropShadowEffect[];

  // Typography (for text nodes)
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  letterSpacing: number;
  textAlign: 'left' | 'center' | 'right';

  // Vector / line / arrow points (relative to node origin)
  points?: PathPoint[];
  closedPath?: boolean;
  strokeDash?: 'solid' | 'dashed' | 'dotted';
  arrowStart?: boolean;
  arrowEnd?: boolean;
  polygonSides?: number;

  // Image
  imageSrc?: string; // app-asset:// URL

  // Layout & Constraints
  constraints: NodeConstraints;
  autoLayout: AutoLayoutConfig;
  layoutGrids: LayoutGrid[];
  absolutePosition: boolean;

  // Organization & handoff
  isReadyForDev?: boolean;
  sectionColor?: string;

  // Components & Instances
  componentMeta?: ComponentMeta;
  mainComponentId?: string;
  instanceOverrides?: Record<string, string | boolean>;

  // Variable / Token bindings (property -> variableId)
  tokenBindings: {
    fill?: string;
    stroke?: string;
    cornerRadius?: string;
    text?: string;
    visible?: string;
    gap?: string;
  };

  // Export presets
  exportPresets: ExportPreset[];

  // Phase 3 prototyping interactions
  interactions?: PrototypeInteraction[];

  // Responsive Breakpoints (Desktop -> Tablet / Phone inheritance)
  breakpointRole?: 'desktop' | 'tablet' | 'phone';
  breakpointGroupId?: string;
  sourceNodeId?: string;
  overrides?: string[];
}

export interface EditorPage {
  id: string;
  name: string;
  sortOrder: number;
  backgroundColor: string;
  tokenModeId: string | null;
}

export type VariableType = 'color' | 'number' | 'string' | 'boolean';

export interface VariableMode {
  id: string;
  name: string;
}

export interface DesignVariable {
  id: string;
  collection: string;
  name: string;
  type: VariableType;
  valuesByMode: Record<string, string | number | boolean>;
  description?: string;
}

export interface ColorStyle {
  id: string;
  name: string;
  color: string;
  opacity: number;
  description?: string;
}

export interface TextStyle {
  id: string;
  name: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  letterSpacing: number;
}

export interface SharedLibraryItem {
  id: string;
  workspaceId: string;
  sourceFileId: string;
  sourceFileTitle: string;
  name: string;
  components: Array<{
    componentId: string;
    name: string;
    rootNode: DesignNode;
    descendants: DesignNode[];
  }>;
  colorStyles: ColorStyle[];
  textStyles: TextStyle[];
  variables: DesignVariable[];
  modes: VariableMode[];
  updatedAt: string;
}

export const FRAME_PRESETS: Array<{ label: string; category: string; width: number; height: number }> = [
  { label: 'Phone (390×844)', category: 'Phone', width: 390, height: 844 },
  { label: 'Phone Compact (360×800)', category: 'Phone', width: 360, height: 800 },
  { label: 'Tablet (834×1194)', category: 'Tablet', width: 834, height: 1194 },
  { label: 'Desktop (1440×900)', category: 'Desktop', width: 1440, height: 900 },
  { label: 'Desktop Wide (1920×1080)', category: 'Desktop', width: 1920, height: 1080 },
  { label: 'Square Card (800×800)', category: 'Social', width: 800, height: 800 }
];

export const DEFAULT_AUTO_LAYOUT: AutoLayoutConfig = {
  enabled: false,
  direction: 'none',
  gap: 8,
  paddingTop: 16,
  paddingRight: 16,
  paddingBottom: 16,
  paddingLeft: 16,
  alignMain: 'start',
  alignCross: 'start',
  sizingH: 'fixed',
  sizingV: 'fixed'
};

export const DEFAULT_CONSTRAINTS: NodeConstraints = {
  horizontal: 'left',
  vertical: 'top'
};

export const DtcgTokenDocumentSchema = z.object({
  $schema: z.string().optional(),
  modes: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1)
      })
    )
    .min(1),
  variables: z.array(
    z.object({
      id: z.string().min(1).optional(),
      collection: z.string().default('Primitives'),
      name: z.string().min(1),
      type: z.enum(['color', 'number', 'string', 'boolean']),
      valuesByMode: z.record(z.union([z.string(), z.number(), z.boolean()])),
      description: z.string().optional()
    })
  )
});
export type DtcgTokenDocument = z.infer<typeof DtcgTokenDocumentSchema>;
