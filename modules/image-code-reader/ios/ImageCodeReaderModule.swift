import ExpoModulesCore
import ImageIO
import UIKit
import Vision

/// Reads every barcode / QR code and the printed text in a still image with Apple Vision.
/// Everything runs on device; the image is never uploaded or stored.
public class ImageCodeReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ImageCodeReader")

    AsyncFunction("analyzeAsync") { (uri: String, promise: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        guard let image = Self.loadImage(uri), let cgImage = image.cgImage else {
          promise.reject("ERR_IMAGE_LOAD", "Could not load the image")
          return
        }

        let barcodes = VNDetectBarcodesRequest()
        let text = VNRecognizeTextRequest()
        text.recognitionLevel = .accurate
        text.usesLanguageCorrection = false

        let handler = VNImageRequestHandler(
          cgImage: cgImage,
          orientation: CGImagePropertyOrientation(image.imageOrientation),
          options: [:]
        )
        do {
          try handler.perform([barcodes, text])
        } catch {
          promise.reject("ERR_VISION", error.localizedDescription)
          return
        }

        let codes: [[String: Any]] = (barcodes.results ?? []).compactMap { observation in
          guard let payload = observation.payloadStringValue, !payload.isEmpty else { return nil }
          let box = observation.boundingBox
          return [
            "type": Self.name(of: observation.symbology),
            "data": payload,
            "area": Double(box.width * box.height),
          ]
        }

        let lines: [[String: Any]] = (text.results ?? []).compactMap { observation in
          guard let candidate = observation.topCandidates(1).first else { return nil }
          let box = observation.boundingBox
          return [
            "text": candidate.string,
            "confidence": Double(candidate.confidence),
            // Vision uses normalized coordinates with the origin at the bottom-left.
            "height": Double(box.height),
            "top": Double(1 - box.maxY),
          ]
        }

        promise.resolve(["codes": codes, "lines": lines])
      }
    }
  }

  private static func loadImage(_ uri: String) -> UIImage? {
    if let url = URL(string: uri), url.isFileURL, let data = try? Data(contentsOf: url) {
      return UIImage(data: data)
    }
    if let data = try? Data(contentsOf: URL(fileURLWithPath: uri)) {
      return UIImage(data: data)
    }
    return nil
  }

  /// Names understood by the JS `fromScannerType` mapping.
  private static func name(of symbology: VNBarcodeSymbology) -> String {
    switch symbology {
    case .qr, .microQR: return "qr"
    case .ean13: return "ean13"
    case .ean8: return "ean8"
    case .upce: return "upc_e"
    case .code128: return "code128"
    case .code39, .code39Checksum, .code39FullASCII, .code39FullASCIIChecksum: return "code39"
    case .code93, .code93i: return "code93"
    case .itf14: return "itf14"
    case .i2of5, .i2of5Checksum: return "itf"
    case .codabar: return "codabar"
    case .pdf417, .microPDF417: return "pdf417"
    case .aztec: return "aztec"
    case .dataMatrix: return "datamatrix"
    default: return symbology.rawValue
    }
  }
}

private extension CGImagePropertyOrientation {
  init(_ orientation: UIImage.Orientation) {
    switch orientation {
    case .up: self = .up
    case .upMirrored: self = .upMirrored
    case .down: self = .down
    case .downMirrored: self = .downMirrored
    case .left: self = .left
    case .leftMirrored: self = .leftMirrored
    case .right: self = .right
    case .rightMirrored: self = .rightMirrored
    @unknown default: self = .up
    }
  }
}
