import Foundation
import PDFKit
import Vision
import ImageIO

// 本实验 PDF 只有一个无损 RGB 图像 XObject；直接提取像素，不重绘页面。
func extractFixtureImage(pdf: URL, reference: URL) throws -> CGImage {
    guard let document = CGPDFDocument(pdf as CFURL), document.numberOfPages == 1,
          let page = document.page(at: 1), let pageDictionary = page.dictionary
    else { throw CocoaError(.fileReadCorruptFile) }
    var resources: CGPDFDictionaryRef?
    var objects: CGPDFDictionaryRef?
    var stream: CGPDFStreamRef?
    guard CGPDFDictionaryGetDictionary(pageDictionary, "Resources", &resources),
          let resources,
          CGPDFDictionaryGetDictionary(resources, "XObject", &objects), let objects,
          CGPDFDictionaryGetCount(objects) == 1,
          CGPDFDictionaryGetStream(objects, "Im1", &stream), let stream else {
        throw CocoaError(.fileReadCorruptFile)
    }
    guard let properties = CGPDFStreamGetDictionary(stream) else { throw CocoaError(.fileReadCorruptFile) }
    var subtype: UnsafePointer<CChar>?
    var width = 0, height = 0, bits = 0
    var format = CGPDFDataFormat.raw
    guard CGPDFDictionaryGetName(properties, "Subtype", &subtype), let subtype,
          String(cString: subtype) == "Image",
          CGPDFDictionaryGetInteger(properties, "Width", &width),
          CGPDFDictionaryGetInteger(properties, "Height", &height),
          width == 860, height == 470,
          CGPDFDictionaryGetInteger(properties, "BitsPerComponent", &bits), bits == 8,
          let bytes = CGPDFStreamCopyData(stream, &format), format == .raw,
          CFDataGetLength(bytes) == width * height * 3,
          let source = CGImageSourceCreateWithURL(reference as CFURL, nil),
          let original = CGImageSourceCreateImageAtIndex(source, 0, nil),
          original.width == width, original.height == height,
          original.bitsPerComponent == 8, original.bitsPerPixel == 32,
          original.alphaInfo == .noneSkipLast,
          original.bitmapInfo == CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue),
          let originalBytes = original.dataProvider?.data,
          let provider = CGDataProvider(data: bytes),
          let image = CGImage(width: width, height: height, bitsPerComponent: 8,
              bitsPerPixel: 24, bytesPerRow: width * 3,
              space: original.colorSpace ?? CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGBitmapInfo(rawValue: 0),
              provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent)
    else { throw CocoaError(.fileReadCorruptFile) }
    // ImageIO 将 RGB PNG 展开为 RGBX；逐行去掉填充字节后与 PDF 原始 RGB 比较。
    let decoded = originalBytes as Data
    var rgb = Data(capacity: width * height * 3)
    for y in 0..<height {
        for x in 0..<width {
            let offset = y * original.bytesPerRow + x * 4
            rgb.append(contentsOf: decoded[offset..<(offset + 3)])
        }
    }
    guard rgb == (bytes as Data) else { throw CocoaError(.fileReadCorruptFile) }
    FileHandle.standardError.write(Data("PDF 内嵌图像提取核验：\(width)×\(height)，RGB 像素与清晰 PNG 完全一致。\n".utf8))
    return image
}

let input = URL(fileURLWithPath: #filePath)
    .deletingLastPathComponent()
    .appendingPathComponent("输入", isDirectory: true)
let pdf = input.appendingPathComponent("导出链接-纯图像.pdf")
guard let document = PDFDocument(url: pdf), document.pageCount == 1,
      let page = document.page(at: 0) else {
    throw CocoaError(.fileReadCorruptFile, userInfo: [NSFilePathErrorKey: pdf.path])
}

print("【\(pdf.lastPathComponent)】PDFKit 直接取字")
let extracted = page.string ?? ""
print(extracted.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "（无文字）" : extracted)

let embedded = try extractFixtureImage(pdf: pdf,
    reference: input.appendingPathComponent("导出链接-清晰.png"))

for filename in ["导出链接-清晰.png", "导出链接-模糊.png", "会员续费说明.png"] {
    let request = VNRecognizeTextRequest()
    request.revision = VNRecognizeTextRequestRevision3
    request.recognitionLevel = .accurate
    request.recognitionLanguages = ["zh-Hans", "en-US"]
    request.usesLanguageCorrection = false

    let image = input.appendingPathComponent(filename)
    // 第一组实际识别 PDF 提取图；文件名沿用对应的清晰对照输入。
    let handler = filename == "导出链接-清晰.png"
        ? VNImageRequestHandler(cgImage: embedded, options: [:])
        : VNImageRequestHandler(url: image, options: [:])
    try handler.perform([request])
    let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    print("\n【\(filename)】Vision OCR")
    print(lines.isEmpty ? "（无文字）" : lines.joined(separator: "\n"))
}
