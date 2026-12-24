import UIKit
import Capacitor

/// The Capacitor view controller with trackpad and mouse-wheel scrolling for the terminal.
///
/// The page never scrolls (`overflow: hidden`, no bounce), so WKWebView produces no `wheel`
/// events for a trackpad or mouse wheel (iPad with a pointer device, "Designed for iPad" on a Mac),
/// and a pointer sends no touch events either. A pan recognizer limited to scroll input sees them
/// and forwards the movement to the page as the window event `nativescroll` with `dy`.
class TerminalViewController: CAPBridgeViewController, UIGestureRecognizerDelegate {
    override func capacitorDidLoad() {
        guard let webView = webView else { return }
        let pan = UIPanGestureRecognizer(target: self, action: #selector(handleScroll(_:)))
        pan.allowedScrollTypesMask = .all
        // No touch types: fingers keep scrolling through touch events in the page.
        pan.allowedTouchTypes = []
        pan.delegate = self
        webView.addGestureRecognizer(pan)
    }

    @objc private func handleScroll(_ pan: UIPanGestureRecognizer) {
        guard pan.state == .changed else { return }
        // Points moved since the last event. UIKit reports the direction the content moves, in
        // the system's scrolling direction (natural scrolling flips the sign for the user):
        // positive is content moving down, towards older output, like a finger dragging down.
        let dy = pan.translation(in: pan.view).y
        pan.setTranslation(.zero, in: pan.view)
        guard dy != 0, dy.isFinite else { return }
        bridge?.triggerWindowJSEvent(eventName: "nativescroll", data: "{\"dy\": \(dy)}")
    }

    func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                           shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
        true
    }
}
