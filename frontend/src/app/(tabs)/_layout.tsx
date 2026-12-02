import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { Platform, Pressable, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { setToken } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

export default function TabLayout() {
  const { isAdmin } = useAuth();
  const { theme, brandColor, brandTint } = useTheme();
  const t = useT();
  const dark = theme === 'dark';
  const { bottom } = useSafeAreaInsets();
  // The default height cuts off the bottom of the labels in browsers.
  const webTabBar = Platform.OS === 'web' ? { height: 60 + bottom, paddingBottom: 6 + bottom } : null;
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: dark ? brandTint : brandColor,
        tabBarInactiveTintColor: dark ? '#94a3b8' : '#64748b',
        tabBarStyle: {
          backgroundColor: dark ? '#0f172a' : '#ffffff',
          borderTopColor: dark ? '#1e293b' : '#e2e8f0',
          ...webTabBar,
        },
        headerStyle: { backgroundColor: dark ? '#0f172a' : '#ffffff' },
        headerTitleStyle: { color: dark ? '#f1f5f9' : '#0f172a' },
        headerTintColor: dark ? '#f1f5f9' : '#0f172a',
        headerShadowVisible: !dark,
        headerRight: () => <SignOutButton />,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.items'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="pricetags-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="sold"
        options={{
          title: t('tabs.sold'),
          tabBarIcon: ({ color, size }) => <Ionicons name="cash-outline" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="buy-check"
        options={{
          title: t('tabs.buyCheck'),
          tabBarIcon: ({ color, size }) => <Ionicons name="scan-outline" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="settings-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="admin"
        options={{
          title: t('tabs.admin'),
          // No tab for anyone but the admin account.
          href: isAdmin ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="shield-checkmark-outline" color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}

function SignOutButton() {
  const t = useT();
  return (
    <Pressable
      onPress={() => setToken(null)}
      accessibilityRole="button"
      className="mr-2 rounded-lg px-3 py-1.5 active:bg-slate-100 dark:active:bg-slate-800">
      <Text className="text-sm font-medium text-slate-600 dark:text-slate-300">{t('common.signOut')}</Text>
    </Pressable>
  );
}
