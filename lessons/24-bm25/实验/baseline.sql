-- psql 参数 docs 是按片段编号索引的词数组，main 与 miss 由 replay.py 传入。
WITH docs AS (
    SELECT key::int AS id, to_tsvector('simple', (
        SELECT string_agg(word, ' ' ORDER BY n)
        FROM jsonb_array_elements_text(value) WITH ORDINALITY AS words(word, n)
    )) AS body
    FROM jsonb_each(:'docs'::jsonb)
), tokens AS (
    SELECT id, array_agg(lexeme ORDER BY pos) AS words
    FROM docs, unnest(body), unnest(positions) AS pos
    GROUP BY id
), queries(name, q) AS (
    VALUES ('main', to_tsquery('simple', :'main')), ('miss', to_tsquery('simple', :'miss'))
)
SELECT jsonb_object_agg(name, coalesce((
    SELECT jsonb_agg(jsonb_build_object('id', id, 'score', score) ORDER BY score DESC, id)
    FROM (SELECT id, ts_rank(body, q) AS score FROM docs WHERE body @@ q) AS hits
), '[]'::jsonb)) || jsonb_build_object(
    'version', current_setting('server_version_num'),
    'tokens', (SELECT jsonb_object_agg(id, words) FROM tokens)
)
FROM queries;
