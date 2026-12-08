import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { CheckCircle2, ImagePlus, Info, Keyboard, ScanSearch } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ScreenHeader } from '@/components/ScreenHeader';
import { FORMAT_BY_ID } from '@/constants/barcodeFormats';
import { useT } from '@/hooks/useT';
import { haptics } from '@/services/hapticsService';
import { detectCodeInImage, imageScanSupportsLinear, type DetectedCode } from '@/services/scanService';
import { toast } from '@/store/toastStore';
import { useTheme } from '@/theme/ThemeProvider';
import { formatCodeForDisplay } from '@/utils/text';

type Phase = 'idle' | 'detecting' | 'found' | 'notFound';

export const PhotoImportScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const [uri, setUri] = useState<string | null>(null);
  const [aspect, setAspect] = useState(1.586);
  const [phase, setPhase] = useState<Phase>('idle');
  const [detected, setDetected] = useState<DetectedCode | null>(null);
  const [useArtwork, setUseArtwork] = useState(true);

  const pick = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true, // native crop / reposition UI
        quality: 0.9,
        exif: false,
      });
      if (res.canceled || !res.assets[0]) return;
      const asset = res.assets[0];
      setUri(asset.uri);
      if (asset.width && asset.height) setAspect(asset.width / asset.height);
      setDetected(null);
      setPhase('detecting');
      try {
        const found = await detectCodeInImage(asset.uri);
        if (found) {
          haptics.success();
          setDetected(found);
          setPhase('found');
        } else {
          haptics.warning();
          setPhase('notFound');
        }
      } catch {
        setPhase('notFound');
      }
    } catch {
      toast.error(t('photo.permission'));
    }
  };

  const imageParam = uri && useArtwork ? { imageUri: uri } : {};

  const continueWithCode = () => {
    if (!detected) return;
    router.push({
      pathname: '/add/form',
      params: { mode: 'photo', code: detected.value, format: detected.format, ...imageParam },
    });
  };

  return (
    <View style={[styles.flex, { paddingTop: insets.top > 30 ? 8 : insets.top }]}>
      <ScreenHeader title={t('photo.title')} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        {uri ? (
          <Animated.View
            entering={FadeIn}
            style={[styles.preview, { borderRadius: radius.xl, borderColor: colors.border }]}
          >
            <Image
              source={{ uri }}
              style={{ width: '100%', aspectRatio: Math.max(0.6, Math.min(aspect, 2.2)) }}
              resizeMode="cover"
            />
            {phase === 'detecting' ? (
              <View style={[StyleSheet.absoluteFill, styles.detecting]}>
                <ActivityIndicator color="#FFFFFF" />
                <AppText variant="callout" color="#FFFFFF">
                  {t('photo.detecting')}
                </AppText>
              </View>
            ) : null}
          </Animated.View>
        ) : (
          <Animated.View
            entering={FadeInDown}
            style={[
              styles.placeholder,
              { backgroundColor: colors.surface, borderColor: colors.borderStrong, borderRadius: radius.xl },
            ]}
          >
            <View style={[styles.phIcon, { backgroundColor: colors.accentSoft }]}>
              <ScanSearch size={30} color={colors.accent} />
            </View>
            <AppText variant="callout" color="textSecondary" align="center" style={styles.intro}>
              {t('photo.intro')}
            </AppText>
          </Animated.View>
        )}

        {phase === 'found' && detected ? (
          <Animated.View
            entering={FadeInDown}
            style={[styles.result, { backgroundColor: colors.accentSoft, borderRadius: radius.lg }]}
          >
            <View style={styles.row}>
              <CheckCircle2 size={20} color={colors.accent} />
              <AppText variant="bodyStrong">{t('photo.found')}</AppText>
              <AppText variant="caption" color="textSecondary">
                · {FORMAT_BY_ID[detected.format].label}
              </AppText>
            </View>
            <AppText variant="mono" selectable numberOfLines={3}>
              {formatCodeForDisplay(detected.value)}
            </AppText>
          </Animated.View>
        ) : null}

        {phase === 'notFound' ? (
          <Animated.View
            entering={FadeInDown}
            style={[
              styles.result,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: StyleSheet.hairlineWidth,
                borderRadius: radius.lg,
              },
            ]}
          >
            <AppText variant="bodyStrong">{t('photo.notFound.title')}</AppText>
            <AppText variant="callout" color="textSecondary">
              {t('photo.notFound.body')}
            </AppText>
          </Animated.View>
        ) : null}

        {!imageScanSupportsLinear ? (
          <View style={styles.note}>
            <Info size={14} color={colors.textTertiary} style={{ marginTop: 2 }} />
            <AppText variant="caption" color="textTertiary" style={styles.flex}>
              {t('photo.iosLimit')}
            </AppText>
          </View>
        ) : null}

        {uri && phase !== 'detecting' ? (
          <View
            style={[
              styles.toggle,
              { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
            ]}
          >
            <AppText variant="body" style={styles.flex}>
              {t('photo.useAsArtwork')}
            </AppText>
            <Switch
              value={useArtwork}
              onValueChange={(v) => {
                haptics.selection();
                setUseArtwork(v);
              }}
              trackColor={{ true: colors.accent, false: colors.borderStrong }}
              thumbColor="#FFFFFF"
              accessibilityLabel={t('photo.useAsArtwork')}
            />
          </View>
        ) : null}

        <View style={styles.actions}>
          {phase === 'found' ? <Button label={t('photo.continueWithCode')} onPress={continueWithCode} /> : null}
          {phase === 'notFound' ? (
            <>
              <Button
                label={t('photo.enterManually')}
                icon={Keyboard}
                onPress={() => router.push({ pathname: '/add/form', params: { mode: 'manual', ...imageParam } })}
              />
              {uri ? (
                <Button
                  label={t('photo.continueWithout')}
                  variant="secondary"
                  onPress={() => router.push({ pathname: '/add/form', params: { mode: 'custom', imageUri: uri } })}
                />
              ) : null}
            </>
          ) : null}
          <Button
            label={uri ? t('photo.pickAnother') : t('photo.pick')}
            icon={ImagePlus}
            variant={uri ? 'ghost' : 'primary'}
            onPress={pick}
            disabled={phase === 'detecting'}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 16, paddingTop: 4 },
  preview: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  detecting: { backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', gap: 10 },
  placeholder: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    gap: 14,
  },
  phIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  intro: { maxWidth: 300 },
  result: { padding: 16, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  note: { flexDirection: 'row', gap: 6, paddingHorizontal: 4 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    paddingLeft: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actions: { gap: 10, marginTop: 4 },
});
