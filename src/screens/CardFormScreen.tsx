import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ImagePlus, Trash2 } from 'lucide-react-native';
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
import { PressableScale } from '@/components/PressableScale';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { FORMAT_BY_ID } from '@/constants/barcodeFormats';
import { OTHER_CATEGORY_ID } from '@/constants/categories';
import { CARD_COLORS, DEFAULT_CARD_COLOR } from '@/constants/colors';
import { useCard } from '@/hooks/useCard';
import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import type { TranslationKey } from '@/i18n';
import { normalizeBarcodeValue, parseFormat } from '@/services/barcodeService';
import { haptics } from '@/services/hapticsService';
import { toast } from '@/store/toastStore';
import { CardLimitError, useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import { confirm } from '@/utils/confirm';
import type { BarcodeFormat, CardDesign, CardDraft } from '@/types';
import { hasValidGs1CheckDigit } from '@/utils/checksum';
import { isHexColor } from '@/utils/color';

/** `nocode` starts with the barcode switch off (e.g. saving a photo as a code-less card). */
type Mode = 'scan' | 'photo' | 'manual' | 'nocode' | 'edit';

type Params = {
  mode?: string;
  id?: string;
  code?: string;
  format?: string;
  imageUri?: string;
  categoryId?: string;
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

  const editing = useCard(params.id);
  const mode: Mode = editing
    ? 'edit'
    : ((['scan', 'photo', 'manual', 'nocode'] as const).find((m) => m === params.mode) ?? 'manual');
  const initialFormat = parseFormat(params.format);

  const initial = useMemo(
    () => ({
      name: editing?.name ?? '',
      hasCode: editing ? !!editing.barcodeValue : mode !== 'nocode',
      code: editing?.barcodeValue ?? params.code ?? '',
      format: editing?.barcodeFormat ?? initialFormat ?? ('code128' as BarcodeFormat),
      categoryId:
        editing?.categoryId ?? (params.categoryId && byId[params.categoryId] ? params.categoryId : OTHER_CATEGORY_ID),
      color: editing?.color ?? DEFAULT_CARD_COLOR,
      design: editing?.design ?? ('classic' as CardDesign),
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
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [color, setColor] = useState(isHexColor(initial.color) ? initial.color : DEFAULT_CARD_COLOR);
  const [design, setDesign] = useState<CardDesign>(initial.design);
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

  const onCodeChange = (value: string) => {
    setCode(value);
    if (!formatTouched) {
      const guess = guessFormat(value);
      if (guess) setFormat(guess);
    }
  };

  const validation = useMemo(() => (hasCode ? normalizeBarcodeValue(format, code) : null), [hasCode, format, code]);
  const nameError = submitted && !name.trim() ? t('form.nameRequired') : null;
  const codeError =
    validation && !validation.ok && (submitted || code.trim().length > 0)
      ? t(validation.errorKey as TranslationKey, validation.params)
      : null;

  const dirty =
    name !== initial.name ||
    hasCode !== initial.hasCode ||
    code !== initial.code ||
    format !== initial.format ||
    categoryId !== initial.categoryId ||
    color !== initial.color ||
    design !== initial.design ||
    description !== initial.description ||
    notes !== initial.notes ||
    imageUri !== initial.imageUri ||
    logoUri !== initial.logoUri;

  const close = useCallback(() => {
    if (!dirty || savedRef.current) {
      router.back();
      return;
    }
    confirm({
      title: t('form.discard.title'),
      message: t('form.discard.body'),
      confirmLabel: t('form.discard.confirm'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    }).then((ok) => {
      if (ok) router.back();
    });
  }, [dirty, router, t]);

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
    if (!name.trim() || (validation && !validation.ok)) {
      haptics.error();
      return;
    }
    const draft: CardDraft = {
      name,
      barcodeValue: hasCode && validation?.ok ? validation.value : null,
      barcodeFormat: hasCode && validation?.ok ? format : null,
      categoryId,
      color,
      design,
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
              card={{ name: name.trim() || t('form.name'), color, design, imageUri, logoUri, isFavorite: false }}
              category={category}
              categoryName={label(category)}
              size="hero"
            />
            {hasCode && previewValue ? (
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

          {mode === 'scan' || mode === 'photo' ? (
            <View style={[styles.detected, { backgroundColor: colors.accentSoft, borderRadius: radius.md }]}>
              <AppText variant="caption" color="accent">
                {t('form.scannedFrom', { format: FORMAT_BY_ID[format].label })}
              </AppText>
            </View>
          ) : null}

          <TextField
            label={t('form.name')}
            value={name}
            onChangeText={setName}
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
              onChange={setCategoryId}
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
                <Section title={t('form.format')}>
                  <FormatPicker
                    value={format}
                    onChange={(f) => {
                      setFormat(f);
                      setFormatTouched(true);
                    }}
                  />
                </Section>
                <TextField
                  label={t('form.code')}
                  value={code}
                  onChangeText={onCodeChange}
                  placeholder={t('form.codePlaceholder')}
                  hint={t(FORMAT_BY_ID[format].hintKey as TranslationKey)}
                  error={codeError}
                  keyboardType={FORMAT_BY_ID[format].numeric ? 'number-pad' : 'default'}
                  autoCapitalize={format === 'code39' || format === 'code93' ? 'characters' : 'none'}
                  autoCorrect={false}
                  mono
                  multiline={FORMAT_BY_ID[format].kind === 'matrix'}
                />
              </Animated.View>
            ) : (
              <AppText variant="caption" color="textTertiary">
                {t('form.addCodeLater')}
              </AppText>
            )}
          </Animated.View>

          <Section title={t('form.color')}>
            <ColorPicker colors={CARD_COLORS} value={color} onChange={setColor} />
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

const Section = ({ title, optional, children }: { title: string; optional?: string; children: React.ReactNode }) => (
  <View style={styles.section}>
    <View style={styles.sectionHead}>
      <AppText variant="caption" color="textSecondary">
        {title}
      </AppText>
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
  detected: { paddingHorizontal: 12, paddingVertical: 8, alignSelf: 'flex-start' },
  section: { gap: 8 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between' },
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
