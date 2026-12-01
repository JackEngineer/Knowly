import AppKit
import CoreText
import CryptoKit
import Foundation
import PDFKit

// macOS 本地教学实验。只比较相同原文的两种 PDF 内部形态，不调用 OCR。
// --create-fixtures：由原文生成输入，拒绝覆盖已有输入。
// --record：检查输入并首次保存实际输出；默认只打印复验结果。
let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
let fm = FileManager.default
let textURL = root.appendingPathComponent("教学原文.txt")
let inputDir = root.appendingPathComponent("输入", isDirectory: true)
let textPDF = inputDir.appendingPathComponent("新版说明-文字层.pdf")
let imagePDF = inputDir.appendingPathComponent("新版说明-纯图像.pdf")
let expected = try String(contentsOf: textURL, encoding: .utf8)
    .trimmingCharacters(in: .whitespacesAndNewlines)
let parts = expected.split(separator: "，", maxSplits: 1)
precondition(parts.count == 2, "教学原文应含一个逗号，便于按分句排成两行")
let pageRect = CGRect(x: 0, y: 0, width: 600, height: 240)

func require(_ condition: Bool, _ message: String) throws {
    if !condition {
        throw NSError(domain: "Knowly.SourceCheck", code: 1,
                      userInfo: [NSLocalizedDescriptionKey: message])
    }
}

func pdfContext(_ url: URL) throws -> CGContext {
    var box = pageRect
    let info: [CFString: Any] = [
        kCGPDFContextTitle: "新版说明（自编教学资料 B）",
        kCGPDFContextCreator: "Knowly teaching fixture"
    ]
    guard let context = CGContext(url as CFURL, mediaBox: &box, info as CFDictionary) else {
        throw NSError(domain: "Knowly.SourceCheck", code: 2)
    }
    return context
}

func rasterize(_ page: PDFPage) throws -> CGImage {
    guard let bitmap = CGContext(data: nil, width: 1200, height: 480,
                                 bitsPerComponent: 8, bytesPerRow: 1200 * 4,
                                 space: CGColorSpaceCreateDeviceRGB(),
                                 bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else {
        throw NSError(domain: "Knowly.SourceCheck", code: 3)
    }
    bitmap.setFillColor(CGColor(gray: 1, alpha: 1))
    bitmap.fill(CGRect(x: 0, y: 0, width: 1200, height: 480))
    bitmap.scaleBy(x: 2, y: 2)
    page.draw(with: .mediaBox, to: bitmap)
    guard let image = bitmap.makeImage() else {
        throw NSError(domain: "Knowly.SourceCheck", code: 4)
    }
    return image
}

if CommandLine.arguments.contains("--create-fixtures") {
    try require(!fm.fileExists(atPath: textPDF.path) && !fm.fileExists(atPath: imagePDF.path),
                "输入已存在；为保留实测依据，拒绝覆盖。复验时不要传 --create-fixtures。")
    try fm.createDirectory(at: inputDir, withIntermediateDirectories: true)
    let context = try pdfContext(textPDF)
    context.beginPDFPage(nil)
    context.setFillColor(CGColor(gray: 1, alpha: 1))
    context.fill(pageRect)
    let lines = [String(parts[0]) + "，", String(parts[1])]
    for (index, text) in lines.enumerated() {
        let attributed = NSAttributedString(string: text, attributes: [
            .font: NSFont.systemFont(ofSize: 24),
            .foregroundColor: NSColor.black
        ])
        context.textMatrix = .identity
        context.textPosition = CGPoint(x: 40, y: 140 - index * 42)
        CTLineDraw(CTLineCreateWithAttributedString(attributed), context)
    }
    context.endPDFPage()
    context.closePDF()
    guard let sourceDocument = PDFDocument(url: textPDF),
          let page = sourceDocument.page(at: 0) else {
        throw NSError(domain: "Knowly.SourceCheck", code: 5)
    }
    // PDFPage 不强持有 PDFDocument；绘制期间须显式保留文档，避免空白图像。
    let raster = try withExtendedLifetime(sourceDocument) { try rasterize(page) }
    let imageContext = try pdfContext(imagePDF)
    imageContext.beginPDFPage(nil)
    imageContext.draw(raster, in: pageRect)
    imageContext.endPDFPage()
    imageContext.closePDF()
}

func normalized(_ value: String) -> String {
    value.filter { !$0.isWhitespace }
}

var records: [[String: Any]] = []
for (index, url) in [textPDF, imagePDF].enumerated() {
    let bytes = try Data(contentsOf: url)
    guard let document = PDFDocument(url: url), let page = document.page(at: 0) else {
        throw NSError(domain: "Knowly.SourceCheck", code: 6)
    }
    try require(document.pageCount == 1, "实验输入必须只有一页")
    let raw = page.string
    let clean = normalized(raw ?? "")
    // 分镜用同一处四个字演示文字选区。留存的两份教学原页此处为“打开正文”。
    let excerpt = String(parts[1].prefix(4))
    let selections = document.findString(excerpt, withOptions: [])
    if index == 0 {
        try require(clean == normalized(expected), "文字层PDF未提取到完整教学原文")
        try require(selections.contains { $0.string == excerpt }, "文字版找不到分镜中的文字选区")
    } else {
        try require(clean.isEmpty, "纯图像PDF意外提取到文字；须重新核对输入与方法")
        try require(selections.isEmpty, "纯图像版意外命中了文字选区")
    }
    records.append([
        "source_id": "B", "title": "新版说明", "page": 1,
        "file": "输入/" + url.lastPathComponent,
        "sha256": SHA256.hash(data: bytes).map { String(format: "%02x", $0) }.joined(),
        "page_count": document.pageCount,
        "raw_text_was_nil": raw == nil,
        "raw_text": raw.map { $0 as Any } ?? NSNull(),
        "text_without_whitespace": clean,
        "non_whitespace_character_count": clean.count,
        "matches_expected_text": clean == normalized(expected)
    ])
}
let result: [String: Any] = [
    "experiment": "同一句教学原文，两种PDF内部内容形态",
    "recorded_at": ISO8601DateFormatter().string(from: Date()),
    "operating_system": ProcessInfo.processInfo.operatingSystemVersionString,
    "method": "PDFKit.PDFPage.string；不调用OCR",
    "expected_text": expected,
    "source_record": "来源记录.json",
    "records": records,
    "checks_passed": true
]
let output = try JSONSerialization.data(withJSONObject: result,
                                        options: [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes])
if CommandLine.arguments.contains("--record") {
    let outputURL = root.appendingPathComponent("实验输出.json")
    try require(!fm.fileExists(atPath: outputURL.path), "实测记录已存在；默认运行仅打印复验结果。")
    try (output + Data([0x0A])).write(to: outputURL, options: .atomic)
}
print(String(decoding: output, as: UTF8.self))
