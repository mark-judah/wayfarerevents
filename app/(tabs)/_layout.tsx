import { useMemo } from 'react';
import { Redirect, Tabs, usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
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
        tabBarInactiveTintColor: COLORS.textSecondary,
        tabBarLabelStyle: s.label,
        tabBarStyle: [
          s.bar,
          { height: 64 + insets.bottom, paddingBottom: Math.max(insets.bottom, 8) },
        ],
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
              tabBarIcon: ({ focused }) => (
                <View style={[s.iconPill, focused && s.iconPillActive]}>
                  <Ionicons
                    name={(focused ? tab.activeIcon : tab.icon) as keyof typeof Ionicons.glyphMap}
                    size={24}
                    color={focused ? COLORS.onSecondaryContainer : COLORS.textSecondary}
                  />
                </View>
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
    backgroundColor: COLORS.surface,
    borderTopColor: COLORS.divider,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  item: { paddingHorizontal: 0 },
  iconPill: {
    width: 52,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: { backgroundColor: COLORS.secondaryContainer },
  label: {
    fontFamily: fontFamily.medium,
    // Six role-driven tabs; 12px keeps every label readable.
    fontSize: 12,
  },
});
