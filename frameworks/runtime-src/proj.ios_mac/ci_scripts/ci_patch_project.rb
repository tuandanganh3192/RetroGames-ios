# encoding: utf-8
# Sua project cho ban build Xcode Cloud (archive -> TestFlight). CHI chay tren may build, khong commit ket qua.
#
# Goi tu hook post_integrate cua Podfile khi `RG_CI_PATCH=1 pod install` (ci_post_clone.sh), sau
# setup_xcodeproj.rb (RG_WITH_ADS=1). Ly do chay trong CocoaPods: Ruby cua `pod` chac chan co gem
# xcodeproj, con Ruby he thong cua Xcode Cloud thi khong chac.
# Chay tay (Mac co gem xcodeproj):  ruby ci_scripts/ci_patch_project.rb
#
# Lam:
#   ClientJS-mobile (Debug + Release):
#     - ky tu dong: DEVELOPMENT_TEAM (CI_TEAM_ID, mac dinh A485RX38HE), CODE_SIGN_STYLE=Automatic
#     - $(inherited) cho OTHER_LDFLAGS / LIBRARY_SEARCH_PATHS / FRAMEWORK_SEARCH_PATHS (target dang de ""
#       -> nuot -ObjC / -framework cua Pods -> link LevelPlay hong; canh bao cua pod install)
#     - khoa XXTEA: OTHER_CFLAGS += -imacros <build/ci-secrets/rg_jsc_key.h> (RgFileUtils.cpp),
#       RG_JSC_KEY_HEADER (pha "Copy game assets" -> pack_assets.py). Phai -imacros, KHONG -include (MAC.md muc 2).
#     - Release: RG_PROTECT_JS=1 (.jsc + XXTEA nhu APK), RG_IOS_BUNDLED_JS (env, mac dinh 1: portal CDN
#       hien la JS Android, chua co nhanh iOS - MAC.md muc 4)
#     - CURRENT_PROJECT_VERSION = CI_BUILD_NUMBER; ENABLE_USER_SCRIPT_SANDBOXING=NO (pha script ghi vao .app)
#     - TARGETED_DEVICE_FAMILY = RG_DEVICE_FAMILY neu dat (vd "1" = chi iPhone)
#   libjscocos2d iOS (cocos2d_js_bindings.xcodeproj): OTHER_CFLAGS += -imacros <header> (ScriptingCore.cpp).
require 'xcodeproj'

