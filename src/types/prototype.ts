export type PrototypeTriggerType = 'click' | 'hover' | 'delay';

export type PrototypeTransitionType =
  | 'instant'
  | 'fade'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'slide-down'
  | 'smart-animate';

export type PrototypeEasing = 'linear' | 'ease-out' | 'ease-in-out' | 'spring';

export type PrototypeConditionOp = 'eq' | 'neq' | 'gt' | 'lt' | 'gte' | 'lte';

export type VariableMutationOp = 'set' | 'increment' | 'decrement' | 'toggle';

export interface PrototypeTransition {
  type: PrototypeTransitionType;
  durationMs: number;
  easing: PrototypeEasing;
}

export interface VariableMutation {
  variableId: string;
  op: VariableMutationOp;
  value?: string | number | boolean;
}

export type PrototypeAction =
  | {
      kind: 'navigate';
      targetFrameId: string;
      transition: PrototypeTransition;
    }
  | {
      kind: 'overlay';
      targetFrameId: string;
      transition: PrototypeTransition;
      backdropClose: boolean;
    }
  | {
      kind: 'back';
      transition: PrototypeTransition;
    }
  | {
      kind: 'close_overlay';
    }
  | {
      kind: 'set_variable';
      mutation: VariableMutation;
    }
  | {
      kind: 'swap_variant';
      targetNodeId: string;
      variantName: string;
      fillOverride?: string;
      textOverride?: string;
    }
  | {
      kind: 'conditional';
      variableId: string;
      op: PrototypeConditionOp;
      compareValue: string | number | boolean;
      thenTargetFrameId: string;
      elseTargetFrameId?: string;
      transition: PrototypeTransition;
    };

export interface PrototypeInteraction {
  id: string;
  trigger: PrototypeTriggerType;
  delayMs?: number; // used when trigger === 'delay'
  action: PrototypeAction;
}

export type DevicePresetId = 'phone-generic' | 'tablet-generic' | 'desktop-generic' | 'fit';

export interface DevicePreset {
  id: DevicePresetId;
  label: string;
  width: number;
  height: number;
  bezelPadding: number;
  bezelRadius: number;
}

/**
 * Original minimal neutral device frames (no trademarked notches, islands, or logos).
 */
export const DEVICE_PRESETS: DevicePreset[] = [
  { id: 'phone-generic', label: 'Phone (390×844)', width: 390, height: 844, bezelPadding: 14, bezelRadius: 34 },
  { id: 'tablet-generic', label: 'Tablet (834×1194)', width: 834, height: 1194, bezelPadding: 18, bezelRadius: 24 },
  { id: 'desktop-generic', label: 'Desktop (1440×900)', width: 1440, height: 900, bezelPadding: 12, bezelRadius: 12 },
  { id: 'fit', label: 'Full frame (no bezel)', width: 0, height: 0, bezelPadding: 0, bezelRadius: 0 }
];

export const DEFAULT_TRANSITION: PrototypeTransition = {
  type: 'smart-animate',
  durationMs: 320,
  easing: 'ease-out'
};
