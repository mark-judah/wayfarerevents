import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, fontFamily, radius, spacing, useTokens } from '@/src/core/theme';
import { Button } from './Button';
import { Skeleton } from './Skeleton';
import { HeaderRings } from './HeaderRings';

type Props = {
  title?: string;
  subtitle?: string;
  titleAccessory?: ReactNode;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onRefresh?: () => Promise<void> | void;
  back?: boolean;
  scroll?: boolean;
  contentPadded?: boolean;
  children?: ReactNode;
  footer?: ReactNode;
  headerRight?: ReactNode;
  fab?: ReactNode;
  eyebrow?: string | null;
  titleSize?: 'lg' | 'md';
  /** Home-style page backdrop that carries the pale gradient behind a hero card. */
  pageBackdrop?: boolean;
};

function ScreenSkeleton() {
  const t = useTokens();
  return (
    <View style={{ padding: t.spacing[5], gap: t.spacing[4] }}>
      <Skeleton height={42} width="70%" radius={t.radii.md} />
      <Skeleton height={120} radius={t.radii.xl} />
      <Skeleton height={64} radius={t.radii.xl} />
      <Skeleton height={64} radius={t.radii.xl} />
    </View>
  );
}

const HEADER_GRADIENT = ['#E6F4D0', '#E8F5D3', '#EBF6D9', '#EEF7E0', '#F2F9EA'] as const;
const HEADER_GRADIENT_LOCATIONS = [0, 0.25, 0.5, 0.75, 1] as const;
const PAGE_GRADIENT = ['#E6F4D0', '#E9F5D5', '#EDF7DB', '#F1F9E8', '#F5FAEF'] as const;
const PAGE_GRADIENT_LOCATIONS = [0, 0.25, 0.55, 0.8, 1] as const;

export function Screen({
  title,
  subtitle,
  titleAccessory,
  loading,
  error,
  onRetry,
  onRefresh,
  back,
  scroll = true,
  contentPadded = true,
  children,
  footer,
  headerRight,
  fab,
  eyebrow,
  titleSize = 'lg',
  pageBackdrop = false,
}: Props) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const router = useRouter();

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

  const padding = contentPadded
    ? {
        paddingHorizontal: spacing.gutter,
        paddingTop: back || pageBackdrop ? 0 : 12,
        paddingBottom: spacing.xxl,
      }
    : { padding: 0 };

  let body: ReactNode;
  if (loading) {
    body = <ScreenSkeleton />;
  } else if (error) {
    body = (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: 12 }}>
        <Text style={{ color: COLORS.text, fontFamily: fontFamily.bold, fontSize: 18, lineHeight: 24 }}>
          Couldn’t load this screen
        </Text>
        <Text style={{ color: COLORS.textSecondary, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
          {error}
        </Text>
        {onRetry ? (
          <Button label="Retry" size="sm" onPress={onRetry} style={{ marginTop: 8 }} />
        ) : null}
      </View>
    );
  } else if (scroll) {
    body = (
      <KeyboardAwareScrollView
        contentContainerStyle={[
          { flexGrow: 1, paddingBottom: spacing.xxl },
          padding,
          fab ? { paddingBottom: 104 } : null,
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        enableOnAndroid
        extraScrollHeight={40}
        refreshControl={
          handleRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={t.colors.interactivePrimary}
              colors={[t.colors.interactivePrimary]}
            />
          ) : undefined
        }
      >
        {children}
      </KeyboardAwareScrollView>
    );
  } else {
    body = <View style={[{ flex: 1 }, padding]}>{children}</View>;
  }

  const headerContent = back ? (
    <View
      onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
      style={[s.header, { paddingTop: insets.top + 10, paddingBottom: 14 }]}
    >
      <View style={s.backRow}>
        <Pressable
          onPress={goBack}
          accessibilityLabel="Go back"
          hitSlop={4}
          style={({ pressed }) => [s.backBtn, pressed ? { opacity: 0.8 } : null]}
        >
          <Ionicons name="chevron-back" size={22} color={COLORS.text} />
        </Pressable>
        <Text
          style={s.backTitle}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {title}
        </Text>
        {headerRight ? <View style={s.headerRight}>{headerRight}</View> : null}
      </View>
    </View>
  ) : (
    <View
      onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
      style={[
        s.header,
        {
          paddingTop: insets.top + 22,
          paddingBottom: titleSize === 'md' ? 12 : 9,
        },
      ]}
    >
      {eyebrow !== null ? (
        <Text style={s.eyebrow}>{eyebrow ?? 'FIELD OPERATIONS'}</Text>
      ) : null}
      <View style={s.titleRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={titleSize === 'md' ? 0.85 : 0.55}
            style={[s.title, titleSize === 'md' ? s.titleMd : s.titleLg]}
          >
            {title}
          </Text>
        </View>
        {titleAccessory ? <View style={{ marginLeft: 8 }}>{titleAccessory}</View> : null}
        {headerRight ? (
          <View
            style={[
              s.headerRight,
              { marginVertical: titleSize === 'md' ? -6 : -1 },
            ]}
          >
            {headerRight}
          </View>
        ) : null}
      </View>
      {subtitle ? (
        <Text
          style={[s.subtitle, { marginTop: titleSize === 'md' ? 6 : 16 }]}
          numberOfLines={1}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );

  const backdropHeight =
    pageBackdrop && !back
      ? 310
      : Math.max(160, headerHeight > 0 ? headerHeight + 9 : 160);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      {title ? (
        <View
          pointerEvents="none"
          style={[s.backdrop, { height: backdropHeight }]}
        >
          <LinearGradient
            colors={pageBackdrop && !back ? PAGE_GRADIENT : HEADER_GRADIENT}
            locations={pageBackdrop && !back ? PAGE_GRADIENT_LOCATIONS : HEADER_GRADIENT_LOCATIONS}
            start={{ x: 0, y: 0 }}
            end={{ x: pageBackdrop && !back ? 0.8 : 0.7, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {back ? (
            <HeaderRings width={190} height={150} style={{ top: -26, right: -18 }} />
          ) : (
            <HeaderRings width={230} height={200} style={{ top: 0, right: -12 }} />
          )}
        </View>
      ) : (
        <View style={{ height: insets.top, backgroundColor: COLORS.background }} />
      )}
      {title ? (
        headerContent
      ) : null}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {body}
        {footer ? (
          <View style={s.footer}>{footer}</View>
        ) : null}
      </KeyboardAvoidingView>
      {fab}
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: spacing.gutter,
  },
  eyebrow: {
    fontFamily: fontFamily.semiBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.5,
    color: '#44523E',
    marginBottom: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: COLORS.text,
    fontFamily: fontFamily.extraBold,
    letterSpacing: -0.9,
  },
  titleLg: {
    fontSize: 36,
    lineHeight: 42,
  },
  titleMd: {
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.5,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backTitle: {
    flex: 1,
    color: COLORS.text,
    fontFamily: fontFamily.extraBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  footer: {
    paddingHorizontal: spacing.gutter,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: COLORS.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.divider,
  },
});
