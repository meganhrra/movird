import SwiftUI
import Capacitor
import WebKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        MoviRDBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

private final class MoviRDBridgeViewController: CAPBridgeViewController {
    private var permisoMovimiento: PermisoMovimientoDelegate?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(AparienciaMoviRDPlugin())
        guard let webView, let delegado = webView.uiDelegate else { return }
        let permiso = PermisoMovimientoDelegate(delegado)
        permisoMovimiento = permiso
        webView.uiDelegate = permiso
    }
}

// Mantiene los diálogos nativos de MoviRD en la apariencia elegida para la aplicación.
@objc(AparienciaMoviRDPlugin)
final class AparienciaMoviRDPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "AparienciaMoviRDPlugin"
    let jsName = "AparienciaMoviRD"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "establecer", returnType: CAPPluginReturnPromise)
    ]

    @objc func establecer(_ call: CAPPluginCall) {
        let estilo: UIUserInterfaceStyle
        switch call.getString("modo") {
        case "oscuro": estilo = .dark
        case "claro": estilo = .light
        default: estilo = .unspecified
        }

        DispatchQueue.main.async { [weak self] in
            self?.bridge?.viewController?.overrideUserInterfaceStyle = estilo
            call.resolve()
        }
    }
}

// Capacitor concede el permiso de movimiento automáticamente. WebKit debe preguntarle al usuario
// cuando toca el sensor, y el delegado original sigue atendiendo las demás acciones de la web.
private final class PermisoMovimientoDelegate: NSObject, WKUIDelegate {
    private let delegado: WKUIDelegate

    init(_ delegado: WKUIDelegate) {
        self.delegado = delegado
        super.init()
    }

    func webView(_ webView: WKWebView,
                 requestDeviceOrientationAndMotionPermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(.prompt)
    }

    override func responds(to selector: Selector!) -> Bool {
        super.responds(to: selector) || delegado.responds(to: selector)
    }

    override func forwardingTarget(for selector: Selector!) -> Any? {
        if delegado.responds(to: selector) {
            return delegado
        }
        return super.forwardingTarget(for: selector)
    }
}
