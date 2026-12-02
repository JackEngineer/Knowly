import Foundation
import PDFKit
import Vision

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

for filename in ["导出链接-清晰.png", "导出链接-模糊.png", "会员续费说明.png"] {
    let request = VNRecognizeTextRequest()
    request.revision = VNRecognizeTextRequestRevision3
    request.recognitionLevel = .accurate
    request.recognitionLanguages = ["zh-Hans", "en-US"]
    request.usesLanguageCorrection = false

    let image = input.appendingPathComponent(filename)
    try VNImageRequestHandler(url: image, options: [:]).perform([request])
    let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    print("\n【\(filename)】Vision OCR")
    print(lines.isEmpty ? "（无文字）" : lines.joined(separator: "\n"))
}
