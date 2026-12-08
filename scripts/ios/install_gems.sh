#!/bin/bash
# Cài gem cho Mac KHÔNG sudo, Ruby 2.6 hệ thống: xcodeproj (setup_xcodeproj.rb) + CocoaPods 1.15.2 (quảng cáo).
# Chạy TRÊN MAC:  bash scripts/ios/install_gems.sh        (chỉ ghi vào ~/.gem/ruby/2.6.0)
#   ONLY_XCODEPROJ=1 bash scripts/ios/install_gems.sh      # chỉ xcodeproj, bỏ CocoaPods
# Dùng:  LANG=en_US.UTF-8 GEM_HOME=~/.gem/ruby/2.6.0 ~/.gem/ruby/2.6.0/bin/pod install
#
# Vì sao ghim tay + --ignore-dependencies: RubyGems 3.0 của Ruby 2.6 không lọc theo required_ruby_version,
# để nó tự giải thì kéo activesupport 7/8, zeitwerk 2.7... (cần Ruby >= 2.7/3.x) rồi hỏng. Danh sách dưới đây
# là bản cuối còn chạy Ruby 2.6 (đã dựng lại 08/12/2026 sau sự cố rsync, mục 8 MAC.md).
# ffi (gem C) build bằng CommandLineTools: SDK trong Xcode thiếu ruby/config.h cho Ruby hệ thống.
set -euo pipefail
GH="$HOME/.gem/ruby/2.6.0"
case "$GH" in /Users/*/.gem/ruby/2.6.0) ;; *) echo "GEM dir la: '$GH'"; exit 1;; esac

XCODEPROJ_GEMS="rexml:3.3.9 CFPropertyList:3.0.6 atomos:0.1.3 claide:1.1.0 colored2:3.1.2 nanaimo:0.3.0 xcodeproj:1.25.1"
POD_GEMS="concurrent-ruby:1.3.4 i18n:1.14.6 minitest:5.15.0 tzinfo:2.0.6 zeitwerk:2.6.18 activesupport:6.1.7.10
public_suffix:4.0.7 addressable:2.8.7 httpclient:2.8.3 algoliasearch:1.27.5 fuzzy_match:2.0.4 nap:1.1.0 netrc:0.11.0
ethon:0.16.0 typhoeus:1.4.1 cocoapods-core:1.15.2 cocoapods-deintegrate:1.0.5 cocoapods-downloader:2.1
cocoapods-plugins:1.0.0 cocoapods-search:1.0.1 cocoapods-trunk:1.6.0 cocoapods-try:1.2.0 escape:0.0.4
fourflusher:2.3.1 gh_inspector:1.1.3 molinillo:0.8.0 ruby-macho:2.5.1 cocoapods:1.15.2"

inst() {  # inst name:version [env...]
    local n="${1%%:*}" v="${1##*:}"
    if GEM_HOME="$GH" gem list -i "^${n}\$" -v "$v" >/dev/null 2>&1; then echo "  co roi $n $v"; return; fi
    echo "  cai $n $v"
    GEM_HOME="$GH" gem install --user-install --no-document --ignore-dependencies "$n" -v "$v" >/dev/null
}

for g in $XCODEPROJ_GEMS; do inst "$g"; done
if [ "${ONLY_XCODEPROJ:-0}" != "1" ]; then
    # ffi trước (gem C), các gem còn lại thuần Ruby.
    if ! GEM_HOME="$GH" gem list -i '^ffi$' -v 1.16.3 >/dev/null 2>&1; then
        echo "  cai ffi 1.16.3 (CommandLineTools)"
        DEVELOPER_DIR=/Library/Developer/CommandLineTools GEM_HOME="$GH" \
            gem install --user-install --no-document --ignore-dependencies ffi -v 1.16.3 >/dev/null
    fi
    for g in $POD_GEMS; do inst "$g"; done
fi

echo "kiem:"
GEM_HOME="$GH" ruby -e 'require "xcodeproj"; puts "  xcodeproj #{Xcodeproj::VERSION}"'
if [ "${ONLY_XCODEPROJ:-0}" != "1" ]; then
    echo "  pod $(LANG=en_US.UTF-8 GEM_HOME="$GH" "$GH/bin/pod" --version)"
fi
