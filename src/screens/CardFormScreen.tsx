import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowUpRight, ImagePlus, Lock, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BarcodeView } from '@/components/BarcodeView';
import { Button } from '@/components/Button';
import { CardVisual } from '@/components/CardVisual';
import { CategoryPicker } from '@/components/CategoryPicker';
import { ColorPicker } from '@/components/ColorPicker';
import { DesignPicker } from '@/components/DesignPicker';
import { FormatPicker } from '@/components/FormatPicker';
import { IconPicker } from '@/components/IconPicker';
import { PressableScale } from '@/components/PressableScale';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { FORMAT_BY_ID } from '@/constants/barcodeFormats';
import { BUILT_IN_CATEGORIES, CARD_ICONS, OTHER_CATEGORY_ID } from '@/constants/categories';
import { ALL_CARD_COLORS, CARD_COLORS, DEFAULT_CARD_COLOR } from '@/constants/colors';
import { canUseOption } from '@/entitlements/plans';
import { useCard } from '@/hooks/useCard';
import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import type { TranslationKey } from '@/i18n';
import { normalizeBarcodeValue, parseFormat, type ValidationResult } from '@/services/barcodeService';
import { haptics } from '@/services/hapticsService';
import { useEntitlementStore } from '@/store/entitlementStore';
import { toast } from '@/store/toastStore';
import { CardLimitError, DuplicateCardError, useWalletStore } from '@/store/walletStore';
import { findCardWithCode } from '@/utils/duplicates';
import { useTheme } from '@/theme/ThemeProvider';
import { confirm } from '@/utils/confirm';
import type { BarcodeFormat, CardDesign, CardDraft, CategoryIconName } from '@/types';
import { amountToInput, parseAmount } from '@/utils/balance';
import { looksLikePaymentCard } from '@/utils/cardNumber';
import { guessCategoryFromName } from '@/utils/cardRecognition';
import { hasValidGs1CheckDigit } from '@/utils/checksum';
import { isHexColor } from '@/utils/color';
import { formatCodeForDisplay } from '@/utils/text';

/** `nocode` starts with the barcode switch off (e.g. saving a photo as a code-less card). */
type Mode = 'scan' | 'photo' | 'manual' | 'nocode' | 'shared' | 'edit';

type Params = {
  mode?: string;
  id?: string;
  code?: string;
  format?: string;
  imageUri?: string;
  categoryId?: string;
  /** Read from the card during a camera scan. */
  name?: string;
  color?: string;
  /** "1": the code is a printed number with no barcode (read from a photo, or typed). */
  numberOnly?: string;
};

/** A printed number shown as text at the till: spaces tidied, at most 64 characters. */
const normalizeNumber = (value: string): ValidationResult => {
  const v = value.replace(/\s+/g, ' ').trim();
  return v ? { ok: true, value: v.slice(0, 64) } : { ok: false, errorKey: 'barcode.error.empty' };
};

/** Suggests a symbology from what the user typed, until they pick one explicitly. */
const guessFormat = (value: string): BarcodeFormat | null => {
  const v = value.replace(/\s/g, '');
  if (/^\d{13}$/.test(v) && hasValidGs1CheckDigit(v)) return 'ean13';
  if (/^\d{12}$/.test(v) && hasValidGs1CheckDigit(v)) return 'upc_a';
  if (/^\d{8}$/.test(v) && hasValidGs1CheckDigit(v)) return 'ean8';
  return null;
};

