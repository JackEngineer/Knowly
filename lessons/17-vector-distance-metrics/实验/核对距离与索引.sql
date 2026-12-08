-- 只读核对 WeKnora PostgreSQL 中的 HNSW 索引定义与第 15/16 课 6 条真实向量的 L2 模长
SELECT jsonb_build_object(
  'postgres_version', version(),
  'pgvector_version', (SELECT extversion FROM pg_extension WHERE extname = 'vector'),
  'hnsw_index_1024', (
    SELECT jsonb_build_object(
      'index_name', indexname,
      'index_def', indexdef
    )
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'embeddings'
      AND indexname = 'embeddings_embedding_idx_1024'
  ),
  'table_counts', jsonb_build_object(
    'all_rows', (SELECT count(*) FROM public.embeddings),
    'dimension_1024', (SELECT count(*) FROM public.embeddings WHERE dimension = 1024)
  ),
  'rows', (
    SELECT jsonb_agg(row_to_json(t) ORDER BY t.id)
    FROM (
      SELECT
        e.id,
        e.chunk_id,
        k.title AS knowledge_title,
        c.chunk_index,
        c.start_at,
        c.end_at,
        e.dimension,
        e.embedding::text AS stored_vector_text,
        round(l2_norm(e.embedding)::numeric, 6) AS halfvec_l2_norm,
        encode(sha256(convert_to(e.embedding::text, 'UTF8')), 'hex') AS vector_sha256,
        c.content AS chunk_content,
        e.content AS indexed_text
      FROM public.embeddings e
      JOIN public.chunks c ON c.id = e.chunk_id
      JOIN public.knowledges k ON k.id = e.knowledge_id
      WHERE e.knowledge_base_id = :'kb_id'
      ORDER BY e.id
    ) t
  )
);
