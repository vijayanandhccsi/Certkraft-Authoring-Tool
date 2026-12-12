import { dirname, resolve } from "node:path";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { Prisma, PrismaClient } from "@prisma/client";
import { hashPassword } from "../auth/crypto.js";
import type { UserRole } from "../auth/types.js";

const currentDir = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(currentDir, "../../../../.env") });

async function promptLine(question: string): Promise<string> {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    return await rl.question(question);
  } finally {
    rl.close();
  }
}

async function promptHidden(question: string): Promise<string> {
  let muted = false;
  const mutableStdout = new Writable({
    write(chunk: Buffer, encoding: BufferEncoding, callback: () => void) {
      if (!muted) {
        stdout.write(chunk, encoding);
      }
      callback();
    },
  });

  const rl = createInterface({
    input: stdin,
    output: mutableStdout,
    terminal: true,
  });

  try {
    stdout.write(question);
    muted = true;
    const answer = await rl.question("");
    muted = false;
    stdout.write("\n");
    return answer;
  } finally {
    rl.close();
  }
}

async function readPipedLines(): Promise<string[]> {
  const chunks: Buffer[] = [];
  for await (const chunk of stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks).toString("utf8").split(/\r?\n/);
}

async function collectInputs(): Promise<{
  email: string;
  name: string;
  password: string;
  roleInput: string;
}> {
  if (stdin.isTTY) {
    const email = (await promptLine("Email: ")).trim().toLowerCase();
    const name = (await promptLine("Name: ")).trim();
    const password = await promptHidden("Password: ");
    const roleInput = await promptLine("Role (admin/author) [author]: ");
    return { email, name, password, roleInput };
  }

  const lines = await readPipedLines();
  return {
    email: (lines[0] ?? "").trim().toLowerCase(),
    name: (lines[1] ?? "").trim(),
    password: lines[2] ?? "",
    roleInput: lines[3] ?? "",
  };
}

function parseRole(input: string): UserRole | null {
  const normalized = input.trim().toLowerCase();
  if (normalized === "admin" || normalized === "author") {
    return normalized;
  }
  return null;
}

async function main(): Promise<void> {
  const { email, name, password, roleInput } = await collectInputs();

  if (!email || !email.includes("@")) {
    console.error("Error: A valid email address is required.");
    process.exit(1);
  }
  if (!name) {
    console.error("Error: Name is required.");
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("Error: Password must be at least 8 characters.");
    process.exit(1);
  }

  const role = roleInput.trim() === "" ? "author" : parseRole(roleInput);
  if (!role) {
    console.error('Error: Role must be "admin" or "author".');
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });
    console.log("Created user:", user);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      console.error(`Error: A user with email "${email}" already exists.`);
      process.exit(1);
    }
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
