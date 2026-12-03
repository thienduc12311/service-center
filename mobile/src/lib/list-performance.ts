import { Platform } from 'react-native';

export interface VirtualizedListPerformanceProps {
  readonly removeClippedSubviews: boolean;
  readonly maxToRenderPerBatch: number;
  readonly windowSize: number;
  readonly initialNumToRender: number;
  readonly updateCellsBatchingPeriod: number;
}

/**
 * Shared React Native FlatList / SectionList virtualization defaults:
 * - `removeClippedSubviews` on Android only (on iOS it can clip shadows/headers).
 * - Modest `windowSize` (7 viewports instead of default 21) cuts off-screen memory ~3x.
 * - Bounded initial & batch render counts keep frame times under 16ms while scrolling.
 */
export const VIRTUALIZED_LIST_PROPS: VirtualizedListPerformanceProps = {
  removeClippedSubviews: Platform.OS === 'android',
  maxToRenderPerBatch: 10,
  windowSize: 7,
  initialNumToRender: 10,
  updateCellsBatchingPeriod: 50,
};
