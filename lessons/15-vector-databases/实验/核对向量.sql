-- 用 psql -v kb_id=本课知识库ID 传入范围。每一行对应一条实际存储的向量记录。
SELECT jsonb_build_object(
    'pgvector', (SELECT extversion FROM pg_extension WHERE extname = 'vector'),
    'rows', COALESCE(jsonb_agg(jsonb_build_object(
        'knowledge_id', e.knowledge_id,
        'chunk_id', e.chunk_id,
        'chunk_index', c.chunk_index,
        'source_type', e.source_type,
        'dimensions', vector_dims(e.embedding),
        'indexed_text', e.content,
        'same_text', e.content = c.content,
        'vector_sha256', encode(sha256(convert_to(e.embedding::text, 'UTF8')), 'hex')
    ) ORDER BY e.knowledge_id, c.chunk_index), '[]'::jsonb)
)
FROM embeddings AS e
LEFT JOIN chunks AS c ON c.id = e.chunk_id AND c.knowledge_id = e.knowledge_id
WHERE e.knowledge_base_id = :'kb_id';
