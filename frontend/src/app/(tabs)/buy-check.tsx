import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { NO_PRICES, PricesSection, type PricesState } from '@/components/buy-check-prices';
import { PhotoTile, TILE_SIZE } from '@/components/photo-picker';
import { Button, Chips, ErrorBanner, Field, PriceField, getBrandColor, useConditionOptions } from '@/components/ui';
import {
  BUY_CHECK_PHOTO_WIDTH,
  CATEGORY_OPTIONS,
  MAX_BUY_CHECK_PHOTOS,
  RESULT_FIELDS,
  findPrices,
  identifyItem,
  type BuyCheckResult,
  type ConditionValue,
  type PricesInput,
  type ResultField,
} from '@/lib/buy-check';
import { currencySymbol, errorMessage, formatMoney, parsePrice } from '@/lib/format';
import { useT, type MessageKey } from '@/lib/i18n';
import { pickPhotos } from '@/lib/photos';
import type { LocalPhoto } from '@/lib/types';

const CONFIDENCE_KEYS = {
  low: 'buyCheck.confidenceLow',
  medium: 'buyCheck.confidenceMedium',
  high: 'buyCheck.confidenceHigh',
} as const satisfies Record<string, MessageKey>;

const TEXT_FIELD_KEYS: { key: ResultField; label: MessageKey }[] = [
  { key: 'suggested_name', label: 'buyCheck.suggestedName' },
  { key: 'brand', label: 'buyCheck.brand' },
  { key: 'model', label: 'buyCheck.model' },
  { key: 'item_type', label: 'buyCheck.itemType' },
  { key: 'size', label: 'buyCheck.size' },
  { key: 'colour', label: 'buyCheck.colour' },
  { key: 'material', label: 'buyCheck.material' },
  { key: 'search_phrase', label: 'buyCheck.searchPhrase' },
  { key: 'visible_text', label: 'buyCheck.visibleText' },
];

type Edits = Record<ResultField, string>;

const toEdits = (result: BuyCheckResult): Edits =>
  Object.fromEntries(RESULT_FIELDS.map((key) => [key, result.fields[key] ?? ''])) as Edits;

type PricesItem = Omit<PricesInput, 'price'>;

/** The details the price lookup needs, taken from the (possibly corrected) result. */
const pricesItem = (edits: Edits): PricesItem => ({
  search_phrase: edits.search_phrase,
  brand: edits.brand,
  item_type: edits.item_type,
  category: edits.category,
  size: edits.size,
  colour: edits.colour,
  condition: edits.condition,
});

