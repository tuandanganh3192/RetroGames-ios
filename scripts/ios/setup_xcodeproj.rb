# Hồi sinh target ClientJS-mobile (ClientJS.xcodeproj, template cocos2d-x 3.x 2017) cho Xcode 15+.
# Chạy trên Mac (cần gem xcodeproj: `gem install --user-install xcodeproj`):
#   ruby scripts/ios/setup_xcodeproj.rb
# Chạy lại nhiều lần được (không thêm trùng). Sửa project.pbxproj tại chỗ; theo quy trình 2 máy,
# diff kết quả kéo về Windows (ios-wt) rồi commit ở đó.
#
# Quảng cáo: AdsIOS.mm + RGEmulatorAds.mm có trong nhóm "ios" nhưng KHÔNG thuộc target khi chưa
# có CocoaPods (LevelPlay). Đặt RG_WITH_ADS=1 để đưa hai file đó vào target (sau `pod install`).

require 'xcodeproj'

ROOT = File.expand_path('../..', __dir__)
PROJ = File.join(ROOT, 'frameworks/runtime-src/proj.ios_mac/ClientJS.xcodeproj')
WITH_ADS = ENV['RG_WITH_ADS'] == '1'
# Ban LITE (nhanh ios-lite-no-games, 09/12/2026): co quang cao + Premium, KHONG thong bao giu chan / analytics native.
LITE_DROP = %w[RetentionIOS.h RetentionIOS.mm NativeAnalyticsIOS.h NativeAnalyticsIOS.mm]

project = Xcodeproj::Project.open(PROJ)
target = project.targets.find { |t| t.name == 'ClientJS-mobile' } or abort 'thieu target ClientJS-mobile'
main = project.main_group

def find_or_ref(group, path)
  group.files.find { |f| f.path == path } || group.new_reference(path)
end

def add_src(target, ref, arc)
  bf = target.source_build_phase.files.find { |b| b.file_ref == ref } ||
       target.source_build_phase.add_file_reference(ref, true)
  bf.settings = arc ? { 'COMPILER_FLAGS' => '-fobjc-arc' } : nil
  bf
end

def drop_src(target, ref)
  bf = target.source_build_phase.files.find { |b| b.file_ref == ref }
  target.source_build_phase.remove_build_file(bf) if bf
end

# ---- Classes (dùng chung với Android) -------------------------------------------------------
classes = main.children.find { |g| g.display_name == 'Classes' } or abort 'thieu nhom Classes'
%w[BootCdn BootSplash CdnNative RgFileUtils].each do |n|
  find_or_ref(classes, "#{n}.h")
  add_src(target, find_or_ref(classes, "#{n}.cpp"), false)
end

# xxtea: RgFileUtils.cpp (app) + ScriptingCore.cpp (libjscocos2d) cùng gọi xxtea_decrypt, mà hai
# xcodeproj của engine không có xxtea.cpp (bản Android lấy từ js-bindings/proj.android/Android.mk).
xx = main.children.find { |g| g.display_name == 'xxtea' } ||
     main.new_group('xxtea', '../../cocos2d-x/external/xxtea')
find_or_ref(xx, 'xxtea.h')
add_src(target, find_or_ref(xx, 'xxtea.cpp'), false)

# ---- ios/ (nhóm không có path -> đường dẫn tính từ proj.ios_mac) ----------------------------
ios = main.children.find { |g| g.display_name == 'ios' } or abort 'thieu nhom ios'
find_or_ref(ios, 'ios/NativeUtilsIOS.h')
add_src(target, find_or_ref(ios, 'ios/NativeUtilsIOS.mm'), false) # viết cho cả ARC lẫn MRC
# LITE: go tham chieu file da xoa (thong bao giu chan, analytics native) khoi moi target + nhom.
project.files.select { |f| LITE_DROP.include?(File.basename(f.path.to_s)) }.each do |f|
  project.targets.each do |t|
    t.build_phases.each { |ph| ph.files.select { |bf| bf.file_ref == f }.each { |bf| ph.remove_build_file(bf) } }
  end
  f.remove_from_project
end
find_or_ref(ios, 'ios/AdsIOS.h')
ads_refs = [find_or_ref(ios, 'ios/AdsIOS.mm'), find_or_ref(ios, 'ios/RGEmulatorAds.mm')]
ads_refs.each { |r| WITH_ADS ? add_src(target, r, true) : drop_src(target, r) }

