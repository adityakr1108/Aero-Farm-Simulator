import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("../../cloudflare/migrations/0001_initial.sql", import.meta.url), "utf8"));
db.exec(readFileSync(new URL("../../cloudflare/migrations/0002_email_codes.sql", import.meta.url), "utf8"));

createServer(async (req, res) => {
  const buffers = [];
  for await (const chunk of req) buffers.push(chunk);
  const body = JSON.parse(Buffer.concat(buffers).toString());
  res.setHeader("Content-Type", "application/json");

  if (req.url === "/emails") {
    const parts = body.text.split("\n\n");
    const token = body.subject === "Your AeroFarm sign-in code" ? parts[2] : new URL(parts.at(-1)).searchParams.get("token");
    db.exec("CREATE TABLE IF NOT EXISTS test_mail (id INTEGER PRIMARY KEY, token TEXT)");
    db.prepare("INSERT INTO test_mail(token) VALUES(?)").run(token);
    res.end("{}");
    return;
  }

  if (req.url.includes("/ai/run/")) {
    let result = { response: "Mock AI response" };
    if (req.url.endsWith("/@cf/cloudflare/clef-flash")) {
      if (body.model === "clef-flash" && body.images?.[0]?.startsWith("data:image/jpeg;base64,")) {
        result = { answers: Object.fromEntries(Object.keys(body.questions).map(key => [key, { type: "noul", noul: 0.9 }])) };
      } else {
        result = {};
      }
    } else if (body.prompt?.includes("growing milestones")) {
      const schedule = { tasks: [{ day_offset: 5, title: "Check roots", description: "Inspect seedlings." }] };
      result = { response: "```json\n" + JSON.stringify(schedule) + "\n```" };
    }
    res.end(JSON.stringify({ success: true, result }));
    return;
  }

  try {
    const rows = db.prepare(body.sql).all(...body.params);
    res.end(JSON.stringify({ success: true, result: [{ success: true, results: rows }] }));
  } catch (error) {
    console.error(error.message);
    res.statusCode = 500;
    res.end(JSON.stringify({ success: false, errors: [{ code: 1 }] }));
  }
}).listen(0, "127.0.0.1", function () {
  console.log(this.address().port);
});
