import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { Button } from './Button';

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
    body = (
      <View style={s.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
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
              <Ionicons name="chevron-back" size={24} color={COLORS.text} />
            </Pressable>
          ) : null}
          <Text style={[s.title, back && s.titleCentered]} numberOfLines={1}>{title}</Text>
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

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 72,
    paddingHorizontal: spacing.gutter,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerRight: { height: 40, justifyContent: 'center' },
  headerSpacer: { width: 40, height: 40 },
  titleCentered: { textAlign: 'center' },
  title: {
    flex: 1,
    textAlign: 'left',
    fontFamily: fontFamily.serifBold,
    fontSize: 20,
    lineHeight: 26,
    color: COLORS.text,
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
    paddingVertical: spacing.md,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
});
