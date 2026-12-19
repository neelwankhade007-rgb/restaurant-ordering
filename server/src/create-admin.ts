import bcrypt from "bcryptjs";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import db from "./database";

const rl = readline.createInterface({ input: stdin, output: stdout });

async function main() {
    const username = (await rl.question("Username (3-40 chars): ")).trim();
    const fullName = (await rl.question("Full name: ")).trim();
    const password = await rl.question("Password (min 8 chars): ");
    rl.close();

    if (username.length < 3 || username.length > 40) {
        throw new Error("Username must be 3 to 40 characters.");
    }
    if (password.length < 8) {
        throw new Error("Password must be at least 8 characters.");
    }

    const existing = db
        .prepare<[string], { id: number }>("SELECT id FROM admin_users WHERE username = ?")
        .get(username);

    if (existing) {
        throw new Error(`Admin "${username}" already exists.`);
    }

    const passwordHash = await bcrypt.hash(password, 12);

    db.prepare(
        "INSERT INTO admin_users (username, password_hash, full_name) VALUES (?, ?, ?)"
    ).run(username, passwordHash, fullName || null);

    console.log(`Admin "${username}" created.`);
}

main().catch((err) => {
    console.error("Error:", err.message);
    process.exit(1);
});