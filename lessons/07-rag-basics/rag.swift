import Foundation
import NaturalLanguage

struct Passage {
    let id: String
    let title: String
    let text: String

    var labeledText: String { "[\(id)] \(title)：\(text)" }
}

struct GenerateRequest: Encodable {
    let model = "gemma4:e2b"
    let system = "只根据本轮给出的资料回答用户的问题。用简短中文作答，有依据时在句末标出资料编号。资料不足以回答用户的问题时，只回复：根据本轮资料，无法确认。"
    let prompt: String
    let stream = false
    let think = false
    let options = Options()

    struct Options: Encodable {
        let temperature = 0.0
        let seed = 7
        let num_predict = 160
    }
}

struct GenerateResponse: Decodable {
    let response: String
    let done: Bool
    let done_reason: String?
}

enum ExperimentError: Error {
    case missingEmbeddingModel
    case missingVector(String)
    case generationFailed(Int)
    case incompleteAnswer
}

let passages = [
    Passage(id: "A", title: "旧版说明", text: "离线时可以查看已下载的笔记。"),
    Passage(id: "B", title: "新版说明", text: "离线时只能看到笔记标题，打开正文需要联网。"),
    Passage(id: "C", title: "标签说明", text: "给笔记添加标签，可以按主题整理。"),
]
let history = "我用的是新版笔记应用。"
let question = "没网时能打开笔记正文吗？"
let versionTitle = "新版说明"

func unitVector(_ text: String, model: NLEmbedding) throws -> [Double] {
    guard let vector = model.vector(for: text) else {
        throw ExperimentError.missingVector(text)
    }
    let length = sqrt(vector.reduce(0.0) { $0 + $1 * $1 })
    guard length > 0 else { throw ExperimentError.missingVector(text) }
    return vector.map { $0 / length }
}

func runCase(_ caseName: String, candidates: [Passage], selected: [Passage]) async throws {
    let sources = selected.isEmpty ? "（无）" : selected.map(\.labeledText).joined(separator: "\n")
    let input = GenerateRequest(prompt: """
    上一轮：\(history)
    资料：
    \(sources)
    问题：\(question)
    """)

    var request = URLRequest(url: URL(string: "http://127.0.0.1:11434/api/generate")!)
    request.httpMethod = "POST"
    request.timeoutInterval = 120
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.httpBody = try JSONEncoder().encode(input)
    let (data, response) = try await URLSession.shared.data(for: request)
    let status = (response as? HTTPURLResponse)?.statusCode ?? 0
    guard status == 200 else { throw ExperimentError.generationFailed(status) }
    let result = try JSONDecoder().decode(GenerateResponse.self, from: data)
    let reply = result.response.trimmingCharacters(in: .whitespacesAndNewlines)
    guard result.done, result.done_reason == "stop", !reply.isEmpty else {
        throw ExperimentError.incompleteAnswer
    }

    print("\n\(caseName)")
    print("候选｜\(candidates.map(\.id).joined(separator: "、"))")
    print("实际模型输入")
    print("规则：\(input.system)")
    print(input.prompt)
    print("回答｜\(reply)")
}

func main() async throws {
    guard let model = NLEmbedding.sentenceEmbedding(for: .simplifiedChinese, revision: 1) else {
        throw ExperimentError.missingEmbeddingModel
    }

    let query = try unitVector(question, model: model)
    let ranked = try passages.map { passage in
        let vector = try unitVector(passage.text, model: model)
        return (passage: passage, score: zip(query, vector).reduce(0.0) { $0 + $1.0 * $1.1 })
    }.sorted {
        if $0.score == $1.score { return $0.passage.id < $1.passage.id }
        return $0.score > $1.score
    }

    print("Mac 简体中文句向量｜revision \(model.revision)｜\(model.dimension) 维")
    print("查询｜\(question)")
    for entry in ranked {
        print("排名｜\(entry.passage.labeledText)｜\(String(format: "%.4f", entry.score))")
    }

    let topTwo = Array(ranked.prefix(2).map(\.passage))
    let topOne = Array(topTwo.prefix(1))
    // 用户版本已知，教学用资料都带有版本标题。
    try await runCase(
        "正常｜取前两段后按版本选",
        candidates: topTwo,
        selected: topTwo.filter { $0.title == versionTitle }
    )
    try await runCase(
        "检索漏证｜只取第一段",
        candidates: topOne,
        selected: topOne.filter { $0.title == versionTitle }
    )
    try await runCase(
        "组装漏证｜误把第一段直接交给模型",
        candidates: topTwo,
        selected: topOne
    )
}

do {
    try await main()
} catch {
    fputs("实验未跑完：\(error)\n", stderr)
    exit(1)
}
