import AVFoundation
import CoreMotion
import GameController
import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ app: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool { true }

    func application(_ app: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let c = UISceneConfiguration(name: nil, sessionRole: session.role)
        c.delegateClass = SceneDelegate.self
        return c
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let game = GameScreen()

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let s = scene as? UIWindowScene else { return }
        game.keep(options.urlContexts.first?.url)
        #if DEBUG
        if let l = ProcessInfo.processInfo.environment["ESSAI_LIEN"] { game.keep(URL(string: l)) }
        #endif
        let w = UIWindow(windowScene: s)
        w.rootViewController = game
        w.makeKeyAndVisible()
        window = w
    }

    func scene(_ scene: UIScene, openURLContexts urls: Set<UIOpenURLContext>) {
        game.keep(urls.first?.url)
        game.js("window.__link && __link()")
    }

    func sceneWillResignActive(_ scene: UIScene) { game.leave() }
    func sceneDidBecomeActive(_ scene: UIScene) { game.back() }
}

/// Hosts the game (bundled, fully offline) and gives it what a web page lacks on an iPhone.
final class GameScreen: UIViewController, WKUIDelegate, WKNavigationDelegate {
    private static let home = URL(string: "tramontane://app/index.html")!
    private var web: WKWebView!
    private let motion = CMMotionManager()
    private lazy var files = Files(self) { [weak self] what in self?.js("window.__file && __file('\(what)')") }
    private var link = ""

