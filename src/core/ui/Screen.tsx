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
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily, fontSize, shadow, spacing } from '@/src/core/theme';
import { Button } from './Button';
import { Skeleton } from './Skeleton';

type Props = {
  title?: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onRefresh?: () => Promise<void> | void;
  /** Show a chevron-back button in the header (detail screens). */
  back?: boolean;
  /** When false, the body is a flex View (no scroll). Default true. */
  scroll?: boolean;
  contentPadded?: boolean;
  children?: ReactNode;
  footer?: ReactNode;
  headerRight?: ReactNode;
  /** Floating action rendered at the screen root, above the content. */
  fab?: ReactNode;
};

export function Screen({
  title,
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
}: Props) {
  const [refreshing, setRefreshing] = useState(false);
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

  const padding = contentPadded ? s.content : { padding: 0 };

  let body: ReactNode;
  if (loading) {
    body = <ScreenSkeleton />;
  } else if (error) {
    body = (
      <View style={s.center}>
        <Text style={s.errorTitle}>Something went wrong</Text>
        <Text style={s.errorMsg}>{error}</Text>
        {onRetry ? (
          <Button label="Retry" onPress={onRetry} style={{ marginTop: 16, alignSelf: 'stretch' }} />
        ) : null}
      </View>
    );
  } else if (scroll) {
    body = (
      <KeyboardAwareScrollView
        contentContainerStyle={[s.content, padding, fab ? s.contentWithFab : null]}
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
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          ) : undefined
        }
      >
        {children}
      </KeyboardAwareScrollView>
    );
  } else {
    body = <View style={[s.flex, padding]}>{children}</View>;
  }

  return (
    <SafeAreaView
      style={s.safe}
      // Detail screens reach the bottom of the display; tab screens sit above the tab bar.
      edges={back ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}
    >
      <LinearGradient
        pointerEvents="none"
        colors={['#FBFCF9', '#F5F7F2']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {title ? (
        <View style={s.header}>
          {back ? (
            <Pressable
              onPress={goBack}
              hitSlop={4}
              android_ripple={{ color: COLORS.primaryContainer, borderless: true }}
              style={s.backBtn}
              accessibilityLabel="Go back"
            >
              <Ionicons name="chevron-back" size={22} color={COLORS.onSurface} />
            </Pressable>
          ) : null}
          <Text style={[s.title, back && s.titleBack, back && s.titleCentered]} numberOfLines={1}>
            {title}
          </Text>
          {headerRight ? (
            <View style={s.headerRight}>{headerRight}</View>
          ) : back ? (
            <View style={s.headerSpacer} />
          ) : null}
        </View>
      ) : null}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={s.flex}
      >
        {body}
        {footer ? <View style={s.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
      {fab}
    </SafeAreaView>
  );
}

function ScreenSkeleton() {
  return (
    <View style={s.skeleton}>
      <Skeleton width="48%" height={26} radius={10} />
      <Skeleton width="70%" height={13} radius={7} style={{ marginTop: 10 }} />
      <View style={s.skeletonHero}>
        <Skeleton dark width="34%" height={11} radius={6} />
        <Skeleton dark width="62%" height={34} radius={10} style={{ marginTop: 18 }} />
        <Skeleton dark width="46%" height={11} radius={6} style={{ marginTop: 12 }} />
        <Skeleton dark width="100%" height={92} radius={16} style={{ marginTop: 22 }} />
      </View>
      <View style={s.skeletonRow}>
        <View style={s.skeletonTile}>
          <Skeleton width={38} height={38} radius={19} />
          <Skeleton width="55%" height={22} radius={8} style={{ marginTop: 14 }} />
          <Skeleton width="78%" height={10} radius={5} style={{ marginTop: 8 }} />
        </View>
        <View style={s.skeletonTile}>
          <Skeleton width={38} height={38} radius={19} />
          <Skeleton width="48%" height={22} radius={8} style={{ marginTop: 14 }} />
          <Skeleton width="70%" height={10} radius={5} style={{ marginTop: 8 }} />
        </View>
      </View>
      <View style={s.skeletonWide}>
        <Skeleton width="42%" height={14} radius={7} />
        <Skeleton width="100%" height={12} radius={6} style={{ marginTop: 12 }} />
        <Skeleton width="86%" height={12} radius={6} style={{ marginTop: 8 }} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 72,
    paddingHorizontal: spacing.gutter,
    backgroundColor: 'transparent',
  },
  backBtn: {
    width: 36,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRight: { height: 40, justifyContent: 'center' },
  headerSpacer: { width: 40, height: 40 },
  titleCentered: { textAlign: 'center' },
  title: {
    flex: 1,
    textAlign: 'left',
    fontFamily: fontFamily.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.8,
    color: COLORS.text,
  },
  titleBack: {
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  contentWithFab: { paddingBottom: 96 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
  errorTitle: { fontFamily: fontFamily.serifBold, fontSize: 18, color: COLORS.danger },
  errorMsg: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
    backgroundColor: 'transparent',
  },
  skeleton: {
    flex: 1,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
  },
  skeletonHero: {
    backgroundColor: COLORS.hero,
    borderRadius: 28,
    padding: 20,
    marginTop: spacing.lg,
  },
  skeletonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  skeletonTile: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 16,
    ...shadow.sm,
  },
  skeletonWide: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 18,
    marginTop: 12,
    ...shadow.sm,
  },
});
