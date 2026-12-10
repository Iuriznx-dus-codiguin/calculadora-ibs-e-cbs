import { createHash } from "node:crypto";
const code = process.argv.slice(2).join("").toUpperCase().replace(/\s/g, "");
if (!code) {
  console.error("Uso: npm run hash CODIGO");
  process.exitCode = 1;
} else {
  console.log(createHash("sha256").update(code).digest("hex"));
}
