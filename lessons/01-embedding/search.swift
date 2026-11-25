import Foundation
import NaturalLanguage

guard let model = NLEmbedding.sentenceEmbedding(for: .simplifiedChinese) else {
    fputs("当前系统未提供简体中文句向量模型。\n", stderr)
    exit(1)
}

let passages = [
    ("A", "离线时可以查看已下载的笔记。"),
    ("B", "离线时只能看到笔记标题，打开正文需要联网。"),
    ("C", "给笔记添加标签，可以按主题整理。")
]

for question in ["没网时还能查笔记吗？", "断网后能读到笔记正文吗？"] {
    print(question)
    let results = passages.map { label, passage in
        (label, model.distance(between: question, and: passage, distanceType: .cosine))
    }
    for (label, distance) in results.sorted(by: { $0.1 < $1.1 }) {
        print(label, String(format: "%.4f", distance))
    }
}
