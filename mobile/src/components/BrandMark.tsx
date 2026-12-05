import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

export interface BrandMarkProps {
  /** Width and height in points. */
  size?: number;
}

/** The app icon (same artwork as `assets/images/icon.png` and the web favicon). */
export const BrandMark = ({ size = 64 }: BrandMarkProps) => {
  // SVG gradient ids are document-global on web; keep each instance's unique.
  const id = useId().replace(/:/g, '');
  const bg = `${id}bg`;
  const gold = `${id}gold`;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.shadow, { width: size, height: size, borderRadius: size * 0.22 }]}
    >
      <Svg width={size} height={size} viewBox="0 0 1024 1024">
        <Defs>
          <LinearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#6366f1" />
            <Stop offset="1" stopColor="#5b21b6" />
          </LinearGradient>
          <LinearGradient id={gold} x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor="#f59e0b" />
            <Stop offset="1" stopColor="#fbbf24" />
          </LinearGradient>
        </Defs>
        <Rect width="1024" height="1024" rx="228" fill={`url(#${bg})`} />
        <G transform="translate(0 22)">
          <Rect x="272" y="196" width="480" height="636" rx="64" fill="#ffffff" />
          <Rect x="404" y="148" width="216" height="104" rx="36" fill="#c7d2fe" />
          <Circle cx="380" cy="372" r="46" fill={`url(#${gold})`} />
          <Path d="M356 372 l18 18 l32 -36" fill="none" stroke="#fff" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
          <Rect x="456" y="352" width="232" height="40" rx="20" fill="#c7d2fe" />
          <Circle cx="380" cy="512" r="46" fill={`url(#${gold})`} />
          <Path d="M356 512 l18 18 l32 -36" fill="none" stroke="#fff" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
          <Rect x="456" y="492" width="180" height="40" rx="20" fill="#c7d2fe" />
          <Circle cx="380" cy="652" r="46" fill="none" stroke="#c7d2fe" strokeWidth="14" />
          <Rect x="456" y="632" width="232" height="40" rx="20" fill="#e0e7ff" />
        </G>
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  shadow: {
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
  },
});
