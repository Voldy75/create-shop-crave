/**
 * Applies everything `npx cap add` leaves out to the generated ios/ and
 * android/ projects, which are git-ignored and get regenerated. Run it after
 * `cap add`, then run `npx cap sync`. Safe to run again.
 *
 *   npm run native:setup
 *
 * Needs the two Firebase app config files (Firebase console → Project settings
 * → Your apps) in ./Firebase, or in the folder named by FIREBASE_DIR. The
 * service-account key does NOT belong there: it lives in Vercel only.
 */

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const APP_ID = "com.cravecreate.app";
const FIREBASE = process.env.FIREBASE_DIR || "Firebase";
const OLD_ADDRESS = "create-shop-crave-mobile.vercel.app";

const fail = (message) => {
  console.error(`✗ ${message}`);
  process.exit(1);
};

/** Change a file once. `done` is text that is only there after the change. */
function patch(file, done, anchor, replacement) {
  const text = readFileSync(file, "utf8");
  if (text.includes(done)) return;
  if (!text.includes(anchor)) fail(`${file}: expected to find ${JSON.stringify(anchor)}. Capacitor's template has changed, so update this script.`);
  writeFileSync(file, text.replace(anchor, () => replacement));
}

/** Copy a Firebase file in, after checking it is for this app. */
function firebaseFile(name, to) {
  const from = join(FIREBASE, name);
  if (!existsSync(from)) fail(`${from} is missing. Download it from the Firebase console, or set FIREBASE_DIR.`);
  if (!readFileSync(from, "utf8").includes(APP_ID)) fail(`${from} is not for ${APP_ID}.`);
  copyFileSync(from, to);
}

/** The address this build will load, as `cap` wrote it into the project. */
function addressIn(file) {
  const url = JSON.parse(readFileSync(file, "utf8")).server?.url ?? "";
  if (url.includes(OLD_ADDRESS)) console.warn(`! This build loads ${url}, the OLD app. Set CAP_PROD_URL before a store build (MOBILE_SETUP.md, item 1).`);
  else console.log(`  loads ${url}`);
  return url;
}

