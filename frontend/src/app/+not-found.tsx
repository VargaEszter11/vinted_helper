import { router, Stack } from 'expo-router';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { useT } from '@/lib/i18n';

export default function NotFoundScreen() {
  const t = useT();
  return (
    <View className="flex-1 items-center justify-center gap-3 bg-slate-50 p-6 dark:bg-slate-950">
      <Stack.Screen options={{ title: t('notFound.title') }} />
      <Text className="text-lg font-semibold text-slate-900 dark:text-slate-100">{t('notFound.title')}</Text>
      <Text className="max-w-md text-center text-sm text-slate-600 dark:text-slate-400">{t('notFound.body')}</Text>
      <Button title={t('notFound.home')} onPress={() => router.replace('/')} />
    </View>
  );
}
