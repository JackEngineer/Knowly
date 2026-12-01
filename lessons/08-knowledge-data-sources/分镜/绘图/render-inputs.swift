// 只读真实PDF并输出静帧素材；不修改实验输入、不提取文字、不运行OCR。
import Foundation
import PDFKit
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let board = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
let lesson = board.deletingLastPathComponent()
let inputs = lesson.appendingPathComponent("实验/输入")
let output = board.appendingPathComponent("素材")
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
for (input, name) in [("新版说明-文字层.pdf", "B-文字层.png"), ("新版说明-纯图像.pdf", "B-纯图像.png")] {
    guard let doc = PDFDocument(url: inputs.appendingPathComponent(input)),
          let page = doc.page(at: 0), doc.pageCount == 1,
          let context = CGContext(data: nil, width: 1200, height: 480, bitsPerComponent: 8,
            bytesPerRow: 1200 * 4, space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else {
        fatalError("无法读取真实单页PDF")
    }
    context.setFillColor(CGColor(gray: 1, alpha: 1))
    context.fill(CGRect(x: 0, y: 0, width: 1200, height: 480))
    context.scaleBy(x: 2, y: 2)
    withExtendedLifetime(doc) { page.draw(with: .mediaBox, to: context) }
    guard let image = context.makeImage(),
          let destination = CGImageDestinationCreateWithURL(output.appendingPathComponent(name) as CFURL,
              UTType.png.identifier as CFString, 1, nil) else { fatalError("无法创建PNG") }
    CGImageDestinationAddImage(destination, image, nil)
    guard CGImageDestinationFinalize(destination) else { fatalError("写入失败") }
    print("已渲染原页：\(name) · 1200×480")
}
