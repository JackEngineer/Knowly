import CryptoKit
import Foundation
import PDFKit

let folder = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
let file = folder.appendingPathComponent("输入/新版说明.pdf")
let bytes = try Data(contentsOf: file)
guard let document = PDFDocument(data: bytes),
      document.pageCount == 1,
      let page = document.page(at: 0),
      let text = page.string else {
    throw CocoaError(.fileReadCorruptFile)
}

// 留存样本的格线内缘坐标，单位为 PDF 点。原点在左下角。
let columns: [(left: CGFloat, right: CGFloat)] = [(57, 145), (147, 314), (316, 483)]
let rows: [(bottom: CGFloat, top: CGFloat)] = [(623, 670), (576, 622)]
let tableRows = rows.map { row in
    columns.map { column in
        let cell = CGRect(x: column.left, y: row.bottom,
                          width: column.right - column.left, height: row.top - row.bottom)
        return page.selection(for: cell)?.string?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    }
}

let result: [String: Any] = [
    "file": "输入/" + file.lastPathComponent,
    "sha256": SHA256.hash(data: bytes).map { String(format: "%02x", $0) }.joined(),
    "page": 1,
    "page_text": text,
    "table_rows_from_fixed_regions": tableRows,
]
let output = try JSONSerialization.data(withJSONObject: result,
                                        options: [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes])
print(String(decoding: output, as: UTF8.self))