privacy = find_or_ref(ios, 'ios/PrivacyInfo.xcprivacy')
target.resources_build_phase.add_file_reference(privacy, true)

# cdn-parts.json (gốc repo): CdnUpdater.js đọc để biết game casual nào tải từ cdn/games/<Tên>/.
# Thiếu thì "khong thay cdn-parts.json, tat cap nhat dong" -> chạm ô game casual không mở được.
# Từ 08/12 file này (cùng main.js, project.json, config.json, cdn-seed/, src/, res/, script/) do pha
# "Copy game assets" bên dưới chép — giữ tham chiếu trong nhóm để còn thấy trong Xcode.
resg = main.children.find { |g| g.display_name == 'Resources' } or abort 'thieu nhom Resources'
find_or_ref(resg, '../../../cdn-parts.json')

# ---- JS + tài nguyên: đóng gói như APK (scripts/ios/pack_assets.py) ----------------------------
# Trước: tham chiếu thư mục src/ res/ script/ + main.js project.json cdn-parts.json trong Copy Bundle
# Resources -> chép thô CẢ res/ (354 MB, kể cả 71 game cloud mà APK loại) -> gói 427 MB.
# Nay: bỏ khỏi Copy Bundle Resources, pha Run Script gọi pack_assets.py: loại game cloud như build.gradle,
# Release (RG_PROTECT_JS=1) biên dịch .jsc + XXTEA (+ rgpack nếu bundle id trong PACKED_APPS).
PACKED_BY_SCRIPT = %w[src res script main.js project.json cdn-parts.json]
target.resources_build_phase.files.dup.each do |bf|
  ref = bf.file_ref
  next unless ref && PACKED_BY_SCRIPT.include?(ref.display_name)
  target.resources_build_phase.remove_build_file(bf)
end
PACK_NAME = 'Copy game assets (scripts/ios/pack_assets.py)'
pack = target.shell_script_build_phases.find { |p| p.name == PACK_NAME } ||
       target.new_shell_script_build_phase(PACK_NAME)
pack.shell_path = '/bin/sh'
pack.always_out_of_date = '1' if pack.respond_to?(:always_out_of_date=)
pack.shell_script = <<~'SH'
  # Dong goi JS + tai nguyen nhu APK (build.gradle mergeAssets). Release: .jsc + XXTEA; Debug: JS tho.
  # Khoa XXTEA doc tu ~/rg-ios/secrets/rg_jsc_key.h (RG_JSC_KEY_HEADER de doi), khong qua dong lenh.
  set -e
  ROOT="${SRCROOT}/../../.."
  set -- --out "${TARGET_BUILD_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}" --stage "${DERIVED_FILE_DIR}/rg-assets"
  if [ "${RG_PROTECT_JS:-0}" = "1" ]; then
    set -- "$@" --protect --app "${PRODUCT_BUNDLE_IDENTIFIER}"
    if [ -n "${RG_JSC_KEY_HEADER}" ]; then set -- "$@" --key-header "${RG_JSC_KEY_HEADER}"; fi
    if [ "${RG_FORCE_RGPACK:-0}" = "1" ]; then set -- "$@" --force-rgpack; fi
  fi
  /usr/bin/python3 "$ROOT/scripts/ios/pack_assets.py" "$@"
SH
# Ngay sau Copy Bundle Resources.
phases = target.build_phases
phases.delete(pack)
phases.insert(phases.index(target.resources_build_phase) + 1, pack)

# ---- ios/premium: gói Premium (IAP StoreKit 2, 07/12/2026) ---------------------------------------
# RGPremiumStore.swift (StoreKit 2 chỉ có API Swift) + RGPremium.mm (mặt ObjC, import header Swift sinh
# tự động RGSwift.h). Premium.storekit: cấu hình StoreKit cho Simulator (không thuộc target app; test
# bundle chép vào để SKTestSession đọc; chạy bằng tay trong Xcode: Edit Scheme > Run > Options > StoreKit
# Configuration = Premium.storekit).
prem = ios.children.find { |g| g.display_name == 'premium' } || ios.new_group('premium', 'ios/premium')
find_or_ref(prem, 'RGPremium.h')
add_src(target, find_or_ref(prem, 'RGPremium.mm'), true)
swift_ref = find_or_ref(prem, 'RGPremiumStore.swift')
target.source_build_phase.files.find { |b| b.file_ref == swift_ref } ||
  target.source_build_phase.add_file_reference(swift_ref, true)