function ios() {
  const app = "ios/App/App";
  const plist = `${app}/Info.plist`;
  const project = "ios/App/App.xcodeproj/project.pbxproj";
  const podfile = "ios/App/Podfile";
  const delegate = `${app}/AppDelegate.swift`;

  firebaseFile("GoogleService-Info.plist", `${app}/GoogleService-Info.plist`);

  const set = (key, type, value) => execFileSync("plutil", ["-replace", key, type, value, plist]);
  set("NSCameraUsageDescription", "-string", "Take a photo of your food so Bo can estimate the meal.");
  set("NSPhotoLibraryUsageDescription", "-string", "Choose a food photo so Bo can estimate the meal.");
  set("NSLocationWhenInUseUsageDescription", "-string", "Find restaurants and stores near you.");
  // Sign-in comes back to the app through this scheme (lib/native-auth.ts).
  set("CFBundleURLTypes", "-json", JSON.stringify([{ CFBundleURLName: APP_ID, CFBundleURLSchemes: [APP_ID] }]));
  if (addressIn(`${app}/capacitor.config.json`).startsWith("http://")) {
    set("NSAppTransportSecurity", "-json", JSON.stringify({ NSAllowsLocalNetworking: true })); // local dev server only
  }

  // Xcode switches this to "production" itself when it signs for TestFlight or the store.
  writeFileSync(
    `${app}/App.entitlements`,
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>aps-environment</key>
	<string>development</string>
</dict>
</plist>
`,
  );

  // Xcode 27 refuses iOS 14, and Firebase 12 needs 15.
  const before = readFileSync(project, "utf8").replaceAll("IPHONEOS_DEPLOYMENT_TARGET = 14.0;", "IPHONEOS_DEPLOYMENT_TARGET = 15.0;");
  const plistLine = "INFOPLIST_FILE = App/Info.plist;";
  if (!before.includes(plistLine)) fail(`${project}: expected to find ${plistLine}`);
  writeFileSync(
    project,
    before.includes("CODE_SIGN_ENTITLEMENTS") ? before : before.replaceAll(plistLine, `CODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n\t\t\t\t${plistLine}`),
  );
  const fileId = "FB0000000000000000000001";
  const buildId = "FB0000000000000000000002";
  const name = "GoogleService-Info.plist";
  patch(project, `${buildId} /* ${name} in Resources */ = {`, "/* End PBXBuildFile section */", `\t\t${buildId} /* ${name} in Resources */ = {isa = PBXBuildFile; fileRef = ${fileId} /* ${name} */; };\n/* End PBXBuildFile section */`);
  patch(project, `${fileId} /* ${name} */ = {`, "/* End PBXFileReference section */", `\t\t${fileId} /* ${name} */ = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = "${name}"; sourceTree = "<group>"; };\n/* End PBXFileReference section */`);
  patch(project, `\t${fileId} /* ${name} */,`, "\t\t\t\t504EC3131FED79650016851F /* Info.plist */,", `\t\t\t\t504EC3131FED79650016851F /* Info.plist */,\n\t\t\t\t${fileId} /* ${name} */,`);
  patch(project, `\t${buildId} /* ${name} in Resources */,`, "\t\t\t\t50B271D11FEDC1A000F3C39B /* public in Resources */,", `\t\t\t\t50B271D11FEDC1A000F3C39B /* public in Resources */,\n\t\t\t\t${buildId} /* ${name} in Resources */,`);

  patch(podfile, "platform :ios, '15.0'", "platform :ios, '14.0'", "platform :ios, '15.0'");
  patch(podfile, "FirebaseMessaging", "  # Add your Pods here", "  pod 'FirebaseMessaging', '~> 12.0'");
  patch(
    podfile,
    "= '15.0'",
    "  assertDeploymentTarget(installer)",
    `  assertDeploymentTarget(installer)
  installer.pods_project.targets.each do |target|
    target.build_configurations.each do |config|
      config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.0' if config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'].to_f < 15.0
    end
  end`,
  );

  // The server sends through Firebase, so the app must register a Firebase
  // token. By default iOS hands the push plugin Apple's own token instead.
  patch(delegate, "import FirebaseMessaging", "import Capacitor\n", "import Capacitor\nimport FirebaseCore\nimport FirebaseMessaging\n");
  patch(delegate, "FirebaseApp.configure()", "        // Override point for customization after application launch.\n", "        FirebaseApp.configure()\n");
  patch(
    delegate,
    "didRegisterForRemoteNotificationsWithDeviceToken",
    "    func applicationWillResignActive(",
    `    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Messaging.messaging().apnsToken = deviceToken
        Messaging.messaging().token { token, error in
            if let token = token {
                NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: token)
            } else if let error = error {
                NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
            }
        }
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }

    func applicationWillResignActive(`,
  );
}

function android() {
  const manifest = "android/app/src/main/AndroidManifest.xml";

  firebaseFile("google-services.json", "android/app/google-services.json");

  patch(
    manifest,
    "android.permission.CAMERA",
    '    <uses-permission android:name="android.permission.INTERNET" />\n',
    `    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.location.gps" android:required="false" />
`,
  );
  // Sign-in comes back to the app through this scheme (lib/native-auth.ts).
  patch(
    manifest,
    `android:scheme="${APP_ID}"`,
    "            </intent-filter>\n",
    `            </intent-filter>

            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="${APP_ID}" />
            </intent-filter>
`,
  );
  if (addressIn("android/app/src/main/assets/capacitor.config.json").startsWith("http://")) {
    patch(manifest, "usesCleartextTraffic", "    <application\n", '    <application\n        android:usesCleartextTraffic="true"\n'); // local dev server only
  }

  // Edge-to-edge (capacitor.config.ts) leaves the system bars over the window
  // background, which follows the phone's light/dark setting: match the icons to it.
  const styles = "android/app/src/main/res/values/styles.xml";
  const barItems = (light) =>
    `        <item name="android:windowLightStatusBar">${light}</item>\n        <item name="android:windowLightNavigationBar">${light}</item>\n`;
  patch(styles, "windowLightStatusBar", '        <item name="android:background">@null</item>\n', '        <item name="android:background">@null</item>\n' + barItems(true));
  mkdirSync("android/app/src/main/res/values-night", { recursive: true });
  writeFileSync(
    "android/app/src/main/res/values-night/styles.xml",
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
${barItems(false)}    </style>
</resources>
`,
  );

  // Play requires 36 for new apps; Capacitor 7 generates 35.
  patch("android/variables.gradle", "targetSdkVersion = 36", "targetSdkVersion = 35", "targetSdkVersion = 36");
  patch("android/variables.gradle", "compileSdkVersion = 36", "compileSdkVersion = 35", "compileSdkVersion = 36");
}

const platforms = [["ios", ios], ["android", android]].filter(([dir]) => existsSync(dir));
if (platforms.length === 0) fail("No ios/ or android/ folder here. Run `npx cap add ios` and `npx cap add android` first.");
for (const [dir, run] of platforms) {
  run();
  console.log(`✓ ${dir} is set up`);
}
console.log("Next: npx cap sync");
