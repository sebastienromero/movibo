-- Apply once to the existing cycling database. Existing decisions are preserved.
ALTER TABLE avis ADD COLUMN rejected INTEGER NOT NULL DEFAULT 0
  CHECK(rejected IN (0,1) AND NOT (rejected=1 AND approved=1));
ALTER TABLE avis ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE avis ADD COLUMN moderated_at TEXT;
CREATE TABLE decisions (
  review TEXT NOT NULL REFERENCES avis(id),
  revision INTEGER NOT NULL,
  previous TEXT NOT NULL,
  decision TEXT NOT NULL,
  decided_at TEXT NOT NULL,
  PRIMARY KEY(review,revision)
);
CREATE TRIGGER record_decision AFTER UPDATE OF revision ON avis
WHEN new.revision > old.revision BEGIN
  INSERT INTO decisions VALUES(new.id,new.revision,
    CASE WHEN old.approved THEN 'approved' WHEN old.rejected THEN 'rejected' ELSE 'pending' END,
    CASE WHEN new.approved THEN 'approved' WHEN new.rejected THEN 'rejected' ELSE 'pending' END,
    new.moderated_at);
END;
