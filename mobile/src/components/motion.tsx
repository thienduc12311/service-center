import { useCallback, useMemo, type ReactNode } from 'react';
import {
  Pressable,
  View,
  type AccessibilityRole,
  type AccessibilityState,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface RevealProps {
  children: ReactNode;
  /** Kept for existing screen call sites; content is immediately available. */
  index?: number;
  style?: StyleProp<ViewStyle>;
}

/** Lists render immediately, matching the website's operational screens. */
export const Reveal = ({ children, style }: RevealProps) => (
  <View style={style} pointerEvents="box-none">{children}</View>
);

export interface PressableScaleProps {
  children: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  /** Extra state such as `checked`; `disabled` is always derived from the prop. */
  accessibilityState?: Omit<AccessibilityState, 'disabled'>;
  /** Opacity while held down. */
  pressedOpacity?: number;
  /** Extra touch area around a small target. */
  hitSlop?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Immediate press feedback without delayed or mandatory motion.
 * Uses Pressable's function-form `style` so press-in/press-out never
 * triggers a React state update or re-renders children.
 */
export const PressableScale = ({
  children,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  pressedOpacity = 0.8,
  hitSlop,
  style,
}: PressableScaleProps) => {
  const mergedAccessibilityState = useMemo<AccessibilityState>(
    () => (accessibilityState ? { ...accessibilityState, disabled } : { disabled }),
    [accessibilityState, disabled],
  );
  const pressStyle = useCallback(
    ({ pressed }: PressableStateCallbackType): StyleProp<ViewStyle> =>
      pressed && !disabled ? [style, { opacity: pressedOpacity }] : style,
    [disabled, pressedOpacity, style],
  );
  return (
    <Pressable
      accessible
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={mergedAccessibilityState}
      disabled={disabled}
      onPress={onPress}
      hitSlop={hitSlop}
      style={pressStyle}
    >
      {children}
    </Pressable>
  );
};
