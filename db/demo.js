import { DatabaseSync } from "node:sqlite";
import { proses } from "../src/demo.js";

// Penyimpanan prototipe. Skema relasional untuk dikembangkan tim ada di rancangan.sql.
export function buka(file) {
  const db = new DatabaseSync(file);
  db.exec("CREATE TABLE IF NOT EXISTS simulasi (id INTEGER PRIMARY KEY CHECK (id=1), data TEXT NOT NULL)");
  const read = db.prepare("SELECT data FROM simulasi WHERE id=1");
  const write = db.prepare(
    "INSERT INTO simulasi VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
  );
  return {
    handle(input) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const row = read.get();
        const { state, response } = proses(row ? JSON.parse(row.data) : null, input);
        if (input.form) write.run(JSON.stringify(state));
        db.exec("COMMIT");
        return response;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    close() {
      db.close();
    },
  };
}
