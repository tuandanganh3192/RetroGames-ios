// RGPremiumStore — gói Premium (bỏ quảng cáo) trên iOS bằng StoreKit 2. Nhánh ios, 07/12/2026.
//
// Anh chốt: 1 subscription group "Premium", 3 gói tự gia hạn weekly / monthly / yearly; dùng thử 3 ngày
// CHỈ gói năm (introductory offer cấu hình trên App Store Connect / file .storekit, code chỉ đọc).
// Premium bỏ interstitial + banner; rewarded (người chơi tự bấm xem) giữ nguyên.
//
// Mã sản phẩm = <tiền tố><gói>, gói ∈ weekly | monthly | yearly. Tiền tố (không cứng trong code):
//   1. setProductPrefix: (JS / ObjC gọi, ví dụ từ remote config), nếu có;
//   2. khoá Info.plist RGPremiumProductPrefix;
//   3. mặc định "<bundle id>.premium." (bản test com.app.test.portrait -> com.app.test.portrait.premium.yearly).
//
// Quyền Premium = Transaction.currentEntitlements (đã xác minh, không bị thu hồi / hoàn tiền) có một
// gói trong 3 mã trên. currentEntitlements đã gồm cả gói trong grace period (trả lỗi thẻ nhưng Apple
// còn cho hưởng); billing retry KHÔNG kèm grace thì không còn quyền. Thêm một lớp dò trạng thái nhóm
// (Product.SubscriptionInfo.status) để bắt grace period nếu currentEntitlements chưa kịp có.
// Tính lại: lúc mở app, mỗi lần về tiền cảnh, mỗi Transaction.updates, sau mua / restore.
// Kết quả cất UserDefaults để lần mở sau (kể cả offline) biết ngay, không chớp quảng cáo trước khi
// StoreKit trả lời.
//
// public: header ObjC sinh tự động (RGSwift.h) chỉ chứa khai báo public. Lớp này chỉ được gọi qua RGPremium (ObjC, RGPremium.h). Kết quả async trả về chuỗi JSON (cầu JS
// và test đọc thẳng). iOS < 15 (không có StoreKit 2): isSupported = NO, mọi thao tác trả "unavailable".

import Foundation
import StoreKit
import UIKit

@objc(RGPremiumStore)
public final class RGPremiumStore: NSObject {

    @objc public static let changedNotification = "RGPremiumChanged"
    static let plans = ["weekly", "monthly", "yearly"]

    private static let kActive = "rg.premium.active"
    private static let kProduct = "rg.premium.productId"
    private static let kExpires = "rg.premium.expiresMs"
    private static let kGrace = "rg.premium.inGrace"
    private static let kTrial = "rg.premium.isTrial"
    private static let kWillRenew = "rg.premium.willRenew"

    // Trạng thái chỉ đọc / ghi trên luồng chính (cocos chạy trên luồng chính của iOS).
    private static var active = UserDefaults.standard.bool(forKey: kActive)
    private static var productId = UserDefaults.standard.string(forKey: kProduct) ?? ""
    private static var expiresMs = UserDefaults.standard.double(forKey: kExpires)
    private static var inGrace = UserDefaults.standard.bool(forKey: kGrace)
    private static var isTrial = UserDefaults.standard.bool(forKey: kTrial)
    private static var willRenew = UserDefaults.standard.object(forKey: kWillRenew) as? Bool ?? true
    private static var checkedThisSession = false
    private static var prefixOverride: String?
    private static var started = false
    private static var updatesTask: Task<Void, Never>?
    private static var refreshSerial = 0

    static func plog(_ s: String) { NSLog("RGPremium: %@", s) }

    // ── cấu hình ─────────────────────────────────────────────────────────────

    @objc public static func isSupported() -> Bool {
        if #available(iOS 15.0, *) { return true }
        return false
    }

