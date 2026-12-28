import Photos
import UIKit
import UniformTypeIdentifiers

/// Photos to the library or to another app, backups to and from a place chosen by the player.
/// `tell` receives photo, saved, open, fail or cancel.
final class Files: NSObject, UIDocumentPickerDelegate {
    private weak var host: UIViewController?
    private let tell: (String) -> Void
    private var opened = ""
    private var saving = false

    init(_ host: UIViewController, _ tell: @escaping (String) -> Void) { self.host = host; self.tell = tell }

    private func temp(_ name: String, _ end: String, _ data: Data) throws -> URL {
        let base = String((name as NSString).deletingPathExtension.filter { $0.isLetter || $0.isNumber || $0 == "-" }.prefix(80))
        let u = FileManager.default.temporaryDirectory.appendingPathComponent((base.isEmpty ? "tramontane" : base) + "." + end)
        try data.write(to: u, options: .atomic)
        return u
    }

    private func show(_ c: UIViewController) {
        guard let host else { return }
        if let p = c.popoverPresentationController { // iPad
            p.sourceView = host.view
            p.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 1, height: 1)
            p.permittedArrowDirections = []
        }
        host.present(c, animated: true)
    }

    func share(_ items: [Any]) { DispatchQueue.main.async { self.show(UIActivityViewController(activityItems: items, applicationActivities: nil)) } }

    /// fail, or an empty string: iOS asks the player first, the page is told afterwards.
    func savePhoto(_ base64: String) -> String {
        guard let d = Data(base64Encoded: base64) else { return "fail" }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { state in
            guard state == .authorized || state == .limited else { return DispatchQueue.main.async { self.tell("fail") } }
            PHPhotoLibrary.shared().performChanges({ PHAssetCreationRequest.forAsset().addResource(with: .photo, data: d, options: nil) }) { ok, _ in
                DispatchQueue.main.async { self.tell(ok ? "photo" : "fail") }
            }
        }
        return ""
    }

    func sendPhoto(_ base64: String, _ name: String) -> Bool {
        guard let d = Data(base64Encoded: base64), let u = try? temp(name, "jpg", d) else { return false }
        share([u])
        return true
    }

    func save(_ text: String, _ name: String) {
        guard let u = try? temp(name, "json", Data(text.utf8)) else { return tell("fail") }
        saving = true
        pick(UIDocumentPickerViewController(forExporting: [u], asCopy: true))
    }

    // Any type: many apps do not label a JSON file as such. The page checks the content.
    func open() {
        saving = false
        pick(UIDocumentPickerViewController(forOpeningContentTypes: [.item], asCopy: true))
    }

    private func pick(_ p: UIDocumentPickerViewController) {
        p.delegate = self
        DispatchQueue.main.async { self.show(p) }
    }

    func documentPickerWasCancelled(_ p: UIDocumentPickerViewController) { tell("cancel") }

    func documentPicker(_ p: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        if saving { return tell("saved") }
        // A file far too big to be a backup is not loaded: the page will refuse the answer.
        guard let u = urls.first, let size = try? u.resourceValues(forKeys: [.fileSizeKey]).fileSize else { return tell("fail") }
        opened = size < 20_000_000 ? (try? String(contentsOf: u, encoding: .utf8)) ?? "?" : "?"
        if opened.isEmpty { opened = "?" }
        tell("open")
    }

    /// The backup file just picked, once.
    func take() -> String { defer { opened = "" }; return opened }
}
