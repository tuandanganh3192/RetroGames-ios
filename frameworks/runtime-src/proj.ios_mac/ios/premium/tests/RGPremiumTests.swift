// RGPremiumTests — thử Premium (StoreKit 2) trên Simulator bằng Premium.storekit + SKTestSession, chạy TRONG app
// (TEST_HOST = ClientJS-mobile.app), không cần App Store Connect:  bash scripts/ios/test_premium.sh
//
// Viết bằng Swift với hàm test `async`: XCTest chạy chúng ngoài luồng chính, nên luồng chính của app (cocos + hàng đợi
// main / MainActor mà StoreKit cần để mua) chạy bình thường. Bản ObjC trước chờ trên luồng chính -> mua treo, kết quả
// không về. Gọi RGPremium / AdsIOS qua runtime (không link cứng vào app). Mỗi bước in "RGPTEST: ...";
// mốc "RGPTEST: SHOT <tên>" chờ 6 s để script chụp màn hình.

import StoreKitTest
import XCTest

@objc protocol RGPremiumAPI {
    static func isSupported() -> Bool
    static func isPremium() -> Bool
    static func stateJSON() -> String
    static func productId(forPlan plan: String) -> String
    static func refresh(_ reason: String)
    static func loadProducts(_ done: @escaping (String) -> Void)
    static func purchase(_ plan: String, completion done: @escaping (String) -> Void)
    static func restore(_ done: @escaping (String) -> Void)
    static func debugForgetLocalState()
    static func noteInterstitialShown()
    static func interstitialCount() -> Int32
    static func resetInterstitialCount()
}

@objc protocol RGAdsAPI {
    static func canShowAdOnGameOpen() -> Bool
    static func canShowAdInGame(_ reason: String) -> Bool
    static func isGameAdsReady() -> Bool
    static func showGameAds() -> Int32
    static func canShowBanner() -> Bool
    static func setTestMode(_ on: Bool)
}

private func J(_ s: String?) -> [String: Any] {
    guard let s = s, let d = s.data(using: .utf8),
          let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return [:] }
    return o
}

private func log(_ s: String) { NSLog("RGPTEST: %@", s) }

final class RGPremiumTests: XCTestCase {

    static var booted = false

    /** Luồng chính (đồng bộ). Simulator vẽ OpenGL ES bằng phần mềm: 1 khung menu ~160 ms, CADisplayLink bắn liên tục
     *  -> hàng đợi main gần như không được phục vụ -> MainActor / StoreKit (mua cần luồng chính) treo. Test chỉ thử
     *  logic Premium nên dừng vòng vẽ cocos (CCDirectorCaller stopMainLoop) cho luồng chính rảnh. Máy thật vẽ GPU, không sao. */
    override class func setUp() {
        super.setUp()
        if let cls = NSClassFromString("CCDirectorCaller") as? NSObject.Type,
           let caller = cls.perform(NSSelectorFromString("sharedDirectorCaller"))?.takeUnretainedValue() as? NSObject {
            caller.perform(NSSelectorFromString("stopMainLoop"))
            log("da dung vong ve cocos (CCDirectorCaller stopMainLoop)")
        } else {
            log("khong thay CCDirectorCaller")
        }
    }
    var session: SKTestSession!
    let P: RGPremiumAPI.Type = unsafeBitCast(NSClassFromString("RGPremium")!, to: RGPremiumAPI.Type.self)

    // ── chuẩn bị ─────────────────────────────────────────────────────────────