    @objc public static func setProductPrefix(_ prefix: String?) {
        let p = (prefix ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        prefixOverride = p.isEmpty ? nil : p
        plog("tien to ma san pham = \(productPrefix())")
    }

    @objc public static func productPrefix() -> String {
        if let p = prefixOverride { return p }
        if let p = Bundle.main.object(forInfoDictionaryKey: "RGPremiumProductPrefix") as? String, !p.isEmpty { return p }
        return (Bundle.main.bundleIdentifier ?? "app") + ".premium."
    }

    @objc public static func productId(forPlan plan: String) -> String? {
        guard plans.contains(plan) else { return nil }
        return productPrefix() + plan
    }

    static func allProductIds() -> [String] { plans.map { productPrefix() + $0 } }

    static func plan(ofProduct id: String) -> String {
        for p in plans where productPrefix() + p == id { return p }
        return ""
    }

    // ── trạng thái ───────────────────────────────────────────────────────────

    /** Quyền Premium THẬT trừ khi đang bật chế độ thử "giả user thường" (debugFree). Mọi chỗ chặn quảng cáo đi qua đây. */
    @objc public static func isPremium() -> Bool { active && !debugFree }

    // ── chế độ thử "giả user thường" (anh 09/12: gói TestFlight đã mua, cần test đủ flow user thường) ─────────────
    // Hai lớp khoá: (1) chỉ môi trường thử — Simulator hoặc biên lai sandboxReceipt (TestFlight; App Review cũng là
    // sandbox!); (2) JS cho phép mỗi lần mở app (IOSPremiumUI.CFG.TEST_FREE_SWITCH — PHẢI TẮT trước khi nộp App Review).
    // Không cho phép thì cờ đã lưu bị bỏ qua hoàn toàn. Mua / khôi phục thành công -> tự tắt (thấy đúng popup mừng).
    private static let kDebugFree = "rg.premium.debugFree"
    private static var debugAllowed = false

    @objc public static func isTestEnvironment() -> Bool {
        #if targetEnvironment(simulator)
        return true
        #else
        return Bundle.main.appStoreReceiptURL?.lastPathComponent == "sandboxReceipt"
        #endif
    }

    static var debugFree: Bool { debugAllowed && UserDefaults.standard.bool(forKey: kDebugFree) }

    @objc public static func setDebugAllowed(_ on: Bool) {
        let was = isPremium()
        debugAllowed = on && isTestEnvironment()
        plog("che do thu: cho phep=\(debugAllowed) (moi truong thu=\(isTestEnvironment())) gia user thuong=\(debugFree)")
        postState(was, "debug-allowed")
    }

    @objc public static func setDebugFree(_ on: Bool) {
        guard debugAllowed else { return plog("che do thu: KHONG cho phep -> bo qua setDebugFree") }
        let was = isPremium()
        UserDefaults.standard.set(on, forKey: kDebugFree)
        plog("che do thu: gia user thuong = \(on)")
        postState(was, "debug-free")
    }

    /** Tắt giả user thường sau mua / khôi phục thành công (luồng chính). */
    static func clearDebugFree(_ reason: String) {
        guard UserDefaults.standard.bool(forKey: kDebugFree) else { return }
        let was = isPremium()
        UserDefaults.standard.set(false, forKey: kDebugFree)
        plog("che do thu: tu tat gia user thuong (\(reason))")
        postState(was, reason)
    }

    static func postState(_ was: Bool, _ reason: String) {
        NotificationCenter.default.post(name: Notification.Name(changedNotification), object: nil,
                                        userInfo: ["premium": isPremium(), "changed": was != isPremium(), "reason": reason])
    }

    static func stateDict() -> [String: Any] {
        [
            "supported": isSupported(),
            "premium": isPremium(),
            "debugFree": debugFree,
            "testSwitch": debugAllowed,
            "productId": productId,
            "plan": plan(ofProduct: productId),
            "expiresMs": expiresMs,
            "inGrace": inGrace,
            "isTrial": isTrial,
            "willRenew": willRenew,
            "checked": checkedThisSession,
        ]
    }

    @objc public static func stateJSON() -> String { json(stateDict()) }

    static func json(_ d: [String: Any]) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: d, options: [.sortedKeys]),
              let s = String(data: data, encoding: .utf8) else { return "{}" }
        return s
    }

    private struct Ent {
        var active = false
        var productId = ""
        var expiresMs = 0.0
        var inGrace = false
        var isTrial = false
        var willRenew = true
        var why = ""
    }

    /** Ghi trạng thái mới (luồng chính). Đổi premium -> lưu + bắn thông báo RGPremiumChanged. */
    private static func apply(_ e: Ent, reason: String) {
        let changed = e.active != active
        let detailChanged = changed || e.productId != productId || e.inGrace != inGrace || e.expiresMs != expiresMs
            || e.isTrial != isTrial || e.willRenew != willRenew
        active = e.active
        productId = e.productId
        expiresMs = e.expiresMs
        inGrace = e.inGrace
        isTrial = e.isTrial
        willRenew = e.willRenew
        checkedThisSession = true
        let ud = UserDefaults.standard
        ud.set(active, forKey: kActive)
        ud.set(productId, forKey: kProduct)
        ud.set(expiresMs, forKey: kExpires)
        ud.set(inGrace, forKey: kGrace)
        ud.set(isTrial, forKey: kTrial)
        ud.set(willRenew, forKey: kWillRenew)
        plog("tinh lai (\(reason)): premium=\(active) \(productId) het han \(expiresMs > 0 ? Date(timeIntervalSince1970: expiresMs / 1000).description : "-") grace=\(inGrace) trial=\(isTrial) giaHan=\(willRenew)\(e.why.isEmpty ? "" : " | " + e.why)")
        if detailChanged {
            NotificationCenter.default.post(name: Notification.Name(changedNotification), object: nil,
                                            userInfo: ["premium": active, "changed": changed, "reason": reason])
        }
    }

    // ── vòng đời ─────────────────────────────────────────────────────────────

    /** Gọi một lần lúc mở app (AppController). Nghe Transaction.updates + về tiền cảnh. */
    @objc public static func start() {
        guard !started else { return }
        started = true
        plog("start: cache premium=\(active) \(productId), tien to \(productPrefix())")
        guard #available(iOS 15.0, *) else { plog("iOS < 15: khong co StoreKit 2, tat Premium"); return }
        updatesTask = Task.detached(priority: .background) {
            for await r in Transaction.updates {
                switch r {
                case .verified(let t):
                    plog("Transaction.updates: \(t.productID) id \(t.id)\(t.revocationDate != nil ? " (THU HOI/HOAN TIEN)" : "")")
                    await t.finish()
                case .unverified(let t, let err):
                    plog("Transaction.updates: KHONG XAC MINH \(t.productID): \(err) -> bo qua")
                }
                await refreshAsync("updates")
            }
        }
        NotificationCenter.default.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil,
                                               queue: .main) { _ in refresh("foreground") }
        refresh("launch")
    }

    @objc public static func refresh(_ reason: String) {
        guard #available(iOS 15.0, *) else { return }
        Task { await refreshAsync(reason) }
    }

    @available(iOS 15.0, *)
    static func refreshAsync(_ reason: String) async {
        let serial = await MainActor.run { () -> Int in refreshSerial += 1; return refreshSerial }
        let e = await computeEntitlement()
        await MainActor.run {
            // Hai lượt tính chồng nhau: chỉ lượt mới nhất được ghi (tránh kết quả cũ đè kết quả mới).
            if serial == refreshSerial { apply(e, reason: reason) }
        }
    }

    @available(iOS 15.0, *)
    private static func computeEntitlement() async -> Ent {
        let ids = Set(allProductIds())
        var best: Transaction?
        var skipped: [String] = []
        for await r in Transaction.currentEntitlements {
            guard case .verified(let t) = r else {
                if case .unverified(let t, _) = r { skipped.append("\(t.productID) khong xac minh") }
                continue
            }
            guard ids.contains(t.productID) else { continue }
            if t.revocationDate != nil { skipped.append("\(t.productID) bi thu hoi"); continue }
            if t.isUpgraded { continue }
            if best == nil || (t.expirationDate ?? .distantFuture) > (best!.expirationDate ?? .distantFuture) { best = t }
        }
        var e = Ent()
        e.why = skipped.joined(separator: ", ")
        let now = Date()
        if let t = best {
            e.active = true
            e.productId = t.productID
            e.expiresMs = (t.expirationDate?.timeIntervalSince1970 ?? 0) * 1000
            e.isTrial = t.offerType == .introductory
            if let exp = t.expirationDate, exp < now { e.inGrace = true }   // còn trong entitlements sau hạn = grace
        }
        // Trạng thái nhóm: bắt grace period + đọc willAutoRenew (cần nạp Product; offline thì bỏ qua).
        if let products = try? await Product.products(for: Array(ids)), let sub = products.first?.subscription,
           let statuses = try? await sub.status {
            for st in statuses {
                guard case .verified(let t) = st.transaction, ids.contains(t.productID), t.revocationDate == nil else { continue }
                if st.state == .inGracePeriod && !e.active {
                    e.active = true
                    e.inGrace = true
                    e.productId = t.productID
                    e.expiresMs = (t.expirationDate?.timeIntervalSince1970 ?? 0) * 1000
                    e.why += (e.why.isEmpty ? "" : ", ") + "grace period theo status"
                }
                if t.productID == e.productId, case .verified(let ri) = st.renewalInfo { e.willRenew = ri.willAutoRenew }
            }
        }
        return e
    }

    // ── sản phẩm ─────────────────────────────────────────────────────────────

    static func periodString(_ value: Int, _ unit: String) -> String { "P\(value)\(unit)" }

    @available(iOS 15.0, *)
    static func period(_ p: Product.SubscriptionPeriod) -> (iso: String, days: Int) {
        switch p.unit {
        case .day: return (periodString(p.value, "D"), p.value)
        case .week: return (periodString(p.value, "W"), p.value * 7)
        case .month: return (periodString(p.value, "M"), p.value * 30)
        case .year: return (periodString(p.value, "Y"), p.value * 365)
        @unknown default: return ("", 0)
        }
    }

    /** JSON {"status":"ok"|"failed"|..., "message", "products":[{plan, productId, title, price (chuỗi bản địa
     *  hoá), priceValue, currency, period (ISO 8601), hasTrial, trialPeriod, trialDays}]} theo thứ tự gói. */
    @objc public static func loadProducts(_ done: @escaping (String) -> Void) {
        guard #available(iOS 15.0, *) else { return finish(done, unavailable()) }
        Task {
            var out: [String: Any] = [:]
            do {
                let ps = try await Product.products(for: allProductIds())
                var items: [[String: Any]] = []
                for plan in plans {
                    guard let p = ps.first(where: { $0.id == productPrefix() + plan }) else { continue }
                    var d: [String: Any] = [
                        "plan": plan, "productId": p.id, "title": p.displayName, "price": p.displayPrice,
                        "priceValue": NSDecimalNumber(decimal: p.price).doubleValue,
                        "currency": p.priceFormatStyle.currencyCode, "hasTrial": false,
                    ]
                    if let sub = p.subscription {
                        d["period"] = period(sub.subscriptionPeriod).iso
                        if let intro = sub.introductoryOffer, intro.paymentMode == .freeTrial {
                            // Dùng thử chỉ hiện khi Apple ID này còn đủ điều kiện (chưa dùng thử trong nhóm).
                            let eligible = await sub.isEligibleForIntroOffer
                            d["hasTrial"] = eligible
                            d["trialPeriod"] = period(intro.period).iso
                            d["trialDays"] = period(intro.period).days * intro.periodCount
                        }
                    }
                    items.append(d)
                }
                out = ["status": items.isEmpty ? "unavailable" : "ok", "products": items]
                if items.isEmpty { out["message"] = "Premium plans are not available right now. Please try again later." }
                plog("nap \(items.count)/\(plans.count) san pham: \(items.map { "\($0["plan"]!)=\($0["price"]!)\(($0["hasTrial"] as? Bool) == true ? "+trial" : "")" })")
            } catch {
                out = errorResult(error)
                plog("nap san pham loi: \(error)")
            }
            finish(done, out)
        }
    }

    // ── mua / khôi phục / quản lý ────────────────────────────────────────────

    /** JSON {"status": success|cancelled|pending|failed|network|not_allowed|unavailable|busy, "message", "plan",
     *  + trạng thái}. message là câu tiếng Anh hiện thẳng cho người dùng (rỗng khi huỷ). */
    private static var busy = false
    private static var busySince = Date.distantPast

    @objc public static func purchase(_ plan: String, completion done: @escaping (String) -> Void) {
        guard #available(iOS 15.0, *) else { return finish(done, unavailable()) }
        guard let id = productId(forPlan: plan) else {
            return finish(done, ["status": "failed", "message": "Unknown plan.", "plan": plan])
        }
        // Chống bấm 2 lần; lượt trước treo quá 5 phút (StoreKit không trả lời) thì cho mua lại.
        if busy && Date().timeIntervalSince(busySince) < 300 {
            return finish(done, ["status": "busy", "message": "A purchase is already in progress.", "plan": plan])
        }
        busy = true
        busySince = Date()
        Task {
            var out: [String: Any]
            do {
                guard let product = try await Product.products(for: [id]).first else {
                    throw Product.PurchaseError.productUnavailable
                }
                plog("mua \(id) (\(product.displayPrice))")
                let res = try await product.purchase()
                switch res {
                case .success(let v):
                    switch v {
                    case .verified(let t):
                        await t.finish()
                        await MainActor.run { clearDebugFree("debug-purchase") }
                        await refreshAsync("purchase")
                        out = ["status": "success", "message": "Premium is active. Ads removed.", "transactionId": "\(t.id)"]
                    case .unverified(let t, let err):
                        plog("giao dich KHONG XAC MINH \(t.productID): \(err)")
                        out = ["status": "failed",
                               "message": "The purchase could not be verified. Please try Restore Purchases or contact support."]
                    }
                case .userCancelled:
                    out = ["status": "cancelled", "message": ""]
                case .pending:
                    out = ["status": "pending",
                           "message": "Your purchase is waiting for approval. Premium turns on as soon as it is approved."]
                @unknown default:
                    out = ["status": "failed", "message": "The purchase could not be completed. Please try again."]
                }
            } catch {
                plog("mua \(id) loi: \(error)")
                out = errorResult(error)
            }
            out["plan"] = plan
            await MainActor.run { busy = false }
            finish(done, out)
        }
    }

    /** Restore = AppStore.sync() rồi tính lại. JSON status restored|nothing|cancelled|network|failed. */
    @objc public static func restore(_ done: @escaping (String) -> Void) {
        guard #available(iOS 15.0, *) else { return finish(done, unavailable()) }
        Task {
            var out: [String: Any]
            do {
                try await AppStore.sync()
                await refreshAsync("restore")
                let on = await MainActor.run { () -> Bool in
                    if active { clearDebugFree("debug-restore") }
                    return active
                }
                out = on ? ["status": "restored", "message": "Premium restored. Ads removed."]
                         : ["status": "nothing", "message": "No active Premium subscription was found for this Apple ID."]
            } catch {
                plog("restore loi: \(error)")
                await refreshAsync("restore-failed")
                out = errorResult(error)
            }
            finish(done, out)
        }
    }

    /** Mở trang quản lý / huỷ gói của Apple ngay trong app. JSON status ok|failed|unavailable. */
    @objc public static func openManageSubscriptions(_ done: @escaping (String) -> Void) {
        guard #available(iOS 15.0, *) else { return finish(done, unavailable()) }
        Task { @MainActor in
            let scene = UIApplication.shared.connectedScenes
                .compactMap { $0 as? UIWindowScene }
                .first { $0.activationState == .foregroundActive } ??
                UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
            guard let scene = scene else {
                return finish(done, ["status": "failed", "message": "Cannot open subscription settings right now."])
            }
            do {
                try await AppStore.showManageSubscriptions(in: scene)
                refresh("manage-closed")
                finish(done, ["status": "ok", "message": ""])
            } catch {
                plog("showManageSubscriptions loi: \(error)")
                if let url = URL(string: "https://apps.apple.com/account/subscriptions") {
                    _ = await UIApplication.shared.open(url)
                }
                finish(done, ["status": "ok", "message": "", "fallback": "url"])
            }
        }
    }

    /** CHỈ cho test: quên trạng thái cất máy (giả lập cài lại app trên máy mới). */
    @objc public static func debugForgetLocalState() {
        for k in [kActive, kProduct, kExpires, kGrace, kTrial, kWillRenew] { UserDefaults.standard.removeObject(forKey: k) }
        active = false
        productId = ""
        expiresMs = 0
        inGrace = false
        isTrial = false
        willRenew = true
        checkedThisSession = false
        plog("debug: quen trang thai may (gia lap cai lai app)")
    }

    // ── tiện ích ─────────────────────────────────────────────────────────────

    static func unavailable() -> [String: Any] {
        ["status": "unavailable", "message": "In-app purchases need iOS 15 or later."]
    }

    static func errorResult(_ error: Error) -> [String: Any] {
        if #available(iOS 15.0, *) {
            if let e = error as? StoreKitError {
                switch e {
                case .userCancelled: return ["status": "cancelled", "message": ""]
                case .networkError:
                    return ["status": "network", "message": "No connection to the App Store. Check your internet connection and try again."]
                case .notAvailableInStorefront:
                    return ["status": "unavailable", "message": "Premium is not available in your country or region."]
                case .notEntitled:
                    return ["status": "failed", "message": "This Apple ID is not entitled to Premium."]
                default:
                    return ["status": "failed", "message": "The App Store could not complete the request. Please try again later."]
                }
            }
            if let e = error as? Product.PurchaseError {
                switch e {
                case .purchaseNotAllowed:
                    return ["status": "not_allowed", "message": "Purchases are not allowed on this device (check Screen Time restrictions)."]
                case .productUnavailable:
                    return ["status": "unavailable", "message": "This plan is not available right now. Please try again later."]
                case .ineligibleForOffer:
                    return ["status": "failed", "message": "This Apple ID is not eligible for this offer."]
                default:
                    return ["status": "failed", "message": "The purchase could not be completed. Please try again."]
                }
            }
        }
        if error is URLError {
            return ["status": "network", "message": "No connection to the App Store. Check your internet connection and try again."]
        }
        return ["status": "failed", "message": "Something went wrong. Please try again."]
    }

    /** Trả kết quả kèm trạng thái hiện tại, trên luồng chính. */
    static func finish(_ done: @escaping (String) -> Void, _ d: [String: Any]) {
        DispatchQueue.main.async {
            var r = d
            r["state"] = stateDict()
            plog("ket qua: \(r["status"] ?? "?") \(r["plan"] ?? "")")
            done(json(r))
        }
    }
}
