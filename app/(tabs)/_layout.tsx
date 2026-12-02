import { useEffect, useMemo, useState } from 'react';
import { Redirect, Tabs, usePathname } from 'expo-router';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTabs } from '@/src/composition/tab-resolver';
import { ALL_TABS, TAB_CATALOG, type TabName } from '@/src/tenants/wayfarer/navigation';
import { COLORS, fontFamily, shadow } from '@/src/core/theme';

type MellowTabBarProps = {
  state: {
    index: number;
    routes: { key: string; name: string; params?: object }[];
  };
  descriptors: Record<string, { options: { title?: string } }>;
  insets: { bottom: number };
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    emit: (event: {
      type: string;
      target: string;
      canPreventDefault?: boolean;
    }) => { defaultPrevented: boolean };
    navigate: (name: string, params?: object) => void;
  };
};

function MellowTabBar({
  state,
  descriptors,
  insets,
  navigation,
  navigateToTab,
}: MellowTabBarProps) {
  const safeInsets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const tabs = useTabs();
  const allowed = useMemo(() => new Set(tabs.map((tab) => tab.name)), [tabs]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboardOpen) return null;

  const visible = state.routes.filter((route) => allowed.has(route.name as TabName));

  return (
    <View
      pointerEvents="box-none"
      style={[s.tabBarWrap, { bottom: Math.max(safeInsets.bottom, insets.bottom, 10) + 6 }]}
    >
      <View style={s.tabBar}>
        {visible.map((route) => {
          const index = state.routes.findIndex((item) => item.key === route.key);
          const focused = state.index === index;
          const tab = TAB_CATALOG[route.name as TabName];
          const label = tab?.label ?? descriptors[route.key].options.title ?? route.name;
          const icon = (tab?.activeIcon ?? 'ellipse') as keyof typeof Ionicons.glyphMap;

          const onPress = () => {
            if (navigation) {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (event.defaultPrevented) return;
            }
            if (focused) return;
            if (navigateToTab) navigateToTab(route.key);
            else navigation?.navigate(route.name, route.params);
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={() =>
                navigation?.emit({ type: 'tabLongPress', target: route.key })
              }
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={label}
              style={({ pressed }) => [
                s.tabItem,
                focused && s.tabItemActive,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Ionicons
                name={icon}
                size={focused ? 19 : 22}
                color={focused ? COLORS.onPrimary : COLORS.onSurfaceVariant}
              />
              {focused ? (
                <Text style={s.tabLabel} numberOfLines={1}>
                  {label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const tabs = useTabs();
  const allowed = useMemo(() => new Set(tabs.map((t) => t.name)), [tabs]);
  const pathname = usePathname();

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
      tabBar={(props) => <MellowTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: COLORS.bg, paddingBottom: 92 },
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
            }}
          />
        );
      })}
    </Tabs>
  );
}

const s = StyleSheet.create({
  tabBarWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  tabBar: {
    width: '100%',
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shadow.md,
  },
  tabItem: {
    height: 48,
    minWidth: 36,
    paddingHorizontal: 8,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  tabItemActive: {
    backgroundColor: COLORS.hero,
    paddingHorizontal: 12,
  },
  tabLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 11,
    color: COLORS.onPrimary,
    maxWidth: 68,
  },
});
