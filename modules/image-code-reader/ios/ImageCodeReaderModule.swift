import CoreImage
import ExpoModulesCore
import ImageIO
import UIKit
import Vision
import VisionKit

/// Reads every barcode / QR code, the printed text and the main color of a card in a still image
/// with Apple Vision. When the card's outline is found, text and color are read from the
/// straightened card only, so the table or hand around it does not leak in.
/// Everything runs on device; the image is never uploaded or stored.
public class ImageCodeReaderModule: Module {
  private var documentScan: DocumentScanDelegate?

  public func definition() -> ModuleDefinition {
    Name("ImageCodeReader")

    Constant("canScanDocuments") { VNDocumentCameraViewController.isSupported }

    // The system document scanner: finds the paper's edges, straightens it and leaves out what
    // is around it. Resolves with a temporary JPEG of the scan (pages stacked), or null if cancelled.
    AsyncFunction("scanDocumentAsync") { (promise: Promise) in
      guard VNDocumentCameraViewController.isSupported else {
        promise.reject("ERR_UNSUPPORTED", "Document scanning is not supported on this device")
        return
      }
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("ERR_NO_VIEW", "No screen to present the scanner from")
        return
      }
      let controller = VNDocumentCameraViewController()
      let delegate = DocumentScanDelegate(promise: promise) { [weak self] in self?.documentScan = nil }
      self.documentScan = delegate
      controller.delegate = delegate
      presenter.present(controller, animated: true)
    }.runOnQueue(.main)

    // A shop receipt: every printed line with its position (so "name ...... price" columns can be
    // paired into rows) plus the codes on it (the e-kassa QR carries the receipt's fiscal id).
    AsyncFunction("readReceiptAsync") { (uri: String, promise: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        guard let image = Self.loadImage(uri), let cgImage = image.cgImage else {
          promise.reject("ERR_IMAGE_LOAD", "Could not load the image")
          return
        }
        let photo = CIImage(cgImage: cgImage).oriented(CGImagePropertyOrientation(image.imageOrientation))
        let barcodes = VNDetectBarcodesRequest()
        try? VNImageRequestHandler(ciImage: photo, options: [:]).perform([barcodes])
        let codes: [String] = (barcodes.results ?? []).compactMap { $0.payloadStringValue }
        let lines = Self.readText(in: photo, receipt: true)
        promise.resolve(["lines": lines, "codes": codes])
      }
    }

    AsyncFunction("analyzeAsync") { (uri: String, promise: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        guard let image = Self.loadImage(uri), let cgImage = image.cgImage else {
          promise.reject("ERR_IMAGE_LOAD", "Could not load the image")
          return
        }

        let orientation = CGImagePropertyOrientation(image.imageOrientation)
        let fullImage = CIImage(cgImage: cgImage).oriented(orientation)

        // 1. Codes are read on the whole photo; 2. the card outline is looked for at the same time.
        let barcodes = VNDetectBarcodesRequest()
        let outline = VNDetectRectanglesRequest()
        outline.minimumAspectRatio = 0.45
        outline.maximumAspectRatio = 0.85
        outline.minimumSize = 0.25
        outline.minimumConfidence = 0.6
        outline.quadratureTolerance = 25
        outline.maximumObservations = 1

        do {
          try VNImageRequestHandler(ciImage: fullImage, options: [:]).perform([barcodes, outline])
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

        // 3. Straighten the card if its outline was found; otherwise use the whole photo.
        var cardImage = fullImage
        var cardFound = false
        if let rect = outline.results?.first {
          let size = fullImage.extent.size
          func point(_ p: CGPoint) -> CIVector { CIVector(x: p.x * size.width, y: p.y * size.height) }
          let filter = CIFilter(name: "CIPerspectiveCorrection")
          filter?.setValue(fullImage, forKey: kCIInputImageKey)
          filter?.setValue(point(rect.topLeft), forKey: "inputTopLeft")
          filter?.setValue(point(rect.topRight), forKey: "inputTopRight")
          filter?.setValue(point(rect.bottomLeft), forKey: "inputBottomLeft")
          filter?.setValue(point(rect.bottomRight), forKey: "inputBottomRight")
          if let corrected = filter?.outputImage, corrected.extent.width > 50, corrected.extent.height > 50 {
            // Keep cards landscape so "top" means the top of the card face.
            cardImage = corrected.extent.height > corrected.extent.width
              ? corrected.oriented(.right) : corrected
            cardImage = cardImage.transformed(
              by: CGAffineTransform(translationX: -cardImage.extent.minX, y: -cardImage.extent.minY))
            cardFound = true
          }
        }

        // 4. Printed text: on the card, and on the whole photo in case the outline was wrong
        //    (e.g. the white barcode label was taken for the card) and the name lies outside it.
        let lines = Self.readText(in: cardImage)
        let allLines = cardFound ? Self.readText(in: fullImage) : lines

        var result: [String: Any] = ["codes": codes, "lines": lines, "allLines": allLines, "cardFound": cardFound]
        if let color = Self.dominantColor(of: cardImage, trimEdges: !cardFound) {
          result["color"] = color
        }
        promise.resolve(result)
      }
    }
  }