export default function BuyCheckScreen() {
  const t = useT();
  const conditionOptions = useConditionOptions();
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [picking, setPicking] = useState(false);
  const [priceText, setPriceText] = useState('');
  const [brand, setBrand] = useState('');
  const [colour, setColour] = useState('');
  const [size, setSize] = useState('');
  const [condition, setCondition] = useState<ConditionValue | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BuyCheckResult | null>(null);
  const [edits, setEdits] = useState<Edits | null>(null);
  // Changes with every identification, so an old price lookup never stays under a new result.
  const [checkId, setCheckId] = useState(0);
  const [prices, setPrices] = useState<PricesState>(NO_PRICES);
  const priceRun = useRef(0);
  // With a result on screen the form folds away, so the answer fits on a phone.
  const [formOpen, setFormOpen] = useState(true);
  const scroll = useRef<ScrollView>(null);

  const price = parsePrice(priceText);
  // A new check waits for a running price lookup: the server runs one lookup at a time per user.
  const busy = checking || picking || prices.loading;
  const canCheck = photos.length > 0 && price.value !== null && !price.error && !busy;

  async function addPhotos(source: 'library' | 'camera') {
    setError(null);
    setPicking(true);
    try {
      const picked = await pickPhotos(source, {
        maxWidth: BUY_CHECK_PHOTO_WIDTH,
        limit: MAX_BUY_CHECK_PHOTOS - photos.length,
      });
      setPhotos((current) => [...current, ...picked].slice(0, MAX_BUY_CHECK_PHOTOS));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPicking(false);
    }
  }

  /** Looks up prices for the given details. Only the newest lookup's answer is kept. */
  async function lookupPrices(item: PricesItem, forPrice: number) {
    const run = ++priceRun.current;
    setPrices({ loading: true, error: null, data: null });
    try {
      const data = await findPrices({ ...item, price: forPrice });
      if (run === priceRun.current) setPrices({ loading: false, error: null, data });
    } catch (e) {
      if (run === priceRun.current) setPrices({ loading: false, error: errorMessage(e), data: null });
    }
  }

  async function check() {
    if (price.value === null) return;
    setError(null);
    setChecking(true);
    try {
      const next = await identifyItem({ photos, price: price.value, brand, colour, size, condition });
      const nextEdits = toEdits(next);
      setResult(next);
      setEdits(nextEdits);
      setCheckId((current) => current + 1);
      setFormOpen(false);
      scroll.current?.scrollTo({ y: 0, animated: false });
      // Prices are looked up right away, without another tap. Not awaited: the item card shows now.
      void lookupPrices(pricesItem(nextEdits), next.price);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setChecking(false);
    }
  }

  function clear() {
    priceRun.current += 1;
    setPrices(NO_PRICES);
    setPhotos([]);
    setPriceText('');
    setBrand('');
    setColour('');
    setSize('');
    setCondition(null);
    setError(null);
    setResult(null);
    setEdits(null);
    setFormOpen(true);
  }

  const hasAnything = photos.length > 0 || priceText !== '' || brand !== '' || colour !== '' ||
    size !== '' || condition !== null || result !== null;

  const collapsed = result !== null && !formOpen && !checking;

  return (
    <ScrollView
      ref={scroll}
      className="flex-1 bg-slate-50 dark:bg-slate-950"
      contentContainerClassName="items-center p-3"
      keyboardShouldPersistTaps="handled">
      <View className="w-full max-w-xl gap-3">
        {error ? <ErrorBanner message={error} /> : null}

        {collapsed ? (
          <View className="flex-row items-center gap-2">
            {photos[0] ? <Image source={{ uri: photos[0].uri }} className="h-10 w-10 rounded-lg" /> : null}
            <Text numberOfLines={1} className="flex-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {formatMoney(result.price)}
            </Text>
            <Button title={t('buyCheck.editInputs')} variant="secondary" size="sm" onPress={() => setFormOpen(true)} />
            <Button title={t('buyCheck.newCheck')} icon="add" size="sm" onPress={clear} disabled={busy} />
          </View>
        ) : (
          <>

        <View className="gap-2">
          <Text className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('buyCheck.photos', { count: photos.length, max: MAX_BUY_CHECK_PHOTOS })}
          </Text>
          {photos.length === 0 && !picking ? (
            <Text className="text-sm text-slate-500 dark:text-slate-400">
              {t('buyCheck.photosHint', { max: MAX_BUY_CHECK_PHOTOS })}
            </Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
              {photos.map((photo) => (
                <PhotoTile
                  key={photo.key}
                  uri={photo.uri}
                  onRemove={() => setPhotos((current) => current.filter((p) => p !== photo))}
                  disabled={checking}
                />
              ))}
              {picking ? (
                <View
                  style={{ width: TILE_SIZE, height: TILE_SIZE }}
                  className="items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                  <ActivityIndicator color={getBrandColor()} />
                </View>
              ) : null}
            </ScrollView>
          )}
          <View className="flex-row gap-2">
            <Button
              title={Platform.OS === 'web' ? t('buyCheck.chooseFiles') : t('buyCheck.gallery')}
              icon="images-outline"
              variant="secondary"
              size="sm"
              onPress={() => addPhotos('library')}
              disabled={busy || photos.length >= MAX_BUY_CHECK_PHOTOS}
            />
            {Platform.OS !== 'web' ? (
              <Button
                title={t('buyCheck.camera')}
                icon="camera-outline"
                variant="secondary"
                size="sm"
                onPress={() => addPhotos('camera')}
                disabled={busy || photos.length >= MAX_BUY_CHECK_PHOTOS}
              />
            ) : null}
          </View>
        </View>

        <PriceField
          label={t('buyCheck.priceIWouldPay', { currency: currencySymbol() })}
          value={priceText}
          onChangeText={setPriceText}
          error={priceText !== '' ? price.error : undefined}
          editable={!checking}
        />

        <View className="gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
          <Text className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {t('buyCheck.knownDetails')}
          </Text>
          <View className="flex-row gap-3">
            <Field label={t('buyCheck.brand')} value={brand} onChangeText={setBrand} editable={!checking} className="flex-1" />
            <Field label={t('buyCheck.colour')} value={colour} onChangeText={setColour} editable={!checking} className="flex-1" />
          </View>
          <Field
            label={t('buyCheck.size')}
            value={size}
            onChangeText={setSize}
            autoCapitalize="characters"
            editable={!checking}
          />
          <View className="gap-1">
            <Text className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('buyCheck.condition')}</Text>
            <Chips
              options={conditionOptions}
              value={condition}
              onChange={(value) => setCondition(value as ConditionValue | null)}
              disabled={checking}
            />
          </View>
        </View>

        <View className="flex-row flex-wrap gap-2">
          <Button
            title={result ? t('buyCheck.checkAgain') : t('buyCheck.checkItem')}
            icon="scan-outline"
            onPress={check}
            loading={checking}
            disabled={!canCheck}
          />
          {hasAnything ? (
            <Button title={t('buyCheck.clear')} variant="secondary" onPress={clear} disabled={checking} />
          ) : null}
        </View>

          </>
        )}

        {checking ? (
          <Text className="text-sm text-slate-500 dark:text-slate-400">{t('buyCheck.looking')}</Text>
        ) : null}

        {result && edits && !checking ? (
          <ResultCard
            result={result}
            edits={edits}
            onEdit={(key, value) => setEdits({ ...edits, [key]: value })}
          />
        ) : null}

        {result && edits && !checking ? (
          <PricesSection
            key={checkId}
            item={pricesItem(edits)}
            state={prices}
            onFind={() => lookupPrices(pricesItem(edits), result.price)}
          />
        ) : null}
      </View>
    </ScrollView>
  );
}

