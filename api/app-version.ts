/**
 * Remote App Version & Store Update Endpoint
 * ------------------------------------------------------------
 * Queried by LearnyMol mobile apps on startup and from Settings -> Check for Updates.
 * Bump `latestVersion` + `whatsNew` here (and push to main) whenever you publish
 * a new Play Store / App Store / APK release to trigger the slide-up Update Sheet
 * for all existing users!
 */
export default function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, max-age=300');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  res.status(200).json({
    latestVersion: '1.0.5',
    minSupportedVersion: '1.0.0',
    forceUpdate: false,
    title: 'New LearnyMol Update Available',
    whatsNew: [
      'Instant Over-the-Air (OTA) updates without redownloading the APK',
      'Upgraded Community social feed with clickable hashtags, profiles, and safety tools',
      '3D Molly animations, Live Board semantic arrows & timetable notifications',
    ],
    androidStoreUrl: 'https://play.google.com/store/apps/details?id=com.learnymol.app',
    iosStoreUrl: 'https://apps.apple.com/app/learnymol/id0000000000',
    apkFallbackUrl: 'https://github.com/jay312008/Open-public/releases/latest/download/LearnyMol.apk',
  });
}