    override func setUp() async throws {
        continueAfterFailure = false
        if !Self.booted {
            Self.booted = true
            log("cho app boot 15 s")
            try await Task.sleep(nanoseconds: 15_000_000_000)
        }
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "Premium", withExtension: "storekit"))
        session = try SKTestSession(contentsOf: url)
        session.resetToDefaultState()
        session.clearTransactions()
        session.disableDialogs = true
        session.askToBuyEnabled = false
        await main { self.P.debugForgetLocalState(); self.P.refresh("test-setUp") }
        try await waitPremium(false, 10, "setUp")
    }

    override func tearDown() async throws {
        session?.clearTransactions()
        await main { self.P.debugForgetLocalState() }
    }

    // ── tiện ích ─────────────────────────────────────────────────────────────

    @discardableResult
    func main<T>(_ f: @escaping () -> T) async -> T { await MainActor.run { f() } }

    func premium() async -> Bool { await main { self.P.isPremium() } }
    func state() async -> [String: Any] { J(await main { self.P.stateJSON() }) }

    func mark(_ m: String) async { log("\(m) | premium=\(await premium()) state=\(await main { self.P.stateJSON() })") }

    func shot(_ name: String) async throws {
        log("SHOT \(name)")
        try await Task.sleep(nanoseconds: 6_000_000_000)
    }

    /** Gọi hàm async của RGPremium (trên luồng chính), chờ kết quả tối đa 90 s. */
    func call(_ what: String, _ f: @escaping (@escaping (String) -> Void) -> Void) async throws -> [String: Any] {
        let box = ResultBox()
        await main { f { s in box.set(s) } }
        for _ in 0..<450 {
            if let s = box.get() { log("\(what) -> \(s)"); return J(s) }
            try await Task.sleep(nanoseconds: 200_000_000)
        }
        XCTFail("\(what): qua 90 s khong co ket qua")
        return [:]
    }

    func waitPremium(_ want: Bool, _ t: Double, _ why: String) async throws {
        let end = Date().addingTimeInterval(t)
        while await premium() != want && Date() < end {
            await main { self.P.refresh(why) }
            try await Task.sleep(nanoseconds: 500_000_000)
        }
        let got = await premium()
        let st = await main { self.P.stateJSON() }
        XCTAssertEqual(got, want, "\(why): premium phai = \(want), state \(st)")
    }

    func buy(_ plan: String) async throws -> [String: Any] {
        try await call("purchase \(plan)") { done in self.P.purchase(plan, completion: done) }
    }

    func products() async throws -> [String: Any] {
        try await call("loadProducts") { done in self.P.loadProducts(done) }
    }

    var lastTx: UInt { session.allTransactions().last?.identifier ?? 0 }

    /** Premium -> AdsIOS (nếu bản này có quảng cáo) phải chặn interstitial + game ad + banner. */
    func checkAds(blocked: Bool) async {
        guard let cls = NSClassFromString("AdsIOS") else {
            log("AdsIOS khong co trong ban nay (RG_ADS_DISABLED) -> bo qua kiem quang cao")
            return
        }
        let A = unsafeBitCast(cls, to: RGAdsAPI.Type.self)
        let r: (Bool, Bool, Bool, Int32, Bool) = await main {
            A.setTestMode(true)   // test mode mở mọi cổng -> chỉ Premium mới chặn được
            let v = (A.canShowAdOnGameOpen(), A.canShowAdInGame("rgptest"), A.isGameAdsReady(),
                     blocked ? A.showGameAds() : -1, A.canShowBanner())
            A.setTestMode(false)
            return v
        }
        log("ads open=\(r.0) inGame=\(r.1) ready=\(r.2) showGameAds=\(r.3) canShowBanner=\(r.4)")
        if blocked {
            XCTAssertFalse(r.0); XCTAssertFalse(r.1); XCTAssertFalse(r.2); XCTAssertEqual(r.3, 0); XCTAssertFalse(r.4)
        } else {
            XCTAssertTrue(r.1, "het Premium (test mode) thi interstitial phai mo lai")
        }
    }

    // ── các ca ──────────────────────────────────────────────────────────────

    func test01_Products() async throws {
        let r = try await products()
        XCTAssertEqual(r["status"] as? String, "ok")
        let ps = r["products"] as? [[String: Any]] ?? []
        XCTAssertEqual(ps.count, 3)
        let want = ["weekly": "$3.99", "monthly": "$9.99", "yearly": "$34.99"]
        for p in ps {
            let plan = p["plan"] as? String ?? ""
            XCTAssertEqual(p["price"] as? String, want[plan], "gia \(plan)")
            let trial = p["hasTrial"] as? Bool ?? false
            if plan == "yearly" {
                XCTAssertTrue(trial, "goi nam phai co dung thu")
                XCTAssertEqual(p["trialDays"] as? Int, 3)
            } else {
                XCTAssertFalse(trial, "chi goi nam co dung thu")
            }
        }
        let pid = await main { self.P.productId(forPlan: "yearly") }
        XCTAssertEqual(pid, "com.app.test.portrait.premium.yearly")
    }

    func test02_BuyWeekly() async throws {
        await checkAds(blocked: false)
        try await shot("02_truoc_mua")
        let r = try await buy("weekly")
        XCTAssertEqual(r["status"] as? String, "success")
        try await waitPremium(true, 10, "mua weekly")
        let s_plan = await state(); XCTAssertEqual(s_plan["plan"] as? String, "weekly")
        await checkAds(blocked: true)
        try await shot("02_sau_mua_weekly")
        await mark("02 xong")
    }

    func test03_BuyMonthly() async throws {
        let b_monthly = try await buy("monthly"); XCTAssertEqual(b_monthly["status"] as? String, "success")
        try await waitPremium(true, 10, "mua monthly")
        let s_plan = await state(); XCTAssertEqual(s_plan["plan"] as? String, "monthly")
        await mark("03 xong")
    }

    func test04_BuyYearlyTrialThenNotEligible() async throws {
        let b_yearly = try await buy("yearly"); XCTAssertEqual(b_yearly["status"] as? String, "success")
        try await waitPremium(true, 10, "mua yearly")
        let st = await state()
        XCTAssertEqual(st["plan"] as? String, "yearly")
        XCTAssertEqual(st["isTrial"] as? Bool, true, "lan dau mua goi nam = dung thu 3 ngay")
        // Đã dùng thử -> Apple báo hết đủ điều kiện -> dòng dùng thử phải ẩn.
        let r = try await products()
        for p in r["products"] as? [[String: Any]] ?? [] where p["plan"] as? String == "yearly" {
            XCTAssertEqual(p["hasTrial"] as? Bool, false, "da dung thu -> het trial")
        }
        await mark("04 xong")
    }

    func test05_CancelAutoRenewThenExpire() async throws {
        let b_monthly = try await buy("monthly"); XCTAssertEqual(b_monthly["status"] as? String, "success")
        try await waitPremium(true, 10, "mua")
        try session.disableAutoRenewForTransaction(identifier: lastTx)
        try await Task.sleep(nanoseconds: 2_000_000_000)
        await main { self.P.refresh("test-huy") }
        try await Task.sleep(nanoseconds: 3_000_000_000)
        let pOn = await premium(); XCTAssertTrue(pOn, "huy gia han: van huong toi het ky")
        let s_willRenew = await state(); XCTAssertEqual(s_willRenew["willRenew"] as? Bool, false, "willRenew phai = false sau khi huy")
        let mid = await main { self.P.productId(forPlan: "monthly") }
        try session.expireSubscription(productIdentifier: mid)
        try await waitPremium(false, 20, "het han")
        await checkAds(blocked: false)
        await mark("05 xong")
    }

    func test06_TimeRateExpire() async throws {
        // Tăng tốc thời gian (như Transaction Manager): gói tuần hết hạn theo đồng hồ, không gọi expire.
        session.timeRate = .oneRenewalEveryTenSeconds
        let b_weekly = try await buy("weekly"); XCTAssertEqual(b_weekly["status"] as? String, "success")
        try await waitPremium(true, 10, "mua weekly")
        try session.disableAutoRenewForTransaction(identifier: lastTx)
        try await waitPremium(false, 60, "het han theo dong ho")
        session.timeRate = .monthlyRenewalEveryHour
        await mark("06 xong")
    }

    func test07_Refund() async throws {
        let b_yearly = try await buy("yearly"); XCTAssertEqual(b_yearly["status"] as? String, "success")
        try await waitPremium(true, 10, "mua")
        try session.refundTransaction(identifier: lastTx)
        try await waitPremium(false, 20, "hoan tien")
        await mark("07 xong")
    }

    func test08_GracePeriod() async throws {
        session.billingGracePeriodIsEnabled = true
        session.shouldEnterBillingRetryOnRenewal = true
        session.timeRate = .oneRenewalEveryTenSeconds
        let b_monthly = try await buy("monthly"); XCTAssertEqual(b_monthly["status"] as? String, "success")
        try await waitPremium(true, 10, "mua")
        // Lần gia hạn kế lỗi thanh toán -> grace period -> vẫn hưởng Premium.
        try await Task.sleep(nanoseconds: 15_000_000_000)
        await main { self.P.refresh("test-grace") }
        try await Task.sleep(nanoseconds: 3_000_000_000)
        let st = await state()
        log("grace state \(st)")
        let pOn = await premium(); XCTAssertTrue(pOn, "trong grace period van phai huong Premium")
        session.timeRate = .monthlyRenewalEveryHour
        await mark("08 xong")
    }

    func test09_RestoreOnFreshInstall() async throws {
        let b_yearly = try await buy("yearly"); XCTAssertEqual(b_yearly["status"] as? String, "success")
        try await waitPremium(true, 10, "mua")
        // "Máy mới": xoá cache máy + bộ nhớ (giao dịch vẫn ở Apple ID / phiên StoreKit).
        await main { self.P.debugForgetLocalState() }
        let pOff = await premium(); XCTAssertFalse(pOff)
        try await shot("09_may_moi_chua_restore")
        let r = try await call("restore") { done in self.P.restore(done) }
        XCTAssertEqual(r["status"] as? String, "restored")
        let pOn2 = await premium(); XCTAssertTrue(pOn2)
        try await shot("09_sau_restore")
        await mark("09 xong")
    }

    func test10_RestoreNothing() async throws {
        let r = try await call("restore rong") { done in self.P.restore(done) }
        XCTAssertEqual(r["status"] as? String, "nothing")
        XCTAssertFalse((r["message"] as? String ?? "").isEmpty)
    }

    func test11_AskToBuyPending() async throws {
        session.askToBuyEnabled = true
        let r = try await buy("monthly")
        XCTAssertEqual(r["status"] as? String, "pending")
        XCTAssertFalse((r["message"] as? String ?? "").isEmpty)
        let pOff = await premium(); XCTAssertFalse(pOff)
        try session.approveAskToBuyTransaction(identifier: lastTx)
        try await waitPremium(true, 20, "Ask to Buy duyet (Transaction.updates)")
        await mark("11 xong")
    }

    /** Giao diện: mua xong -> JS nhận sự kiện "state" -> nút NO ADS ẩn. Bật lại vòng vẽ cocos để chụp (SHOTS=1),
     *  chụp xong dừng lại (gọi thẳng từ luồng test: lúc vòng vẽ chạy thì luồng chính không rảnh). */
    func test13_UiAfterPurchase() async throws {
        let b = try await buy("yearly")
        XCTAssertEqual(b["status"] as? String, "success")
        try await waitPremium(true, 10, "mua")
        await main { RGPremiumTests.loop(true) }
        log("SHOT 13_sau_mua_ui")
        try await Task.sleep(nanoseconds: 25_000_000_000)
        RGPremiumTests.loop(false)
        try await Task.sleep(nanoseconds: 3_000_000_000)
        await mark("13 xong")
    }

    /** Màn mua bản 1 ở 2 trạng thái dùng thử (08/12): đủ điều kiện -> START FREE TRIAL + "3-day free trial, then $34.99/year";
     *  đã dùng thử gói năm rồi hết hạn -> không còn đủ điều kiện -> CONTINUE. Bật vòng vẽ để màn dựng + chụp (SHOTS=1). */
    func test14_PaywallTrialStates() async throws {
        func yearlyTrial() async throws -> Bool? {
            let r = try await products()
            return (r["products"] as? [[String: Any]] ?? []).first { $0["plan"] as? String == "yearly" }?["hasTrial"] as? Bool
        }
        func showPaywall(_ shotName: String) async throws {
            // 1) evalJS trên luồng chính rồi bật vòng vẽ vài giây: đoạn JS (mở màn mua) chạy ở khung cocos đầu.
            await main {
                RGPremiumTests.evalJS("IOSPremiumUI.debug('closeNow'); IOSPremiumUI.debug('open');")
                RGPremiumTests.loop(true)
            }
            try await Task.sleep(nanoseconds: 6_000_000_000)
            // 2) Tắt vòng vẽ: luồng chính rảnh cho StoreKit trả giá (loadProducts của màn mua) + callback về JS.
            RGPremiumTests.loop(false)
            try await Task.sleep(nanoseconds: 15_000_000_000)
            // 3) Bật lại vòng vẽ để màn dựng giá / nút, chụp.
            await main { RGPremiumTests.loop(true) }
            try await Task.sleep(nanoseconds: 20_000_000_000)
            log("SHOT \(shotName)")
            try await Task.sleep(nanoseconds: 10_000_000_000)
            RGPremiumTests.loop(false)
            try await Task.sleep(nanoseconds: 2_000_000_000)
            await main { RGPremiumTests.evalJS("IOSPremiumUI.debug('closeNow');") }   // chạy khi vòng vẽ bật lại
        }
        let t1 = try await yearlyTrial()
        XCTAssertEqual(t1, true, "chua dung thu -> du dieu kien")
        try await showPaywall("14_trial_du_dieu_kien")

        let b = try await buy("yearly")
        XCTAssertEqual(b["status"] as? String, "success")
        try await waitPremium(true, 10, "mua yearly (dung thu)")
        let yid = await main { self.P.productId(forPlan: "yearly") }
        try session.expireSubscription(productIdentifier: yid)
        try await waitPremium(false, 20, "het han dung thu")
        let t2 = try await yearlyTrial()
        XCTAssertEqual(t2, false, "da dung thu -> het dieu kien")
        await main { RGPremiumTests.loop(true) }            // xả sự kiện "state" (mua / hết hạn) vào JS
        try await Task.sleep(nanoseconds: 6_000_000_000)
        RGPremiumTests.loop(false)
        try await Task.sleep(nanoseconds: 2_000_000_000)
        try await showPaywall("14_khong_du_dieu_kien")
        await mark("14 xong")
    }

    static func evalJS(_ js: String) {
        guard let cls = NSClassFromString("RGEmulatorBridge") as? NSObject.Type else { log("khong thay RGEmulatorBridge"); return }
        _ = cls.perform(NSSelectorFromString("evalJS:"), with: js)
    }

    static func loop(_ on: Bool) {
        guard let cls = NSClassFromString("CCDirectorCaller") as? NSObject.Type,
              let caller = cls.perform(NSSelectorFromString("sharedDirectorCaller"))?.takeUnretainedValue() as? NSObject
        else { return }
        caller.perform(NSSelectorFromString(on ? "startMainLoop" : "stopMainLoop"))
    }

    func test12_InterstitialCounter() async throws {
        let n: Int32 = await main {
            self.P.resetInterstitialCount()
            self.P.noteInterstitialShown()
            self.P.noteInterstitialShown()
            return self.P.interstitialCount()
        }
        XCTAssertEqual(n, 2)
        let n0: Int32 = await main { self.P.resetInterstitialCount(); return self.P.interstitialCount() }
        XCTAssertEqual(n0, 0)
    }
}

/** Ô chứa kết quả dùng chung giữa luồng chính (callback) và luồng test. */
final class ResultBox: @unchecked Sendable {
    private let lock = NSLock()
    private var value: String?
    func set(_ s: String) { lock.lock(); value = s; lock.unlock() }
    func get() -> String? { lock.lock(); defer { lock.unlock() }; return value }
}