export const CardFormScreen = () => {
  const params = useLocalSearchParams<Params>();
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, radius } = useTheme();
  const { byId, label, categories } = useCategories();
  const addCard = useWalletStore((s) => s.addCard);
  const updateCard = useWalletStore((s) => s.updateCard);
  const isPro = useEntitlementStore((s) => s.isPro);

  const editing = useCard(params.id);
  const mode: Mode = editing
    ? 'edit'
    : ((['scan', 'photo', 'manual', 'nocode', 'shared'] as const).find((m) => m === params.mode) ?? 'manual');
  const initialFormat = parseFormat(params.format);

  const initial = useMemo(
    () => ({
      name: editing?.name ?? (params.name ? params.name.slice(0, 40) : ''),
      hasCode: editing ? !!editing.barcodeValue : mode !== 'nocode',
      numberOnly: editing ? !!editing.barcodeValue && !editing.barcodeFormat : params.numberOnly === '1',
      code: editing?.barcodeValue ?? params.code ?? '',
      format: editing?.barcodeFormat ?? initialFormat ?? ('code128' as BarcodeFormat),
      categoryId:
        editing?.categoryId ?? (params.categoryId && byId[params.categoryId] ? params.categoryId : OTHER_CATEGORY_ID),
      color:
        editing?.color ?? (params.color && /^#[0-9A-F]{6}$/i.test(params.color) ? params.color : DEFAULT_CARD_COLOR),
      design: editing?.design ?? ('classic' as CardDesign),
      icon: editing?.icon ?? null,
      balance: amountToInput(editing?.balance ?? null),
      balanceUnit: editing?.balanceUnit ?? '',
      description: editing?.description ?? '',
      notes: editing?.notes ?? '',
      imageUri: editing?.imageUri ?? params.imageUri ?? null,
      logoUri: editing?.logoUri ?? null,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editing?.id],
  );

  const [name, setName] = useState(initial.name);
  const [hasCode, setHasCode] = useState(initial.hasCode);
  const [code, setCode] = useState(initial.code);
  const [format, setFormat] = useState<BarcodeFormat>(initial.format);
  const [formatTouched, setFormatTouched] = useState(!!editing || !!initialFormat);
  const [numberOnly, setNumberOnly] = useState(initial.numberOnly);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  // Until the user picks a category, it follows the typed name ("Bravo" → Supermarket).
  const [categoryTouched, setCategoryTouched] = useState(!!editing || initial.categoryId !== OTHER_CATEGORY_ID);
  const [color, setColor] = useState(isHexColor(initial.color) ? initial.color : DEFAULT_CARD_COLOR);
  const [design, setDesign] = useState<CardDesign>(initial.design);
  const [icon, setIcon] = useState<CategoryIconName | null>(initial.icon);
  const [customHex, setCustomHex] = useState('');
  const [balanceText, setBalanceText] = useState(initial.balance);
  const [balanceUnit, setBalanceUnit] = useState(initial.balanceUnit);
  const [description, setDescription] = useState(initial.description);
  const [notes, setNotes] = useState(initial.notes);
  const [imageUri, setImageUri] = useState<string | null>(initial.imageUri);
  const [logoUri, setLogoUri] = useState<string | null>(initial.logoUri);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const savedRef = useRef(false);

  // Auto-select a category created from this screen.
  const openedAt = useRef<number | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (openedAt.current === null) {
        openedAt.current = Date.now();
        return;
      }
      const since = openedAt.current;
      const fresh = categories.filter((c) => c.isCustom && c.createdAt > since);
      const newest = fresh.sort((a, b) => b.createdAt - a.createdAt)[0];
      if (newest) {
        setCategoryId(newest.id);
        openedAt.current = Date.now();
      }
    }, [categories]),
  );

  const onNameChange = (value: string) => {
    setName(value);
    if (categoryTouched) return;
    const key = guessCategoryFromName(value);
    const guessed = key ? BUILT_IN_CATEGORIES.find((c) => c.key === key)?.id : undefined;
    setCategoryId(guessed && byId[guessed] ? guessed : OTHER_CATEGORY_ID);
  };

  const onCodeChange = (value: string) => {
    setCode(value);
    if (!formatTouched) {
      const guess = guessFormat(value);
      if (guess) setFormat(guess);
    }
  };

  const validation = useMemo(
    () => (!hasCode ? null : numberOnly ? normalizeNumber(code) : normalizeBarcodeValue(format, code)),
    [hasCode, numberOnly, format, code],
  );
  const nameError = submitted && !name.trim() ? t('form.nameRequired') : null;
  const balanceValue = balanceText.trim() ? parseAmount(balanceText) : null;
  const balanceError = balanceText.trim() && balanceValue === null ? t('form.balanceInvalid') : null;
  const customHexNormalized = customHex.trim().startsWith('#') ? customHex.trim() : `#${customHex.trim()}`;
  const customHexError = customHex.trim() && !isHexColor(customHexNormalized) ? t('form.customColorInvalid') : null;
  const openPro = () => router.push('/pro');
  // The card's current color is shown first when it isn't one of the palette swatches (e.g. a custom hex).
  const palette = ALL_CARD_COLORS.some((c) => c.toLowerCase() === color.toLowerCase())
    ? ALL_CARD_COLORS
    : [color, ...ALL_CARD_COLORS];
  const allCards = useWalletStore((s) => s.cards);
  // Spot a card that already has this code as soon as it's scanned or typed.
  const duplicateId = hasCode
    ? findCardWithCode(allCards, validation?.ok ? validation.value : code, editing?.id)
    : null;
  const duplicate = duplicateId ? allCards.find((c) => c.id === duplicateId) : undefined;
  const openDuplicate = () => {
    if (!duplicate) return;
    savedRef.current = true;
    router.dismissTo('/');
    setTimeout(() => router.push({ pathname: '/card/[id]', params: { id: duplicate.id } }), 350);
  };
  const codeError =
    validation && !validation.ok && (submitted || code.trim().length > 0)
      ? t(validation.errorKey as TranslationKey, validation.params)
      : duplicate
        ? t('duplicate.inForm', { name: duplicate.name })
        : null;

  const dirty =
    name !== initial.name ||
    hasCode !== initial.hasCode ||
    numberOnly !== initial.numberOnly ||
    code !== initial.code ||
    format !== initial.format ||
    categoryId !== initial.categoryId ||
    color !== initial.color ||
    design !== initial.design ||
    icon !== initial.icon ||
    balanceText !== initial.balance ||
    balanceUnit !== initial.balanceUnit ||
    description !== initial.description ||
    notes !== initial.notes ||
    imageUri !== initial.imageUri ||
    logoUri !== initial.logoUri;

  const close = useCallback(() => {
    // Opened from a link with nothing underneath: go to the wallet instead of nowhere.
    const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
    if (!dirty || savedRef.current || mode === 'shared') {
      leave();
      return;
    }
    confirm({
      title: t('form.discard.title'),
      message: t('form.discard.body'),
      confirmLabel: t('form.discard.confirm'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    }).then((ok) => {
      if (ok) leave();
    });
  }, [dirty, mode, router, t]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (dirty && !savedRef.current) {
        close();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [dirty, close]);

  const pickImage = async (kind: 'image' | 'logo') => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: kind === 'logo' ? [1, 1] : [16, 10],
        quality: 0.85,
      });
      if (res.canceled || !res.assets[0]) return;
      haptics.light();
      if (kind === 'logo') setLogoUri(res.assets[0].uri);
      else setImageUri(res.assets[0].uri);
    } catch {
      toast.error(t('photo.permission'));
    }
  };

  const save = async () => {
    setSubmitted(true);
    if (!name.trim() || (validation && !validation.ok) || balanceError || duplicate) {
      haptics.error();
      return;
    }
    const value = hasCode && validation?.ok ? validation.value : null;
    // Foltiva is for loyalty cards: warn before a bank card number is stored (never blocks).
    if (value && value !== initial.code && looksLikePaymentCard(value)) {
      const ok = await confirm({
        title: t('number.payment.title'),
        message: t('number.payment.body'),
        confirmLabel: t('number.payment.confirm'),
        cancelLabel: t('common.cancel'),
        destructive: true,
      });
      if (!ok) return;
    }
    const draft: CardDraft = {
      name,
      barcodeValue: value,
      barcodeFormat: value && !numberOnly ? format : null,
      categoryId,
      color,
      design,
      icon,
      balance: balanceValue,
      balanceUnit: balanceUnit.trim() || null,
      imageUri,
      logoUri,
      description,
      notes,
      isFavorite: editing?.isFavorite ?? false,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateCard(editing.id, draft);
        savedRef.current = true;
        haptics.success();
        toast.success(t('form.updated'));
        router.back();
      } else {
        const card = await addCard(draft);
        savedRef.current = true;
        haptics.success();
        toast.success(t('form.saved'));
        router.dismissTo('/');
        setTimeout(() => router.push({ pathname: '/card/[id]', params: { id: card.id } }), 350);
      }
    } catch (e) {
      haptics.error();
      setSaving(false);
      if (e instanceof CardLimitError) {
        toast.error(t('pro.limitReached.title'));
        router.push('/pro');
      } else if (e instanceof DuplicateCardError) {
        toast.info(t('duplicate.exists', { name: e.existing.name }));
      } else {
        toast.error(t('error.generic'));
      }
    }
  };

  const title = mode === 'edit' ? t('form.editCard') : t('form.newCard');
  const category = byId[categoryId];
  const previewWidth = Math.min(width, 520) - 40;
  const previewValue = validation?.ok ? validation.value : null;
  const isModalRoot = mode === 'edit';

  return (
    <View style={[styles.flex, { paddingTop: insets.top > 30 ? 8 : insets.top }]}>
      <ScreenHeader
        title={title}
        leading={isModalRoot ? 'close' : 'back'}
        onLeadingPress={close}
        trailing={
          <PressableScale
            onPress={save}
            disabled={saving}
            accessibilityLabel={t('common.save')}
            style={styles.headerSave}
          >
            <AppText variant="bodyStrong" color="accent">
              {t('common.save')}
            </AppText>
          </PressableScale>
        }
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          {/* Live preview */}
          <View style={styles.preview}>
            <CardVisual
              card={{
                name: name.trim() || t('form.name'),
                color,
                design,
                icon,
                balance: balanceValue,
                balanceUnit: balanceUnit.trim() || null,
                imageUri,
                logoUri,
                isFavorite: false,
              }}
              category={category}
              categoryName={label(category)}
              size="hero"
            />
            {hasCode && previewValue && numberOnly ? (
              <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.barcodePreview}>
                <AppText variant="mono" selectable style={styles.numberPreview}>
                  {formatCodeForDisplay(previewValue)}
                </AppText>
              </Animated.View>
            ) : hasCode && previewValue ? (
              <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.barcodePreview}>
                <BarcodeView
                  format={format}
                  value={previewValue}
                  width={previewWidth}
                  barHeight={70}
                  maxMatrixSize={150}
                />
              </Animated.View>
            ) : null}
          </View>

          {mode === 'shared' ? (
            <View style={[styles.detected, { backgroundColor: colors.accentSoft, borderRadius: radius.md }]}>
              <AppText variant="caption" color="accent">
                {t('share.receivedBanner')}
              </AppText>
            </View>
          ) : null}

          {mode === 'scan' || mode === 'photo' ? (
            <View style={[styles.detected, { backgroundColor: colors.accentSoft, borderRadius: radius.md }]}>
              <AppText variant="caption" color="accent">
                {numberOnly ? t('number.readFromPhoto') : t('form.scannedFrom', { format: FORMAT_BY_ID[format].label })}
              </AppText>
            </View>
          ) : null}

          <TextField
            label={t('form.name')}
            value={name}
            onChangeText={onNameChange}
            placeholder={t('form.namePlaceholder')}
            error={nameError}
            autoCapitalize="words"
            returnKeyType="next"
            maxLength={60}
            autoFocus={mode === 'scan' || mode === 'photo'}
          />

          <Section title={t('form.category')}>
            <CategoryPicker
              value={categoryId}
              onChange={(id) => {
                setCategoryTouched(true);
                setCategoryId(id);
              }}
              onCreate={() => router.push('/categories/form')}
            />
          </Section>

          <Animated.View
            layout={LinearTransition}
            style={[
              styles.codeCard,
              { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
            ]}
          >
            <View style={styles.switchRow}>
              <AppText variant="body" style={styles.flex}>
                {t('form.hasCode')}
              </AppText>
              <Switch
                value={hasCode}
                onValueChange={(v) => {
                  haptics.selection();
                  setHasCode(v);
                }}
                trackColor={{ true: colors.accent, false: colors.borderStrong }}
                thumbColor="#FFFFFF"
                accessibilityLabel={t('form.hasCode')}
              />
            </View>
            {hasCode ? (
              <Animated.View entering={FadeIn} style={styles.codeFields}>
                <View style={styles.switchRow}>
                  <View style={styles.flex}>
                    <AppText variant="body">{t('number.only')}</AppText>
                    <AppText variant="caption" color="textTertiary">
                      {t('number.onlyHint')}
                    </AppText>
                  </View>
                  <Switch
                    value={numberOnly}
                    onValueChange={(v) => {
                      haptics.selection();
                      setNumberOnly(v);
                    }}
                    trackColor={{ true: colors.accent, false: colors.borderStrong }}
                    thumbColor="#FFFFFF"
                    accessibilityLabel={t('number.only')}
                  />
                </View>
                {numberOnly ? null : (
                  <Section title={t('form.format')}>
                    <FormatPicker
                      value={format}
                      onChange={(f) => {
                        setFormat(f);
                        setFormatTouched(true);
                      }}
                    />
                  </Section>
                )}
                <TextField
                  label={numberOnly ? t('number.label') : t('form.code')}
                  value={code}
                  onChangeText={onCodeChange}
                  placeholder={t('form.codePlaceholder')}
                  hint={numberOnly ? t('number.fieldHint') : t(FORMAT_BY_ID[format].hintKey as TranslationKey)}
                  error={codeError}
                  keyboardType={numberOnly || FORMAT_BY_ID[format].numeric ? 'number-pad' : 'default'}
                  autoCapitalize={!numberOnly && (format === 'code39' || format === 'code93') ? 'characters' : 'none'}
                  autoCorrect={false}
                  mono
                  multiline={!numberOnly && FORMAT_BY_ID[format].kind === 'matrix'}
                />
                {duplicate ? (
                  <Button
                    label={t('duplicate.open')}
                    variant="secondary"
                    size="md"
                    icon={ArrowUpRight}
                    onPress={openDuplicate}
                  />
                ) : null}
              </Animated.View>
            ) : (
              <AppText variant="caption" color="textTertiary">
                {t('form.addCodeLater')}
              </AppText>
            )}
          </Animated.View>

          <Section title={t('form.color')}>
            <ColorPicker
              colors={palette}
              value={color}
              onChange={setColor}
              isLocked={(c) => !canUseOption(c, CARD_COLORS as readonly string[], isPro, initial.color)}
              onLocked={openPro}
            />
          </Section>

          <Section title={t('form.design')}>
            <DesignPicker
              value={design}
              color={color}
              savedDesign={editing?.design}
              onChange={setDesign}
              onLocked={() => router.push('/pro')}
            />
          </Section>

          <Section title={t('form.appearance')} pro={!isPro}>
            <AppText variant="caption" color="textTertiary">
              {t('form.cardIcon')}
            </AppText>
            <IconPicker
              icons={CARD_ICONS}
              value={icon}
              onChange={setIcon}
              color={colors.accent}
              allowNone
              noneLabel={t('form.cardIcon.none')}
              isLocked={(i) => !canUseOption(i, [], isPro, initial.icon)}
              onLocked={openPro}
            />
            {isPro ? (
              <TextField
                label={t('form.customColor')}
                value={customHex}
                onChangeText={(v) => {
                  setCustomHex(v);
                  const hex = v.trim().startsWith('#') ? v.trim() : `#${v.trim()}`;
                  if (/^#[0-9a-f]{6}$/i.test(hex)) setColor(hex.toUpperCase());
                }}
                placeholder="#1E90FF"
                hint={t('form.customColorHint')}
                error={customHexError}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={7}
                mono
              />
            ) : (
              <ProRow label={t('form.customColor')} onPress={openPro} />
            )}
          </Section>

          <Section title={t('form.balance')} pro={!isPro}>
            {isPro ? (
              <View style={styles.balanceRow}>
                <View style={styles.balanceAmount}>
                  <TextField
                    label={t('form.balanceAmount')}
                    value={balanceText}
                    onChangeText={setBalanceText}
                    placeholder="0"
                    error={balanceError}
                    keyboardType="decimal-pad"
                    maxLength={16}
                  />
                </View>
                <View style={styles.flex}>
                  <TextField
                    label={t('form.balanceUnit')}
                    value={balanceUnit}
                    onChangeText={setBalanceUnit}
                    placeholder={t('form.balanceUnitPlaceholder')}
                    maxLength={16}
                  />
                </View>
              </View>
            ) : (
              <ProRow label={t('balance.track')} onPress={openPro} />
            )}
            <AppText variant="caption" color="textTertiary">
              {t('balance.manualNote')}
            </AppText>
          </Section>

          <Section title={t('form.image')} optional={t('common.optional')}>
            <View style={styles.imageRow}>
              <ImageSlot
                label={t('form.logo')}
                uri={logoUri}
                square
                onPick={() => pickImage('logo')}
                onRemove={() => setLogoUri(null)}
              />
              <ImageSlot
                label={t('form.artwork')}
                uri={imageUri}
                onPick={() => pickImage('image')}
                onRemove={() => setImageUri(null)}
              />
            </View>
          </Section>

          <TextField
            label={t('form.description')}
            optionalLabel={t('common.optional')}
            value={description}
            onChangeText={setDescription}
            placeholder={t('form.descriptionPlaceholder')}
            maxLength={80}
          />
          <TextField
            label={t('form.notes')}
            optionalLabel={t('common.optional')}
            value={notes}
            onChangeText={setNotes}
            placeholder={t('form.notesPlaceholder')}
            multiline
            maxLength={500}
          />

          <Button label={t('common.save')} onPress={save} loading={saving} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const ProTag = () => {
  const { colors } = useTheme();
  return (
    <View style={[styles.proTag, { backgroundColor: colors.accentSoft }]}>
      <AppText variant="micro" color="accent">
        PRO
      </AppText>
    </View>
  );
};

/** A locked row that opens the Pro screen. */
const ProRow = ({ label, onPress }: { label: string; onPress: () => void }) => {
  const { colors, radius } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, Pro`}
      style={[styles.proRow, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md }]}
    >
      <Lock size={16} color={colors.textSecondary} />
      <AppText variant="body" color="textSecondary" style={styles.flex}>
        {label}
      </AppText>
      <ProTag />
    </PressableScale>
  );
};

const Section = ({
  title,
  optional,
  pro,
  children,
}: {
  title: string;
  optional?: string;
  /** Shows a PRO tag next to the title. */
  pro?: boolean;
  children: React.ReactNode;
}) => (
  <View style={styles.section}>
    <View style={styles.sectionHead}>
      <View style={styles.sectionTitle}>
        <AppText variant="caption" color="textSecondary">
          {title}
        </AppText>
        {pro ? <ProTag /> : null}
      </View>
      {optional ? (
        <AppText variant="caption" color="textTertiary">
          {optional}
        </AppText>
      ) : null}
    </View>
    {children}
  </View>
);

const ImageSlot = ({
  label,
  uri,
  square,
  onPick,
  onRemove,
}: {
  label: string;
  uri: string | null;
  square?: boolean;
  onPick: () => void;
  onRemove: () => void;
}) => {
  const { colors, radius } = useTheme();
  const t = useT();
  return (
    <View style={[styles.slotWrap, square ? styles.slotSquare : styles.flex]}>
      <PressableScale
        onPress={onPick}
        accessibilityLabel={uri ? `${t('form.changeImage')}: ${label}` : `${t('form.addImage')}: ${label}`}
        style={[
          styles.slot,
          {
            borderRadius: radius.md,
            borderColor: colors.borderStrong,
            backgroundColor: colors.surface,
            borderStyle: uri ? 'solid' : 'dashed',
          },
        ]}
      >
        {uri ? (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <>
            <ImagePlus size={20} color={colors.textTertiary} />
            <AppText variant="caption" color="textTertiary" numberOfLines={1}>
              {label}
            </AppText>
          </>
        )}
      </PressableScale>
      {uri ? (
        <PressableScale
          onPress={onRemove}
          accessibilityLabel={`${t('form.removeImage')}: ${label}`}
          style={[styles.removeBadge, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
        >
          <Trash2 size={13} color={colors.danger} />
        </PressableScale>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 20, paddingTop: 4, maxWidth: 560, width: '100%', alignSelf: 'center' },
  headerSave: { paddingHorizontal: 6, paddingVertical: 8 },
  preview: { gap: 12 },
  barcodePreview: { alignItems: 'center' },
  numberPreview: { fontSize: 24, lineHeight: 30, letterSpacing: 2, textAlign: 'center', paddingVertical: 8 },
  detected: { paddingHorizontal: 12, paddingVertical: 8, alignSelf: 'flex-start' },
  section: { gap: 8 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between' },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  proTag: { borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 },
  proRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    height: 48,
    borderWidth: StyleSheet.hairlineWidth,
  },
  balanceRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  balanceAmount: { flex: 1.3 },
  codeCard: { padding: 16, gap: 14, borderWidth: StyleSheet.hairlineWidth },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  codeFields: { gap: 16 },
  imageRow: { flexDirection: 'row', gap: 12 },
  slotWrap: { height: 96 },
  slotSquare: { width: 96 },
  slot: {
    flex: 1,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    overflow: 'hidden',
    paddingHorizontal: 8,
  },
  removeBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