storekit_ref = find_or_ref(prem, 'Premium.storekit')
storekit_ref.last_known_file_type = 'text'
prem_tests = prem.children.find { |g| g.display_name == 'tests' } || prem.new_group('tests', 'tests')
# Test viết Swift (hàm async chạy ngoài luồng chính; bản ObjC .m cũ chờ trên luồng chính làm StoreKit treo) -> bỏ ref .m.
prem_tests.files.select { |f| f.path == 'RGPremiumTests.m' }.each do |f|
  project.targets.each { |t| t.source_build_phase.files.select { |bf| bf.file_ref == f }.each { |bf| t.source_build_phase.remove_build_file(bf) } }
  f.remove_from_project
end
test_src_ref = find_or_ref(prem_tests, 'RGPremiumTests.swift')

# ---- ios/emulator (P3) ------------------------------------------------------------------------
emu = ios.children.find { |g| g.display_name == 'emulator' } || ios.new_group('emulator', 'ios/emulator')
emu_dir = File.join(File.dirname(PROJ), 'ios/emulator')
Dir.children(emu_dir).sort.each do |f|
  next unless f =~ /\.(h|m|mm)\z/
  ref = find_or_ref(emu, f)
  add_src(target, ref, true) if f =~ /\.(m|mm)\z/
end
# Skin tay cầm mới (RGPadView): kit_*.png + pad.json + font -> <app>/rgpad/ (folder reference).
# Bỏ tham chiếu bộ Nostalgia cũ (rgpad_nes, RGNesPadView) nếu còn.
emu.files.select { |f| %w[pad/rgpad_nes RGNesPadView.h RGNesPadView.m].include?(f.path) }.each do |f|
  target.resources_build_phase.files.select { |bf| bf.file_ref == f }.each { |bf| target.resources_build_phase.remove_build_file(bf) }
  target.source_build_phase.files.select { |bf| bf.file_ref == f }.each { |bf| target.source_build_phase.remove_build_file(bf) }
  f.remove_from_project
end
padref = emu.files.find { |f| f.path == 'pad/rgpad' } || emu.new_reference('pad/rgpad')
padref.last_known_file_type = 'folder'
target.resources_build_phase.add_file_reference(padref, true)

# Free Games (Thư viện iOS 08/12): ios/emulator/freegames/ (freegames.json + <id>/{rom, cover.png, LICENSE.txt})
# -> <app>/freegames/ (folder reference, giữ nguyên cây thư mục).
fgref = emu.files.find { |f| f.path == 'freegames' } || emu.new_reference('freegames')
fgref.last_known_file_type = 'folder'
target.resources_build_phase.files.find { |b| b.file_ref == fgref } ||
  target.resources_build_phase.add_file_reference(fgref, true)

core = emu.children.find { |g| g.display_name == 'core' } || emu.new_group('core', 'core')
Dir.children(File.join(emu_dir, 'core')).sort.each do |f|
  next unless f =~ /\.(h|c)\z/ # bỏ core/test/
  ref = find_or_ref(core, f)
  add_src(target, ref, false) if f.end_with?('.c')
end

# ---- ios/library (Thư viện iOS 08/12): RGLibrary (chỉ mục + nhập ROM), RGWifiServer (Wi-Fi Transfer) ----------------
libg = ios.children.find { |g| g.display_name == 'library' } || ios.new_group('library', 'ios/library')
lib_dir = File.join(File.dirname(PROJ), 'ios/library')
Dir.children(lib_dir).sort.each do |f|
  next unless f =~ /\.(h|m|mm)\z/
  ref = find_or_ref(libg, f)
  add_src(target, ref, true) if f =~ /\.(m|mm)\z/
end

# ---- Core libretro (P3): nhúng nếu đã build bằng scripts/ios/build_cores.sh (build/ios-cores/fw, ngoài git).
# Chưa build thì bỏ qua -> isSystemAvailable = NO -> portal ẩn tab hệ máy, app vẫn build được.
EMBED_NAME = 'Embed libretro cores (build/ios-cores)'
embed = target.shell_script_build_phases.find { |p| p.name == EMBED_NAME } ||
        target.new_shell_script_build_phase(EMBED_NAME)
