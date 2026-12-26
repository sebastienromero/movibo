CREATE TABLE avis (
 id TEXT PRIMARY KEY NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 segment_ids TEXT NOT NULL CHECK(json_array_length(segment_ids)>0),
 security INTEGER CHECK(security BETWEEN 1 AND 5),
 noise INTEGER CHECK(noise BETWEEN 1 AND 5),
 air INTEGER CHECK(air BETWEEN 1 AND 5),
 flow INTEGER CHECK(flow BETWEEN 1 AND 5),
 inclusion INTEGER CHECK(inclusion BETWEEN 1 AND 5),
 comment TEXT CHECK(length(comment)<=500),
 approved INTEGER NOT NULL DEFAULT 0 CHECK(approved IN (0,1))
) STRICT;

CREATE TABLE segments (
 avis_id TEXT NOT NULL REFERENCES avis(id) ON DELETE CASCADE,
 segment_id TEXT NOT NULL,
 PRIMARY KEY(avis_id, segment_id)
) WITHOUT ROWID;
CREATE INDEX by_segment ON segments(segment_id,avis_id);

CREATE TRIGGER link_segments AFTER INSERT ON avis BEGIN
 INSERT INTO segments SELECT NEW.id,value FROM json_each(NEW.segment_ids);
END;
CREATE TRIGGER immutable_route BEFORE UPDATE OF segment_ids ON avis BEGIN
 SELECT RAISE(ABORT,'Route is immutable');
END;

-- Matches the exported Supabase view. Each scored review has equal weight.
CREATE VIEW notes_par_segment AS
SELECT segment_id, count(*) nombre_avis,
 avg(security) moyenne_security, avg(noise) moyenne_noise, avg(air) moyenne_air,
 avg(flow) moyenne_flow, avg(inclusion) moyenne_inclusion,
 avg((coalesce(security,0)+coalesce(noise,0)+coalesce(air,0)+coalesce(flow,0)+coalesce(inclusion,0))*1.0 /
 ((security IS NOT NULL)+(noise IS NOT NULL)+(air IS NOT NULL)+(flow IS NOT NULL)+(inclusion IS NOT NULL))) moyenne_generale
FROM segments JOIN avis ON avis.id=segments.avis_id
WHERE approved=1 GROUP BY segment_id;

CREATE TABLE attempts (bucket BLOB PRIMARY KEY, minute INTEGER NOT NULL, hits INTEGER NOT NULL);
CREATE INDEX attempts_by_minute ON attempts(minute);
