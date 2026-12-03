import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useAppState } from '@/features/AppStateContext';
import { colors } from '@/theme';

interface AdaptiveBannerSlotProps {
  /** Hide banner when a detail sheet or modal is open */
  hidden?: boolean;
}

export function AdaptiveBannerSlot({ hidden = false }: AdaptiveBannerSlotProps) {
  const { ads, playback, timer, isSharing, isHaircutActive } = useAppState();
  const [BannerComponent, setBannerComponent] = useState<React.ComponentType<{
    unitId: string;
    size: string;
    requestOptions?: { requestNonPersonalizedAdsOnly?: boolean };
    onAdFailedToLoad?: () => void;
  }> | null>(null);
  const [bannerSize, setBannerSize] = useState<string>('ANCHORED_ADAPTIVE_BANNER');
  const [failed, setFailed] = useState(false);

  const shouldSuppress =
    hidden ||
    ads.adsDisabled ||
    !ads.sdkAvailable ||
    !ads.canRequestAds ||
    !ads.bannerUnitId ||
    playback.isPlaying ||
    timer.status === 'running' ||
    isSharing ||
    isHaircutActive ||
    Platform.OS === 'web' ||
    failed;

  useEffect(() => {
    if (shouldSuppress || BannerComponent) return;
    let mounted = true;
    import('react-native-google-mobile-ads')
      .then((mod) => {
        if (!mounted) return;
        setBannerComponent(() => mod.BannerAd as unknown as typeof BannerComponent);
        setBannerSize(mod.BannerAdSize.ANCHORED_ADAPTIVE_BANNER);
      })
      .catch(() => {
        if (mounted) setFailed(true);
      });
    return () => {
      mounted = false;
    };
  }, [BannerComponent, shouldSuppress]);

  if (shouldSuppress || !BannerComponent) {
    return null;
  }

  return (
    <View style={styles.container}>
      <BannerComponent
        unitId={ads.bannerUnitId}
        size={bannerSize}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 4,
  },
});
