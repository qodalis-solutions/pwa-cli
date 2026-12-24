// Writes package.json's version into the iOS project, like android/app/build.gradle does for Android:
//   MARKETING_VERSION        = version                    (1.2.0)
//   CURRENT_PROJECT_VERSION  = derived build number       (1.2.3 -> 10203), or IOS_BUILD_NUMBER
// TestFlight needs every upload of a version to have a higher build number: CI will pass IOS_BUILD_NUMBER.
// Run by `npm run ios:sync`; safe to run again.
import { readFile, writeFile } from 'node:fs/promises';

const PBXPROJ = 'ios/App/App.xcodeproj/project.pbxproj';
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const [major, minor, patch] = version.split(/[.-]/).slice(0, 3).map(Number);
const build = process.env.IOS_BUILD_NUMBER ?? String(major * 10000 + minor * 100 + patch);

let project = await readFile(PBXPROJ, 'utf8');
project = project
  .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${version};`)
  .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${build};`);
await writeFile(PBXPROJ, project);
console.log(`iOS version ${version} (${build})`);