    override func loadView() {
        // Same rule as other iPhone games: the silent switch mutes, and the player's own music may go on.
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(Bundled(), forURLScheme: "tramontane")
        c.mediaTypesRequiringUserActionForPlayback = []
        c.allowsInlineMediaPlayback = true
        c.userContentController.addUserScript(WKUserScript(source: Save.restore() + Self.bridge + (Self.buzzes ? "" : "TramontaneNative.still = true;"), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: .zero, configuration: c)
        web.uiDelegate = self
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = UIColor(named: "Nuit")
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        #if DEBUG
        web.isInspectable = true
        #endif
        view = web
        web.load(URLRequest(url: Self.home))
    }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { false } // hiding it cancels the deferral below
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all } // a thumb near the edge steers; leaving takes two swipes
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }

    func js(_ code: String) { if isViewLoaded { web.evaluateJavaScript(code) } }

    // tramontane://lien?... : a friend's run, handed over by the browser. The page checks its content.
    func keep(_ url: URL?) {
        guard let u = url, u.scheme == "tramontane", u.host == "lien" else { return }
        link = String((URLComponents(url: u, resolvingAgainstBaseURL: false)?.percentEncodedQuery ?? "").prefix(16000))
    }

    func leave() {
        js("window.__pause && __pause()")
        motion.stopDeviceMotionUpdates()
        readPads(false)
        UIApplication.shared.isIdleTimerDisabled = false
        guard isViewLoaded else { return }
        web.evaluateJavaScript("localStorage.getItem('\(Save.key)')") { value, _ in if let s = value as? String { Save.write(s) } }
    }

    func back() {
        js("window.__resume && __resume()")
        tilt(on: wantsTilt)
        readPads(true)
        UIApplication.shared.isIdleTimerDisabled = true
    }

    // MARK: Bridge

    /// The same functions as the Android app, called without waiting: prompt() is the one call of a page that brings an answer back at once.
    private static let bridge = """
    window.TramontaneNative = (() => { const call = (f, ...a) => prompt('tramontane:' + f, JSON.stringify(a)) || '';
      const o = { ios: true, sendPhoto: (d, n) => call('sendPhoto', d, n) === 'ok' };
      for (const f of ['lanIps', 'share', 'savePhoto', 'saveFile', 'openFile', 'file', 'link', 'paste', 'vibrate', 'tilt']) o[f] = (...a) => call(f, ...a); return o; })();
    """

    func webView(_ web: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler done: @escaping (String?) -> Void) {
        guard prompt.hasPrefix("tramontane:"), frame.isMainFrame,
              let a = (try? JSONSerialization.jsonObject(with: Data((defaultText ?? "[]").utf8))) as? [Any] else { return done(nil) }
        let text = { (i: Int) -> String in i < a.count ? a[i] as? String ?? "" : "" }
        switch prompt.dropFirst(11) {
        case "lanIps": done(lanIps())
        case "share": done(""); files.share([text(0)])
        case "savePhoto": done(files.savePhoto(text(0)))
        case "sendPhoto": done(files.sendPhoto(text(0), text(1)) ? "ok" : "")
        case "saveFile": done(""); files.save(text(0), text(1))
        case "openFile": done(""); files.open()
        case "file": done(files.take())
        case "link": done(link); link = ""
        case "paste": done(UIPasteboard.general.string ?? "")
        case "vibrate": done(""); vibrate(a.first as? Double ?? 0)
        case "tilt": done(""); wantsTilt = a.first as? Bool ?? false; tilt(on: wantsTilt)
        default: done(nil)
        }
    }

    // Ready in advance, so that the shock is felt with the image. Never touched on an iPad: it cannot vibrate, and each shock cut all the sound.
    private static let buzzes = UIDevice.current.userInterfaceIdiom == .phone
    private lazy var light = UIImpactFeedbackGenerator(style: .light)
    private lazy var medium = UIImpactFeedbackGenerator(style: .medium)
    private lazy var heavy = UIImpactFeedbackGenerator(style: .heavy)
    private lazy var alarm = UINotificationFeedbackGenerator()
    private func vibrate(_ ms: Double) {
        guard Self.buzzes else { return }
        if ms >= 200 { alarm.notificationOccurred(.error); alarm.prepare(); return }
        let g = ms >= 60 ? heavy : ms >= 35 ? medium : light
        g.impactOccurred()
        g.prepare()
    }

    // The page only sees a controller once it has been touched, so the app reads it and passes on what changes.
    private var pads: CADisplayLink?, padSent = ""
    private func readPads(_ on: Bool) {
        pads?.invalidate(); pads = nil; padSent = ""
        guard on else { return js("window.__pad && __pad(0,0,0)") }
        let d = CADisplayLink(target: self, selector: #selector(readPad))
        d.add(to: .main, forMode: .common)
        pads = d
    }
    @objc private func readPad() {
        guard let g = GCController.controllers().lazy.compactMap({ $0.extendedGamepad }).first else { return }
        // Numbered as in a browser.
        let b: [GCControllerButtonInput?] = [g.buttonA, g.buttonB, g.buttonX, g.buttonY, g.leftShoulder, g.rightShoulder, g.leftTrigger, g.rightTrigger, g.buttonOptions, g.buttonMenu]
        let mask = b.enumerated().reduce(0) { $1.element?.isPressed == true ? $0 | 1 << $1.offset : $0 }
        let cross = g.dpad, stick = g.leftThumbstick
        let x = cross.xAxis.value != 0 ? cross.xAxis.value : stick.xAxis.value, y = cross.yAxis.value != 0 ? cross.yAxis.value : stick.yAxis.value
        let now = String(format: "%.2f,%.2f,%d", locale: Locale(identifier: "en_US_POSIX"), x, -y, mask)
        if now != padSent { padSent = now; js("window.__pad && __pad(\(now))") }
    }

    private var wantsTilt = false
    private func tilt(on: Bool) {
        if !on { return motion.stopDeviceMotionUpdates() }
        guard motion.isDeviceMotionAvailable, !motion.isDeviceMotionActive else { return }
        motion.deviceMotionUpdateInterval = 1.0 / 60
        motion.startDeviceMotionUpdates(to: .main) { [weak self] m, _ in
            guard let self, let g = m?.gravity else { return }
            // Side the phone is held on, as an angle, the way a browser gives it.
            let angle = self.view.window?.windowScene?.interfaceOrientation == .landscapeLeft ? 270 : 90
            self.js("window.__tilt && __tilt(\(g.x),\(g.y),\(g.z),\(angle))")
        }
    }

    /// Private IPv4 addresses (Wi-Fi, hotspot), so players on one network can find each other.
    private func lanIps() -> String {
        var list: UnsafeMutablePointer<ifaddrs>?, out: [String] = []
        guard getifaddrs(&list) == 0 else { return "" }
        defer { freeifaddrs(list) }
        var next = list
        while let i = next?.pointee {
            next = i.ifa_next
            guard let a = i.ifa_addr, a.pointee.sa_family == UInt8(AF_INET), i.ifa_flags & UInt32(IFF_UP) != 0, i.ifa_flags & UInt32(IFF_LOOPBACK) == 0 else { continue }
            var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            guard getnameinfo(a, socklen_t(a.pointee.sa_len), &host, socklen_t(host.count), nil, 0, NI_NUMERICHOST) == 0 else { continue }
            let ip = String(cString: host), n = ip.split(separator: ".").compactMap { Int($0) }
            if n.count == 4, n[0] == 10 || (n[0] == 192 && n[1] == 168) || (n[0] == 172 && (16...31).contains(n[1])) { out.append(ip) }
        }
        return out.prefix(4).joined(separator: ",")
    }

    // MARK: Page

    func webView(_ web: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler done: @escaping (WKNavigationActionPolicy) -> Void) {
        let u = action.request.url
        done(u?.scheme == "tramontane" && u?.host == "app" ? .allow : .cancel)
    }

    // Out of memory: restart the game rather than show an empty screen.
    func webViewWebContentProcessDidTerminate(_ web: WKWebView) { web.load(URLRequest(url: Self.home)) }

    #if DEBUG
    // Automated check in the simulator (tools/ios-app.sh): runs a script, writes what it returns.
    private var tried = false
    func webView(_ web: WKWebView, didFinish navigation: WKNavigation!) {
        let env = ProcessInfo.processInfo.environment
        guard !tried, let from = env["ESSAI"], let to = env["ESSAI_OUT"], let code = try? String(contentsOfFile: from, encoding: .utf8) else { return }
        tried = true
        // the page keeps the promise and the result: iOS may drop the answer of a long asynchronous call
        web.evaluateJavaScript("window.__essai = ''; window.__p = (async () => {\(code)\n})().then((r) => { window.__essai = r; }); 0") { _, e in
            if let e { try? "KO   \(e as NSError)".write(toFile: to, atomically: true, encoding: .utf8) }
        }
        Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { t in
            web.evaluateJavaScript("window.__essai || '...' + (window.__pas || []).join('\\n')") { r, _ in
                if let s = r as? String, s.hasPrefix("...") { try? s.write(toFile: to + ".pas", atomically: true, encoding: .utf8); return }
                guard let s = r as? String, !s.isEmpty, t.isValid else { return }
                t.invalidate()
                try? s.write(toFile: to, atomically: true, encoding: .utf8)
            }
        }
    }
    #endif
}

