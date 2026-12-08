-- 用 psql -v kb_id=本课知识库ID 传入范围，只读核查 PostgreSQL + pgvector 表结构、索引与存储字节数。
SELECT jsonb_build_object(
    'postgres_version', version(),
    'pgvector_version', (SELECT extversion FROM pg_extension WHERE extname = 'vector'),
    'columns', (
        SELECT jsonb_agg(jsonb_build_object(
            'column_name', a.attname,
            'data_type', format_type(a.atttypid, a.atttypmod),
            'not_null', a.attnotnull,
            'storage', CASE a.attstorage
                WHEN 'p' THEN 'plain'
                WHEN 'e' THEN 'external'
                WHEN 'm' THEN 'main'
                WHEN 'x' THEN 'extended'
                ELSE a.attstorage::text
            END
        ) ORDER BY a.attnum)
        FROM pg_attribute a
        WHERE a.attrelid = 'public.embeddings'::regclass
          AND a.attnum > 0
          AND NOT a.attisdropped
    ),
    'vector_indexes', (
        SELECT jsonb_agg(jsonb_build_object(
            'index_name', indexname,
            'index_def', indexdef
        ) ORDER BY indexname)
        FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename = 'embeddings'
          AND indexdef LIKE '%hnsw%'
    ),
    'rows', (
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'id', e.id,
            'knowledge_id', e.knowledge_id,
            'knowledge_title', k.title,
            'chunk_id', e.chunk_id,
            'chunk_index', c.chunk_index,
            'start_at', c.start_at,
            'end_at', c.end_at,
            'dimension', e.dimension,
            'col_type', pg_typeof(e.embedding)::text,
            'actual_dims', vector_dims(e.embedding),
            'text_bytes', pg_column_size(e.embedding::text),
            'vector_bytes', pg_column_size(e.embedding::vector),
            'halfvec_bytes', pg_column_size(e.embedding),
            'chunk_content', c.content,
            'indexed_text', e.content,
            'vector_sha256', encode(sha256(convert_to(e.embedding::text, 'UTF8')), 'hex')
        ) ORDER BY e.id), '[]'::jsonb)
        FROM embeddings e
        JOIN chunks c ON c.id = e.chunk_id AND c.knowledge_id = e.knowledge_id
        JOIN knowledges k ON k.id = e.knowledge_id
        WHERE e.knowledge_base_id = :'kb_id'
    )
);
