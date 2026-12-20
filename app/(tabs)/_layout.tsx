import { useEffect, useMemo, useState } from 'react';
import { Redirect, Tabs, usePathname } from 'expo-router';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily, radius, shadow } from '@/src/core/theme';
import { useAuthStore } from '@/src/core/auth/store';
import { useTabs } from '@/src/composition/tab-resolver';
import {
  ALL_TABS,
  TAB_CATALOG,
  resolveRole,
  type TabName,
} from '@/src/tenants/wayfarer/navigation';

type TabBarProps = {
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

/** Floating pill navigation dock, restyled in the Field Operations palette. */
function FloatingTabBar({ state, insets, navigation, navigateToTab }: TabBarProps) {
  const safeInsets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const tabs = useTabs();
  const roles = useAuthStore((s) => s.roles);
  const role = resolveRole(roles);
  const isManagement =
    role === 'director' || role === 'admin' || role === 'projectManager';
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
  if (visible.length === 0) return null;
  const current = state.routes[state.index]?.name ?? visible[0].name;

  return (
    <View
      pointerEvents="box-none"
      style={[s.wrap, { bottom: Math.max(safeInsets.bottom, insets.bottom, 12) }]}
    >
      <View
        style={[
          s.dock,
          {
            width: visible.length <= 3 ? undefined : '100%',
            justifyContent: visible.length <= 3 ? 'center' : 'space-between',
            gap: visible.length <= 3 ? 8 : 0,
          },
        ]}
      >
        {visible.map((route) => {
          const tab = TAB_CATALOG[route.name as TabName];
          const name = route.name as TabName;
          const active = route.name === current;
          let label = tab?.label ?? route.name;
          let icon = (active ? tab?.activeIcon : tab?.icon) as keyof typeof Ionicons.glyphMap;
          if (name === 'finance') {
            label = active ? 'Finance' : 'Wallet';
          } else if (name === 'security' && !isManagement) {
            label = 'Security';
            icon = active ? 'shield-checkmark' : 'shield-checkmark-outline';
          }
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
              onPress={() => {
                const focused = state.routes[state.index]?.key === route.key;
                if (focused) return;
                if (navigation) {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (event.defaultPrevented) return;
                }
                if (navigateToTab) navigateToTab(route.key);
                else navigation?.navigate(route.name, route.params);
              }}
              style={({ pressed }) => [
                s.item,
                active ? s.itemActive : null,
                pressed ? { opacity: 0.82 } : null,
              ]}
            >
              <Ionicons
                name={icon}
                size={active ? 18 : 22}
                color={active ? COLORS.text : '#3E4B38'}
              />
              {active ? (
                <Text style={s.label} numberOfLines={1}>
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
  const allowed = useMemo(() => new Set(tabs.map((tab) => tab.name)), [tabs]);
  const pathname = usePathname();

  const current = pathname.split('/').filter(Boolean)[0] as TabName | undefined;
  if (current && TAB_CATALOG[current] && !allowed.has(current)) {
    return <Redirect href={`/(tabs)/${tabs[0].name}`} />;
  }
  const ordered: TabName[] = [
    ...tabs.map((item) => item.name),
    ...ALL_TABS.filter((name) => !allowed.has(name)),
  ];

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: COLORS.background, paddingBottom: 104 },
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
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 6,
    maxWidth: 358,
    marginHorizontal: 16,
    ...shadow.lg,
  },
  item: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  itemActive: {
    backgroundColor: COLORS.lime,
    paddingHorizontal: 10,
  },
  label: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.text,
  },
});