function ResultCard({
  result,
  edits,
  onEdit,
}: {
  result: BuyCheckResult;
  edits: Edits;
  onEdit: (key: ResultField, value: string) => void;
}) {
  const t = useT();
  const conditionOptions = useConditionOptions();
  const categoryOptions = CATEGORY_OPTIONS.map((option) => ({
    value: option.value,
    label: t(`itemCategory.${option.value}`),
  }));
  const hint = (key: ResultField) => {
    if (edits[key] !== (result.fields[key] ?? '')) return t('buyCheck.hintEdited');
    if (result.sources[key] === 'user') return t('buyCheck.hintUser');
    if (result.sources[key] === 'ai') return t('buyCheck.hintAi');
    return t('buyCheck.hintEmpty');
  };

  const [open, setOpen] = useState(false);
  const name = edits.suggested_name.trim() || edits.item_type.trim() || t('buyCheck.result');
  const summary = [edits.brand, edits.size, edits.colour].map((v) => v.trim()).filter(Boolean).join(' · ');

  return (
    <View className="gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1">
          <Text numberOfLines={2} className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {name}
          </Text>
          {summary ? (
            <Text numberOfLines={1} className="text-xs text-slate-500 dark:text-slate-400">
              {summary}
            </Text>
          ) : null}
        </View>
        <Text className="text-xs text-slate-600 dark:text-slate-300">
          {t('buyCheck.confidence')}
          <Text className="font-semibold">{t(CONFIDENCE_KEYS[result.confidence])}</Text>
        </Text>
      </View>

      {result.confidence === 'low' ? (
        <View className="flex-row items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 dark:border-amber-900 dark:bg-amber-950">
          <Ionicons name="warning-outline" size={16} color="#b45309" />
          <Text className="flex-1 text-xs text-amber-800 dark:text-amber-200">{t('buyCheck.lowHint')}</Text>
        </View>
      ) : null}

      <Pressable onPress={() => setOpen((current) => !current)} accessibilityRole="button" className="self-start py-1">
        <Text className="text-sm font-medium text-teal-700 dark:text-teal-300">
          {t(open ? 'buyCheck.hideDetails' : 'buyCheck.editDetails')}
        </Text>
      </Pressable>

      {open ? (
        <View className="gap-3">
          {TEXT_FIELD_KEYS.slice(0, 1).map(({ key, label }) => (
            <Field key={key} label={t(label)} value={edits[key]} onChangeText={(v) => onEdit(key, v)} hint={hint(key)} />
          ))}

          <View className="gap-1">
            <Text className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('buyCheck.category')}</Text>
            <Chips
              options={categoryOptions}
              value={edits.category || null}
              onChange={(value) => onEdit('category', value ?? '')}
            />
            <Text className="text-xs text-slate-500 dark:text-slate-400">{hint('category')}</Text>
          </View>

          {TEXT_FIELD_KEYS.slice(1).map(({ key, label }) => (
            <Field key={key} label={t(label)} value={edits[key]} onChangeText={(v) => onEdit(key, v)} hint={hint(key)} />
          ))}

          <View className="gap-1">
            <Text className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('buyCheck.condition')}</Text>
            <Chips
              options={conditionOptions}
              value={edits.condition || null}
              onChange={(value) => onEdit('condition', value ?? '')}
            />
            <Text className="text-xs text-slate-500 dark:text-slate-400">{hint('condition')}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
