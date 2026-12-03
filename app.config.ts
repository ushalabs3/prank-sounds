import type { ConfigContext, ExpoConfig } from 'expo/config';

const DEFAULT_ANDROID_PACKAGE = 'com.weekendstudio.pranksounds.dev';
const DEFAULT_ADMOB_ANDROID_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
const DEFAULT_ADMOB_IOS_APP_ID = 'ca-app-pub-3940256099942544~1458002511';

export default ({ config }: ConfigContext): ExpoConfig => {
  const androidPackage = process.env.EXPO_PUBLIC_ANDROID_PACKAGE || DEFAULT_ANDROID_PACKAGE;
  const androidAdMobAppId = process.env.ADMOB_ANDROID_APP_ID || DEFAULT_ADMOB_ANDROID_APP_ID;
  const iosAdMobAppId = process.env.ADMOB_IOS_APP_ID || DEFAULT_ADMOB_IOS_APP_ID;

  return {
    ...config,
    name: 'Prank Sounds',
    slug: 'prank-sounds',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    scheme: 'pranksounds',
    userInterfaceStyle: 'light',
    ios: {
      supportsTablet: false,
      bundleIdentifier: androidPackage,
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      package: androidPackage,
      versionCode: 1,
      adaptiveIcon: {
        backgroundColor: '#FAF8F5',
        foregroundImage: './assets/images/android-icon-foreground.png',
        backgroundImage: './assets/images/android-icon-background.png',
        monochromeImage: './assets/images/android-icon-monochrome.png',
      },
      blockedPermissions: [
        'android.permission.RECORD_AUDIO',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.READ_MEDIA_AUDIO',
        'android.permission.POST_NOTIFICATIONS',
      ],
      predictiveBackGestureEnabled: false,
    },
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          backgroundColor: '#FAF8F5',
          image: './assets/images/splash-icon.png',
          imageWidth: 160,
        },
      ],
      [
        'expo-audio',
        {
          microphonePermission: false,
          recordAudioAndroid: false,
          enableBackgroundRecording: false,
          enableBackgroundPlayback: false,
        },
      ],
      'expo-asset',
      'expo-sharing',
      [
        'react-native-google-mobile-ads',
        {
          androidAppId: androidAdMobAppId,
          iosAppId: iosAdMobAppId,
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      adsDisabled: process.env.EXPO_PUBLIC_ADS_DISABLED === 'true',
      releaseChannel: process.env.EXPO_PUBLIC_RELEASE_CHANNEL || 'development',
    },
  };
};