/// Serves the files of the game from the app itself.
final class Bundled: NSObject, WKURLSchemeHandler {
    private let root = Bundle.main.resourceURL!.appendingPathComponent("Jeu").standardizedFileURL
    private let types = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8", "woff2": "font/woff2", "m4a": "audio/mp4", "svg": "image/svg+xml", "png": "image/png", "jpg": "image/jpeg", "webmanifest": "application/manifest+json"]

    func webView(_ web: WKWebView, start task: WKURLSchemeTask) {
        guard let u = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
        let f = root.appendingPathComponent(u.path).standardizedFileURL
        guard u.host == "app", f.path.hasPrefix(root.path + "/"), let d = try? Data(contentsOf: f, options: .mappedIfSafe) else {
            task.didReceive(HTTPURLResponse(url: u, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!)
            return task.didFinish()
        }
        let head = ["Content-Type": types[f.pathExtension] ?? "application/octet-stream", "Content-Length": String(d.count), "Cache-Control": "no-store"]
        task.didReceive(HTTPURLResponse(url: u, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: head)!)
        task.didReceive(d)
        task.didFinish()
    }

    func webView(_ web: WKWebView, stop task: WKURLSchemeTask) {}
}

/// iOS may clear what a page has stored when space runs out: a copy of the player's progress is kept as a file.
enum Save {
    static let key = "tramontane1"
    private static var file: URL? {
        guard let d = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true) else { return nil }
        return d.appendingPathComponent("progression.json")
    }

    static func write(_ s: String) { if let file { try? s.write(to: file, atomically: true, encoding: .utf8) } }

    static func restore() -> String {
        guard let file, let s = try? String(contentsOf: file, encoding: .utf8),
              let d = try? JSONSerialization.data(withJSONObject: [s]), let list = String(data: d, encoding: .utf8) else { return "" }
        return "try { if (!localStorage.getItem('\(key)')) localStorage.setItem('\(key)', \(list)[0]); } catch {}\n"
    }
}
