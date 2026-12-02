import { useMemo } from 'react';
import { Redirect, Tabs, usePathname } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTabs } from '@/src/composition/tab-resolver';
import { ALL_TABS, TAB_CATALOG, type TabName } from '@/src/tenants/wayfarer/navigation';
import { COLORS, fontFamily } from '@/src/core/theme';

export default function TabsLayout() {
  const tabs = useTabs();
  const allowed = useMemo(() => new Set(tabs.map((t) => t.name)), [tabs]);
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  // `href: null` hides a tab but does not stop a deep link opening it. Redirect
  // before the screen renders, so it never mounts and never makes its requests.
  const current = pathname.split('/').filter(Boolean).pop() as TabName | undefined;
  if (current && TAB_CATALOG[current] && !allowed.has(current)) {
    return <Redirect href={`/(tabs)/${tabs[0].name}`} />;
  }
  // Allowed tabs first (Navigation keeps declaration order); the rest stay
  // declared with href null so Expo Router never shows them in the bar.
  const ordered: TabName[] = [...tabs.map((t) => t.name), ...ALL_TABS.filter((n) => !allowed.has(n))];

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.onSurfaceVariant,
        tabBarStyle: [
          s.bar,
          { height: 64 + insets.bottom, paddingBottom: Math.max(insets.bottom, 8) },
        ],
        tabBarLabelPosition: 'below-icon',
        tabBarItemStyle: s.item,
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: COLORS.bg },
      }}
    >
      {ordered.map((name) => {
        const tab = TAB_CATALOG[name];
        return (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title: tab.label,
              href: allowed.has(name) ? undefined : null,
              tabBarIcon: ({ color }) => (
                <View style={s.iconPill}>
                  <Ionicons
                    name={tab.activeIcon as keyof typeof Ionicons.glyphMap}
                    size={24}
                    color={typeof color === 'string' ? color : COLORS.onSurfaceVariant}
                  />
                </View>
              ),
              tabBarLabel: ({ focused, color }) => (
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  style={[
                    s.label,
                    focused ? s.labelActive : s.labelInactive,
                    { color: typeof color === 'string' ? color : COLORS.onSurfaceVariant },
                  ]}
                >
                  {tab.label}
                </Text>
              ),
            }}
          />
        );
      })}
    </Tabs>
  );
}

const s = StyleSheet.create({
  bar: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderTopColor: COLORS.border,
    borderTopWidth: 1,
    paddingTop: 8,
    elevation: 0,
    shadowOpacity: 0,
  },
  item: { paddingHorizontal: 0 },
  iconPill: {
    width: 32,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 10,
    lineHeight: 13,
    textAlign: 'center',
    maxWidth: 72,
  },
  labelActive: {
    fontFamily: fontFamily.bold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  labelInactive: {
    fontFamily: fontFamily.medium,
  },
});
