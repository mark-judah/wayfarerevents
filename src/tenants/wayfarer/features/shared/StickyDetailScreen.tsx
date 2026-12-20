import { useState, type ReactNode } from 'react';
import {
  Animated,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import { HeaderRings } from '@/src/core/ui/HeaderRings';
import type { ChipTone } from './StatusChip';

export type DetailHeaderMeta = {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
};

function pillColors(tone?: ChipTone): { bg: string; fg: string; border: string } {
  if (tone === 'success' || tone === 'open' || tone === 'live') {
    return { bg: '#FFFFFF', fg: COLORS.forest, border: 'rgba(34,65,23,0.16)' };
  }
  if (tone === 'warn' || tone === 'danger' || tone === 'cancelled') {
    return { bg: COLORS.warnContainer, fg: COLORS.warn, border: 'rgba(141,63,51,0.18)' };
  }
  return { bg: 'rgba(255,255,255,0.72)', fg: COLORS.textSecondary, border: 'rgba(34,65,23,0.12)' };
}

/**
 * Collapsing detail header from the Field Operations design.
 *
 * At rest the top bar holds only back/actions; the status pill, big heading and
 * meta rows sit below it on the pale-green gradient. As the page scrolls the
 * header height collapses into a compact app bar, the big heading fades away
 * and the entity name fades into the top bar. The page content scrolls beneath
 * the header the whole time.
 */
export function StickyDetailScreen({
  genericTitle,
  heading,
  status,
  meta,
  rightAction,
  onRefresh,
  footer,
  children,
}: {
  genericTitle: string;
  heading: string;
  status: { label: string; tone?: ChipTone };
  meta: DetailHeaderMeta[];
  rightAction?: ReactNode;
  onRefresh?: () => Promise<void> | void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const [scrollY] = useState(() => new Animated.Value(0));
  const [refreshing, setRefreshing] = useState(false);

  const metaTotal = meta.length > 0 ? 20 + (meta.length - 1) * 22 : 0;
  const expandedHeight = insets.top + 139 + metaTotal;
  const collapsedHeight = insets.top + 78;
  const collapseDistance = expandedHeight - collapsedHeight;

  const headerHeight = scrollY.interpolate({
    inputRange: [0, collapseDistance],
    outputRange: [expandedHeight, collapsedHeight],
    extrapolate: 'clamp',
  });
  const expandedOpacity = scrollY.interpolate({
    inputRange: [0, collapseDistance * 0.42],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const expandedTranslateY = scrollY.interpolate({
    inputRange: [0, collapseDistance * 0.42],
    outputRange: [0, -14],
    extrapolate: 'clamp',
  });
  const titleOpacity = scrollY.interpolate({
    inputRange: [collapseDistance * 0.35, collapseDistance * 0.7],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const subtitleOpacity = scrollY.interpolate({
    inputRange: [collapseDistance * 0.55, collapseDistance],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/home');
  };

  const handleRefresh = onRefresh
    ? async () => {
        setRefreshing(true);
        try {
          await onRefresh();
        } finally {
          setRefreshing(false);
        }
      }
    : undefined;

  const pill = pillColors(status.tone);
  const subtitle = [status.label, meta[0]?.text].filter(Boolean).join(' · ');

  return (
    <View style={s.screen}>
      <Animated.ScrollView
        style={s.scroll}
        contentContainerStyle={[
          s.scrollContent,
          {
            paddingTop: expandedHeight + 16,
            paddingBottom: 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false },
        )}
        refreshControl={
          handleRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void handleRefresh()}
              tintColor={COLORS.forest}
              colors={[COLORS.forest]}
              progressViewOffset={expandedHeight}
            />
          ) : undefined
        }
      >
        {children}
      </Animated.ScrollView>

      <Animated.View
        style={[
          s.stickyHeader,
          { height: headerHeight, paddingTop: insets.top + 8 },
        ]}
      >
        <LinearGradient
          colors={['#E7F5D1', '#EAF6D7', '#F1F8E8', '#F4F9ED']}
          locations={[0, 0.55, 0.85, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.35 }}
          style={StyleSheet.absoluteFill}
        />
        <HeaderRings width={230} height={220} style={{ top: 0, right: -12 }} />

        <View style={s.headerTop}>
          <Pressable
            onPress={goBack}
            accessibilityLabel="Go back"
            hitSlop={4}
            style={({ pressed }) => [s.backBtn, pressed ? { opacity: 0.82 } : null]}
          >
            <Ionicons name="chevron-back" size={22} color={COLORS.text} />
          </Pressable>
          <View style={s.titleSlot}>
            <Animated.Text
              style={[s.screenTitle, s.titleOverlay, { opacity: titleOpacity }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {heading}
            </Animated.Text>
          </View>
          {rightAction ? <View style={s.rightAction}>{rightAction}</View> : null}
        </View>

        <Animated.Text
          pointerEvents="none"
          style={[
            s.collapsedSubtitle,
            { top: insets.top + 52, opacity: subtitleOpacity },
          ]}
          numberOfLines={1}
        >
          {subtitle}
        </Animated.Text>

        <Animated.View
          style={{
            opacity: expandedOpacity,
            transform: [{ translateY: expandedTranslateY }],
          }}
        >
          <View style={s.statusRow}>
            <View
              style={[s.statusPill, { backgroundColor: pill.bg, borderColor: pill.border }]}
            >
              <Text style={[s.statusText, { color: pill.fg }]}>{status.label}</Text>
            </View>
            <Text style={s.category}>{genericTitle.toUpperCase()}</Text>
          </View>

          <Text
            style={s.heading}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
          >
            {heading}
          </Text>

          <View style={s.metaBlock}>
            {meta.map((row, index) => (
              <View
                key={`${row.icon}-${index}`}
                style={[s.metaRow, index > 0 ? s.metaRowTight : null]}
              >
                <Ionicons name={row.icon} size={17} color={COLORS.textSecondary} />
                <Text style={s.metaText} numberOfLines={1}>
                  {row.text}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>
      </Animated.View>

      {footer ? (
        <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.gutter },
  stickyHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    elevation: 8,
    overflow: 'hidden',
    backgroundColor: '#E7F5D1',
    paddingHorizontal: spacing.gutter,
    paddingBottom: 8,
  },
  headerTop: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleSlot: {
    flex: 1,
    minWidth: 0,
    height: 28,
    marginLeft: 14,
    justifyContent: 'center',
  },
  screenTitle: {
    color: COLORS.text,
    fontFamily: fontFamily.extraBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  titleOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
  rightAction: { marginLeft: 8, marginRight: 4 },
  collapsedSubtitle: {
    position: 'absolute',
    left: spacing.gutter,
    right: spacing.gutter,
    color: '#3E4D37',
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    height: 25,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusText: {
    fontFamily: fontFamily.bold,
    fontSize: 13,
    lineHeight: 17,
  },
  category: {
    color: '#3E4D37',
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.2,
  },
  heading: {
    marginTop: 6,
    color: COLORS.text,
    fontFamily: fontFamily.extraBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  metaBlock: { marginTop: 6 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  metaRowTight: { marginTop: 2 },
  metaText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    lineHeight: 20,
  },
  footer: {
    paddingHorizontal: spacing.gutter,
    paddingTop: 12,
    backgroundColor: COLORS.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.divider,
  },
});