  /// Every printed line with its size and position (fractions of the image), plus up to two
  /// alternative readings, which help match stylised brand names.
  private static func readText(in image: CIImage, receipt: Bool = false) -> [[String: Any]] {
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false
    if receipt {
      // No Azerbaijani model exists; Turkish shares most Latin letters, Russian covers Cyrillic.
      request.recognitionLanguages = ["tr-TR", "ru-RU", "en-US"]
    }
    // Receipt rows are small on a long photo; card names are large.
    request.minimumTextHeight = receipt ? 0.004 : 0.015
    if #available(iOS 16.0, *), !receipt {
      request.automaticallyDetectsLanguage = true
    }
    try? VNImageRequestHandler(ciImage: image, options: [:]).perform([request])
    return (request.results ?? []).compactMap { observation in
      let candidates = observation.topCandidates(3)
      guard let best = candidates.first else { return nil }
      let box = observation.boundingBox
      return [
        "text": best.string,
        "confidence": Double(best.confidence),
        "alternatives": candidates.dropFirst().map { $0.string },
        // Vision uses normalized coordinates with the origin at the bottom-left.
        "height": Double(box.height),
        "top": Double(1 - box.maxY),
        "left": Double(box.minX),
        "right": Double(box.maxX),
        // How the printed line climbs or falls across the photo (Δy per Δx, y measured downwards),
        // from the text's own quadrilateral: rows of a tilted receipt are paired along it.
        "slope": Self.slope(of: observation),
      ]
    }
  }

  private static func slope(of observation: VNRecognizedTextObservation) -> Double {
    let dx = observation.topRight.x - observation.topLeft.x
    guard dx > 0.0001 else { return 0 }
    return Double(-(observation.topRight.y - observation.topLeft.y) / dx)
  }

  /// The card's main color as #RRGGBB: the most common color family on the card face, averaged.
  /// Pixels are grouped coarsely (4 bits per channel) so print noise and gradients count together.
  private static func dominantColor(of image: CIImage, trimEdges: Bool) -> String? {
    var extent = image.extent
    // Without a detected outline, look at the middle of the photo where the card usually is.
    extent = extent.insetBy(dx: extent.width * (trimEdges ? 0.2 : 0.06), dy: extent.height * (trimEdges ? 0.2 : 0.08))
    guard extent.width > 4, extent.height > 4 else { return nil }

    let w = 48, h = 30
    let scaled = image.cropped(to: extent)
      .transformed(by: CGAffineTransform(translationX: -extent.minX, y: -extent.minY))
      .transformed(by: CGAffineTransform(scaleX: CGFloat(w) / extent.width, y: CGFloat(h) / extent.height))
    let context = CIContext(options: [.workingColorSpace: NSNull()])
    var pixels = [UInt8](repeating: 0, count: w * h * 4)
    context.render(scaled, toBitmap: &pixels, rowBytes: w * 4,
                   bounds: CGRect(x: 0, y: 0, width: w, height: h), format: .RGBA8,
                   colorSpace: CGColorSpaceCreateDeviceRGB())

    var buckets: [Int: (count: Int, r: Int, g: Int, b: Int)] = [:]
    for i in stride(from: 0, to: pixels.count, by: 4) {
      let r = Int(pixels[i]), g = Int(pixels[i + 1]), b = Int(pixels[i + 2])
      let key = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4)
      let cur = buckets[key] ?? (0, 0, 0, 0)
      buckets[key] = (cur.count + 1, cur.r + r, cur.g + g, cur.b + b)
    }
    guard let top = buckets.values.max(by: { $0.count < $1.count }), top.count > 0 else { return nil }
    return String(format: "#%02X%02X%02X", top.r / top.count, top.g / top.count, top.b / top.count)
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

private final class DocumentScanDelegate: NSObject, VNDocumentCameraViewControllerDelegate {
  private let promise: Promise
  private let done: () -> Void

  init(promise: Promise, done: @escaping () -> Void) {
    self.promise = promise
    self.done = done
  }

  func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFinishWith scan: VNDocumentCameraScan) {
    let pages = (0..<min(scan.pageCount, 3)).map { scan.imageOfPage(at: $0) }
    controller.dismiss(animated: true)
    guard let image = Self.stack(pages), let data = image.jpegData(compressionQuality: 0.9) else {
      promise.resolve(nil)
      done()
      return
    }
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("receipt-scan-\(UUID().uuidString).jpg")
    do {
      try data.write(to: url)
      promise.resolve(url.absoluteString)
    } catch {
      promise.reject("ERR_WRITE", "Could not save the scan")
    }
    done()
  }

  func documentCameraViewControllerDidCancel(_ controller: VNDocumentCameraViewController) {
    controller.dismiss(animated: true)
    promise.resolve(nil)
    done()
  }

  func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFailWithError error: Error) {
    controller.dismiss(animated: true)
    promise.reject("ERR_SCAN", error.localizedDescription)
    done()
  }

  /// A long receipt scanned in parts: the pages one under another.
  private static func stack(_ pages: [UIImage]) -> UIImage? {
    guard let first = pages.first else { return nil }
    if pages.count == 1 { return first }
    let width = pages.map { $0.size.width }.max() ?? first.size.width
    let height = pages.reduce(CGFloat(0)) { $0 + $1.size.height * width / $1.size.width }
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    return UIGraphicsImageRenderer(size: CGSize(width: width, height: height), format: format).image { ctx in
      UIColor.white.setFill()
      ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))
      var y: CGFloat = 0
      for page in pages {
        let h = page.size.height * width / page.size.width
        page.draw(in: CGRect(x: 0, y: y, width: width, height: h))
        y += h
      }
    }
  }
}