module RgCiPatch
  module_function

  def inherit(v)
    a = v.nil? ? [] : (v.is_a?(Array) ? v.dup : v.to_s.split(/\s+/))
    a.reject! { |x| x.nil? || x.empty? }
    a.unshift('$(inherited)') unless a.include?('$(inherited)')
    a
  end

  def add_imacros(v, header)
    a = inherit(v)
    i = a.index('-imacros')
    a.slice!(i, 2) if i # bo header cu (chay lai)
    a + ['-imacros', header]
  end

  def run(root)
    header = File.join(root, 'build', 'ci-secrets', 'rg_jsc_key.h')
    raise "ci_patch_project: thieu #{header} (ci_post_clone.sh phai sinh truoc pod install)" unless File.file?(header)
    raise "ci_patch_project: duong dan co dau cach: #{header}" if header =~ /\s/
    team = ENV['CI_TEAM_ID'].to_s.empty? ? 'A485RX38HE' : ENV['CI_TEAM_ID']
    # 08/12 (anh: sua JS la co ban fix, khong build lai TestFlight): mac dinh 0 = di CDN portals/ios/<bundle id>.
    bundled = ENV['RG_IOS_BUNDLED_JS'].to_s.empty? ? '0' : ENV['RG_IOS_BUNDLED_JS']
    raise "ci_patch_project: RG_IOS_BUNDLED_JS phai 0 hoac 1" unless %w[0 1].include?(bundled)

    proj_path = File.join(root, 'frameworks/runtime-src/proj.ios_mac/ClientJS.xcodeproj')
    proj = Xcodeproj::Project.open(proj_path)
    app = proj.targets.find { |t| t.name == 'ClientJS-mobile' } or raise 'ci_patch_project: thieu target ClientJS-mobile'
    app.build_configurations.each do |c|
      s = c.build_settings
      s['DEVELOPMENT_TEAM'] = team
      s['CODE_SIGN_STYLE'] = 'Automatic'
      s['CODE_SIGN_IDENTITY'] = 'Apple Development'
      %w[PROVISIONING_PROFILE PROVISIONING_PROFILE_SPECIFIER].each { |k| s.delete(k) }
      %w[OTHER_LDFLAGS LIBRARY_SEARCH_PATHS FRAMEWORK_SEARCH_PATHS].each { |k| s[k] = inherit(s[k]) }
      # Build Cloud #2 (Xcode 27): libtool -ljs_static khong con gop SpiderMonkey vao libjscocos2d iOS.a
      # -> ~100 "Undefined symbol: JS_*" luc link app. Link thang libjs_static.a vao app (archive: chi keo
      # member con thieu, ban Mac/Xcode 15 van gop san thi khong keo them -> khong trung).
      js_static = '$(SRCROOT)/../../cocos2d-x/external/spidermonkey/prebuilt/ios/libjs_static.a'
      s['OTHER_LDFLAGS'] << js_static unless s['OTHER_LDFLAGS'].include?(js_static)
      # WebView cocos da chuyen sang WKWebView (ITMS-90809) -> can WebKit.
      s['OTHER_LDFLAGS'] += ['-framework', 'WebKit'] unless s['OTHER_LDFLAGS'].each_cons(2).include?(['-framework', 'WebKit'])
      s['OTHER_CFLAGS'] = add_imacros(s['OTHER_CFLAGS'], header)
      s['RG_JSC_KEY_HEADER'] = header
      s['ENABLE_USER_SCRIPT_SANDBOXING'] = 'NO'
      s['CURRENT_PROJECT_VERSION'] = ENV['CI_BUILD_NUMBER'] unless ENV['CI_BUILD_NUMBER'].to_s.empty?
      # Retro Console: CHI iPhone (ban live 1.0 chi iPhone; them iPad = them anh 13" + reviewer thu iPad) - anh 09/12
      s['TARGETED_DEVICE_FAMILY'] = ENV['RG_DEVICE_FAMILY'].to_s.empty? ? '1' : ENV['RG_DEVICE_FAMILY']
      if c.name == 'Release'
        s['RG_PROTECT_JS'] = '1'
        s['RG_IOS_BUNDLED_JS'] = bundled
      end
      defs = Array(s['GCC_PREPROCESSOR_DEFINITIONS'])
      if ENV['RG_WITH_ADS'] == '1' && defs.any? { |d| d.to_s.start_with?('RG_ADS_DISABLED') }
        raise "ci_patch_project: #{c.name} con RG_ADS_DISABLED du RG_WITH_ADS=1"
      end
    end
    attrs = proj.root_object.attributes
    ta = (attrs['TargetAttributes'] ||= {})
    (ta[app.uuid] ||= {}).merge!('DevelopmentTeam' => team, 'ProvisioningStyle' => 'Automatic')
    src_names = app.source_build_phase.files.map { |bf| bf.file_ref && bf.file_ref.display_name }.compact
    if ENV['RG_WITH_ADS'] == '1'
      %w[AdsIOS.mm RGEmulatorAds.mm].each do |n|
        raise "ci_patch_project: #{n} chua vao target (setup_xcodeproj.rb RG_WITH_ADS=1?)" unless src_names.include?(n)
      end
    end
    proj.save

    jsb_path = File.join(root, 'frameworks/cocos2d-x/cocos/scripting/js-bindings/proj.ios_mac/cocos2d_js_bindings.xcodeproj')
    jsb = Xcodeproj::Project.open(jsb_path)
    jt = jsb.targets.find { |t| t.name == 'libjscocos2d iOS' } or raise 'ci_patch_project: thieu target libjscocos2d iOS'
    jt.build_configurations.each do |c|
      c.build_settings['OTHER_CFLAGS'] = add_imacros(c.build_settings['OTHER_CFLAGS'], header)
      c.build_settings['STRIP_INSTALLED_PRODUCT'] = 'NO' # thu vien tinh, khong strip khi archive
    end
    jsb.save

    puts "[rg-ci] ci_patch_project: team #{team}, ky Automatic, BUNDLED_JS(Release)=#{bundled}, " \
         "build #{ENV['CI_BUILD_NUMBER'] || '-'}, ads=#{ENV['RG_WITH_ADS'] == '1'}, khoa -imacros (app + libjscocos2d iOS)"
  end
end

RgCiPatch.run(File.expand_path('../../../..', __dir__))
