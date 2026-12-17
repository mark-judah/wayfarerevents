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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTokens } from '@/src/core/theme';
import { Button } from './Button';
import { Skeleton } from './Skeleton';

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
}: Props) {
  const t = useTokens();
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

  const padding = contentPadded
    ? { paddingHorizontal: t.spacing[5], paddingBottom: t.spacing[6] }
    : { padding: 0 };

  let body: ReactNode;
  if (loading) {
    body = <ScreenSkeleton />;
  } else if (error) {
    body = (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: t.spacing[6], gap: t.spacing[3] }}>
        <Text style={{ color: t.colors.textPrimary, ...t.typography.title3 }}>
          Couldn’t load this screen
        </Text>
        <Text style={{ color: t.colors.textSecondary, ...t.typography.bodySm, textAlign: 'center' }}>
          {error}
        </Text>
        {onRetry ? (
          <Button label="Retry" onPress={onRetry} style={{ marginTop: t.spacing[2] }} />
        ) : null}
      </View>
    );
  } else if (scroll) {
    body = (
      <KeyboardAwareScrollView
        contentContainerStyle={[
          { flexGrow: 1, paddingBottom: t.spacing[6] },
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

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: t.colors.surfaceBackground }}
      edges={back ? ['top', 'bottom', 'left', 'right'] : ['top', 'left', 'right']}
    >
      {title ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: back ? 48 : 64,
            paddingHorizontal: back ? t.spacing[2] : t.spacing[5],
            paddingTop: back ? t.spacing[1] : t.spacing[4],
            paddingBottom: back ? 0 : t.spacing[1],
          }}
        >
          {back ? (
            <Pressable
              onPress={goBack}
              accessibilityLabel="Go back"
              hitSlop={4}
              style={({ pressed }) => ({
                width: t.sizing.touchTarget.minimum,
                height: t.sizing.touchTarget.minimum,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: t.radii.full,
                opacity: pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              })}
            >
              <Ionicons name="chevron-back" size={22} color={t.colors.textPrimary} />
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text
                numberOfLines={back ? 1 : 2}
                style={{
                  flexShrink: 1,
                  textAlign: 'left',
                  color: t.colors.textPrimary,
                  ...(back ? t.typography.headingSmallEmphasized : t.typography.displayLargeEmphasized),
                }}
              >
                {title}
              </Text>
              {titleAccessory}
            </View>
            {subtitle && !back ? (
              <Text
                numberOfLines={1}
                style={{
                  color: t.colors.textSecondary,
                  ...t.typography.labelSmall,
                  marginTop: 2,
                }}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
          {headerRight ? (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>{headerRight}</View>
          ) : back ? (
            <View style={{ width: t.sizing.touchTarget.minimum, height: t.sizing.touchTarget.minimum }} />
          ) : null}
        </View>
      ) : null}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {body}
        {footer ? (
          <View
            style={{
              paddingHorizontal: t.spacing[5],
              paddingTop: t.spacing[3],
              paddingBottom: t.spacing[4],
              backgroundColor: t.colors.surfaceBackground,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: t.colors.borderSecondary,
            }}
          >
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
      {fab}
    </SafeAreaView>
  );
}
