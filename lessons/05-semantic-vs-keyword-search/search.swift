import Foundation
import NaturalLanguage

guard let model = NLEmbedding.sentenceEmbedding(for: .simplifiedChinese, revision: 1) else {
    fputs("当前系统未提供简体中文句向量模型修订版 1。\n", stderr)
    exit(1)
}

let passages = [
    (id: "A", text: "离线时可以查看已下载的笔记。"),
    (id: "B", text: "离线时只能看到笔记标题，打开正文需要联网。"),
    (id: "C", text: "给笔记添加标签，可以按主题整理。"),
    (id: "D", text: "同步错误 4102 表示连接超时，请稍后重试。"),
    (id: "E", text: "同步错误 4120 表示登录失效，请重新登录。"),
]
let queries = ["没网怎么办？", "离线", "4120"]

func tokenize(_ text: String) -> [String] {
    let tokenizer = NLTokenizer(unit: .word)
    tokenizer.string = text
    tokenizer.setLanguage(.simplifiedChinese)
    return tokenizer.tokens(for: text.startIndex..<text.endIndex).map { String(text[$0]) }
}

func encode(_ text: String) -> [Double] {
    guard let vector = model.vector(for: text) else {
        fputs("模型没有返回句向量：\(text)\n", stderr)
        exit(1)
    }
    return vector
}

func cosine(_ query: [Double], _ passage: [Double]) -> Double {
    let dot = zip(query, passage).reduce(0.0) { $0 + $1.0 * $1.1 }
    let queryLength = sqrt(query.reduce(0.0) { $0 + $1 * $1 })
    let passageLength = sqrt(passage.reduce(0.0) { $0 + $1 * $1 })
    return dot / (queryLength * passageLength)
}

let documents = passages.map { passage in
    (id: passage.id, text: passage.text, terms: Set(tokenize(passage.text)), vector: encode(passage.text))
}

print("Mac 简体中文句向量｜revision \(model.revision)｜\(model.dimension) 维")
for document in documents {
    print("资料｜\(document.id)｜\(document.text)")
}

for query in queries {
    let tokens = tokenize(query)
    let queryTerms = Set(tokens)
    let queryVector = encode(query)

    let keywordResults = documents.map { document in
        (id: document.id, hits: queryTerms.intersection(document.terms).sorted())
    }.filter { !$0.hits.isEmpty }.sorted {
        if $0.hits.count == $1.hits.count { return $0.id < $1.id }
        return $0.hits.count > $1.hits.count
    }
    let semanticResults = documents.map { document in
        (id: document.id, score: cosine(queryVector, document.vector))
    }.sorted {
        if $0.score == $1.score { return $0.id < $1.id }
        return $0.score > $1.score
    }

    print("\n查询｜\(query)")
    print("分词｜\(tokens.joined(separator: " / "))")
    if keywordResults.isEmpty {
        print("关键词｜无匹配")
    }
    for result in keywordResults {
        print("关键词｜\(result.id)｜\(result.hits.joined(separator: " / "))")
    }
    for result in semanticResults {
        print("向量｜\(result.id)｜\(String(format: "%.4f", result.score))")
    }
}
