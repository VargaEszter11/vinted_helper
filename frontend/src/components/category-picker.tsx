import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, Text, View } from 'react-native';

import { SearchField, getBrandColor } from '@/components/ui';
import { categoryPath, categoryPathOf, foldText, searchCategories } from '@/lib/category-names';
import { useLanguage, useT } from '@/lib/i18n';
import {
  vintedCategoryById,
  type ItemVintedCategory,
  type VintedCategoryEntry,
} from '@/lib/item-vinted-categories';

const LIST_MAX_HEIGHT = 320;

type CategoryOption = { value: ItemVintedCategory; label: string };

function filterOptionsByQuery(options: CategoryOption[], query: string) {
  const needle = foldText(query.trim());
  if (!needle) return options;
  return options.filter((option) => foldText(option.label).includes(needle));
}

/** Filter chip for list screens: searchable list of categories that appear in the inventory. */
export function CategoryFilterSelect({
  value,
  options,
  onChange,
}: {
  value: ItemVintedCategory | null;
  options: CategoryOption[];
  onChange: (value: ItemVintedCategory | null) => void;
}) {
  const t = useT();
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const named = useMemo(
    () =>
      options
        .map((option) => ({ value: option.value, label: categoryPath(option.value, language) ?? option.label }))
        .sort((a, b) => a.label.localeCompare(b.label, language)),
    [options, language],
  );
  const selectedLabel = value ? (categoryPath(value, language) ?? named.find((o) => o.value === value)?.label) : null;
  const active = selectedLabel != null;
  const results = useMemo(() => {
    if (named.length > 0) {
      return filterOptionsByQuery(named, query);
    }
    return searchCategories(query, language).map((entry) => ({
      value: entry.id,
      label: categoryPathOf(entry, language),
    }));
  }, [named, query, language]);

  function close() {
    setOpen(false);
    setQuery('');
  }

  function choose(next: ItemVintedCategory) {
    onChange(next);
    close();
  }

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('category.filterA11y')}
        className={`flex-row items-center gap-1 rounded-lg border px-3 py-2 ${
          active
            ? 'border-teal-700 bg-teal-50 dark:bg-teal-950'
            : 'border-slate-300 bg-white active:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:active:bg-slate-800'
        }`}>
        <Text
          numberOfLines={1}
          className={`max-w-[140px] text-sm ${active ? 'font-semibold text-teal-800 dark:text-teal-200' : 'text-slate-700 dark:text-slate-200'}`}>
          {selectedLabel ?? t('filter.category')}
        </Text>
        <Ionicons name="chevron-down" size={14} color={active ? getBrandColor() : '#64748b'} />
      </Pressable>

      <Modal transparent animationType="fade" visible={open} onRequestClose={close}>
        <View className="flex-1 items-center justify-center bg-black/40 p-4">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            className="absolute inset-0"
            onPress={close}
          />
          <View
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-white dark:bg-slate-900"
            style={Platform.OS === 'web' ? { boxShadow: '0 16px 40px rgba(0, 0, 0, 0.18)' } : undefined}>
            <View className="flex-row items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
              <Text className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('filter.category')}</Text>
              <Pressable onPress={close} accessibilityLabel={t('common.close')} className="rounded-full p-1.5 active:bg-slate-100 dark:active:bg-slate-800">
                <Ionicons name="close" size={20} color="#475569" />
              </Pressable>
            </View>
            <View className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder={options.length > 0 ? t('category.searchInItems') : t('category.searchTree')}
              />
            </View>
            <Pressable
              onPress={() => {
                onChange(null);
                close();
              }}
              className="border-b border-slate-100 px-4 py-2.5 active:bg-slate-50 dark:border-slate-800 dark:active:bg-slate-800">
              <Text className="text-sm text-slate-600 dark:text-slate-300">{t('category.all')}</Text>
            </Pressable>
            <FlatList
              data={results}
              keyExtractor={(item) => item.value}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: LIST_MAX_HEIGHT }}
              ListEmptyComponent={
                <Text className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">{t('category.none')}</Text>
              }
              renderItem={({ item }) => {
                const selected = item.value === value;
                return (
                  <Pressable
                    onPress={() => choose(item.value)}
                    className={`border-b border-slate-50 px-4 py-2.5 dark:border-slate-800 ${selected ? 'bg-teal-50 dark:bg-teal-950' : 'active:bg-slate-50 dark:active:bg-slate-800'}`}>
                    <Text
                      numberOfLines={2}
                      className={`text-sm leading-snug ${selected ? 'font-semibold text-teal-900 dark:text-teal-100' : 'text-slate-800 dark:text-slate-200'}`}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

export function CategoryPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: ItemVintedCategory | null;
  onChange: (value: ItemVintedCategory | null) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = value ? vintedCategoryById(value) : null;
  const results = useMemo(() => searchCategories(query, language), [query, language]);

  function choose(entry: VintedCategoryEntry) {
    onChange(entry.id);
    setOpen(false);
    setQuery('');
  }

  function close() {
    setOpen(false);
    setQuery('');
  }

  return (
    <>
      <Pressable
        onPress={() => !disabled && setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={t('category.chooseA11y')}
        className={`flex-row items-center gap-2 rounded-lg border px-3 py-2.5 ${
          selected
            ? 'border-teal-700 bg-teal-50 dark:bg-teal-950'
            : 'border-slate-300 bg-white active:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:active:bg-slate-800'
        } ${disabled ? 'opacity-50' : ''}`}>
        <Ionicons name="folder-outline" size={18} color={selected ? getBrandColor() : '#64748b'} />
        <Text
          numberOfLines={2}
          className={`flex-1 text-sm ${selected ? 'font-medium text-teal-900 dark:text-teal-100' : 'text-slate-600 dark:text-slate-300'}`}>
          {selected ? categoryPathOf(selected, language) : t('category.choose')}
        </Text>
        <Ionicons name="chevron-down" size={16} color="#64748b" />
      </Pressable>

      <Modal transparent animationType="fade" visible={open} onRequestClose={close}>
        <View className="flex-1 items-center justify-center bg-black/40 p-4">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            className="absolute inset-0"
            onPress={close}
          />
          <View
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-white dark:bg-slate-900"
            style={Platform.OS === 'web' ? { boxShadow: '0 16px 40px rgba(0, 0, 0, 0.18)' } : undefined}>
            <View className="flex-row items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
              <Text className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('category.chooseTitle')}</Text>
              <Pressable onPress={close} accessibilityLabel={t('common.close')} className="rounded-full p-1.5 active:bg-slate-100 dark:active:bg-slate-800">
                <Ionicons name="close" size={20} color="#475569" />
              </Pressable>
            </View>
            <View className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder={t('category.searchTree')}
              />
            </View>
            {value ? (
              <Pressable
                onPress={() => {
                  onChange(null);
                  close();
                }}
                className="border-b border-slate-100 px-4 py-2.5 active:bg-slate-50 dark:border-slate-800 dark:active:bg-slate-800">
                <Text className="text-sm text-slate-600 dark:text-slate-300">{t('category.clear')}</Text>
              </Pressable>
            ) : null}
            <FlatList
              data={results}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: LIST_MAX_HEIGHT }}
              ListEmptyComponent={
                <Text className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">{t('category.none')}</Text>
              }
              renderItem={({ item }) => {
                const active = item.id === value;
                return (
                  <Pressable
                    onPress={() => choose(item)}
                    className={`border-b border-slate-50 px-4 py-2.5 dark:border-slate-800 ${active ? 'bg-teal-50 dark:bg-teal-950' : 'active:bg-slate-50 dark:active:bg-slate-800'}`}>
                    <Text
                      numberOfLines={2}
                      className={`text-sm leading-snug ${active ? 'font-semibold text-teal-900 dark:text-teal-100' : 'text-slate-800 dark:text-slate-200'}`}>
                      {categoryPathOf(item, language)}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}