embed.shell_path = '/bin/sh'
embed.always_out_of_date = '1' if embed.respond_to?(:always_out_of_date=)
embed.shell_script = <<~'SH'
  # Nhung <core>.framework (lat sim/device theo PLATFORM_NAME) tu build/ios-cores/fw/<core>/<kind>/.
  ROOT="${SRCROOT}/../../.."
  KIND=device; [ "${PLATFORM_NAME}" = "iphonesimulator" ] && KIND=sim
  DEST="${TARGET_BUILD_DIR}/${FRAMEWORKS_FOLDER_PATH}"
  # Luat sau su co 08/12 (rsync --delete vao /): dich tinh dong phai khac rong va dung la <...>.app/Frameworks.
  case "$DEST" in /*/*.app/Frameworks) ;; *) echo "error: DEST sai: '$DEST'"; exit 1;; esac
  for fw in "$ROOT"/build/ios-cores/fw/*/"$KIND"/*.framework; do
    [ -d "$fw" ] || continue
    mkdir -p "$DEST"
    rsync -a --delete "$fw" "$DEST/"
    if [ -n "${EXPANDED_CODE_SIGN_IDENTITY}" ] && [ "${CODE_SIGNING_ALLOWED}" != "NO" ]; then
      codesign --force --sign "${EXPANDED_CODE_SIGN_IDENTITY}" --timestamp=none "$DEST/$(basename "$fw")"
    fi
    echo "embed core: $(basename "$fw") ($KIND)"
  done
SH

# ---- Frameworks: bỏ tham chiếu kiểu cũ (iPhoneOS.sdk qua DEVELOPER_DIR, *.dylib không còn trong SDK) ----
phase = target.frameworks_build_phase
phase.files.dup.each do |bf|
  ref = bf.file_ref
  next unless ref
  if ref.source_tree == 'DEVELOPER_DIR' || ref.path.to_s.end_with?('.dylib')
    phase.remove_build_file(bf)
  end
end
have = phase.files.map { |bf| bf.file_ref && File.basename(bf.file_ref.path.to_s) }.compact
fw = %w[
  CoreText GameController Security MediaPlayer CoreMotion QuartzCore OpenGLES OpenAL AudioToolbox
  AVFoundation UIKit Foundation CoreGraphics Network StoreKit Metal MetalKit
].reject { |n| have.include?("#{n}.framework") }
target.add_system_frameworks(fw) unless fw.empty?
# LITE: bo UserNotifications (thong bao giu chan).
phase.files.dup.each do |bf|
  phase.remove_build_file(bf) if bf.file_ref && File.basename(bf.file_ref.path.to_s) == 'UserNotifications.framework'
end
project.files.select { |f| File.basename(f.path.to_s) == 'UserNotifications.framework' }.each(&:remove_from_project)
# PhotosUI (PHPicker, iOS 14+) link YẾU: app chạy từ iOS 13 (RGLibrary dùng UIImagePickerController ở iOS 13).
unless have.include?('PhotosUI.framework')
  target.add_system_frameworks(['PhotosUI'])
end
phase.files.each do |bf|
  next unless bf.file_ref && File.basename(bf.file_ref.path.to_s) == 'PhotosUI.framework'
  bf.settings = { 'ATTRIBUTES' => ['Weak'] }
end
libs = %w[z sqlite3 iconv].reject { |n| have.include?("lib#{n}.tbd") }
target.add_system_libraries_tbd(libs) unless libs.empty?

# ---- Build settings (cả Debug lẫn Release) ---------------------------------------------------
target.build_configurations.each do |c|
  s = c.build_settings
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '15.0'
  s.delete('VALID_ARCHS')
  s['PRODUCT_BUNDLE_IDENTIFIER'] = 'nes.snes.gba.fcemulator.classic.ios'   # LITE: ban phat hanh (anh 09/12)
  s['CLANG_CXX_LANGUAGE_STANDARD'] = 'gnu++14'
  s['GCC_C_LANGUAGE_STANDARD'] = 'gnu11' # rg_audio/rg_input cần <stdatomic.h>
  s['HEADER_SEARCH_PATHS'] = ['$(inherited)', '$(SRCROOT)/ios', '$(SRCROOT)/../Classes']
  defs = ['$(inherited)', 'RG_IOS_BUNDLED_JS=$(RG_IOS_BUNDLED_JS)']
  defs << 'RG_ADS_DISABLED=1' unless WITH_ADS
  s['GCC_PREPROCESSOR_DEFINITIONS'] = defs
  # 1 = BootCdn bo qua CDN, chay src/res trong goi (portal CDN hien la JS Android). Doi tren dong lenh:
  # xcodebuild ... RG_IOS_BUNDLED_JS=0
  s['RG_IOS_BUNDLED_JS'] = '1'   # LITE: luon chay JS trong goi (BootCdn tren iOS bo qua CDN)
  # 1 = pack_assets.py bien dich .jsc + ma hoa (nhu APK release); Debug giu JS tho nhu APK debug.
  s['RG_PROTECT_JS'] = c.name == 'Debug' ? '0' : '1'
  # Swift (Premium): header ObjC sinh tự động tên cố định; runtime Swift của hệ điều hành (iOS 13+).
  s['SWIFT_VERSION'] = '5.0'
  s['SWIFT_OBJC_INTERFACE_HEADER_NAME'] = 'RGSwift.h'
  s['CLANG_ENABLE_MODULES'] = 'YES'
  s['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '/usr/lib/swift', '@executable_path/Frameworks']
  s['SWIFT_OPTIMIZATION_LEVEL'] = c.name == 'Debug' ? '-Onone' : '-O'
end

# ---- Test Premium (XCTest + StoreKitTest, chạy trong app) -------------------------------------
# scripts/ios/test_premium.sh -> xcodebuild test -scheme ClientJS-premium-tests (cấu hình Release như build_sim).
TESTS_NAME = 'ClientJSPremiumTests'
tests = project.targets.find { |t| t.name == TESTS_NAME } ||
        project.new_target(:unit_test_bundle, TESTS_NAME, :ios, '17.0', nil, :objc)
tests.source_build_phase.files.find { |b| b.file_ref == test_src_ref } ||
  tests.source_build_phase.add_file_reference(test_src_ref, true)
tests.resources_build_phase.files.find { |b| b.file_ref == storekit_ref } ||
  tests.resources_build_phase.add_file_reference(storekit_ref, true)
tests.add_dependency(target) unless tests.dependencies.any? { |d| d.target == target }
have_t = tests.frameworks_build_phase.files.map { |bf| bf.file_ref && File.basename(bf.file_ref.path.to_s) }.compact
unless have_t.include?('StoreKitTest.framework')
  skt = project.frameworks_group.files.find { |f| f.path.to_s.end_with?('StoreKitTest.framework') } ||
        project.frameworks_group.new_reference('$(PLATFORM_DIR)/Developer/Library/Frameworks/StoreKitTest.framework')
  skt.source_tree = '<absolute>' if skt.respond_to?(:source_tree=)
  skt.path = '$(PLATFORM_DIR)/Developer/Library/Frameworks/StoreKitTest.framework'
  tests.frameworks_build_phase.add_file_reference(skt, true)
end
tests.build_configurations.each do |c|
  s = c.build_settings
  s['TEST_HOST'] = '$(BUILT_PRODUCTS_DIR)/ClientJS-mobile.app/ClientJS-mobile'
  s['BUNDLE_LOADER'] = '$(TEST_HOST)'
  s['PRODUCT_BUNDLE_IDENTIFIER'] = 'com.app.test.portrait.premiumtests'
  s['GENERATE_INFOPLIST_FILE'] = 'YES'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '17.0'
  s['CLANG_ENABLE_OBJC_ARC'] = 'YES'
  s['CLANG_ENABLE_MODULES'] = 'YES'
  s['FRAMEWORK_SEARCH_PATHS'] = ['$(inherited)', '$(PLATFORM_DIR)/Developer/Library/Frameworks']
  s['CODE_SIGNING_ALLOWED'] = 'NO'
  s['SWIFT_VERSION'] = '5.0'
end

# Scheme dùng chung: có một scheme shared thì Xcode thôi tự sinh scheme -> lưu luôn scheme app.
app_scheme = Xcodeproj::XCScheme.new
app_scheme.add_build_target(target)
app_scheme.set_launch_target(target)
app_scheme.launch_action.build_configuration = 'Release'
app_scheme.save_as(PROJ, 'ClientJS-mobile', true)
test_scheme = Xcodeproj::XCScheme.new
test_scheme.add_build_target(target)
test_scheme.add_test_target(tests)
test_scheme.set_launch_target(target)
test_scheme.test_action.build_configuration = 'Release'
test_scheme.launch_action.build_configuration = 'Release'
test_scheme.save_as(PROJ, 'ClientJS-premium-tests', true)

project.save
puts "OK: #{target.source_build_phase.files.size} file nguon, #{phase.files.size} framework/lib, ads=#{WITH_ADS}"
