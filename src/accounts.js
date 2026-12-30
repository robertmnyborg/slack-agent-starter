// Sample data source. Replace these two functions with your CRM, database or API.
import { readFile, writeFile } from "node:fs/promises";

const FILE = process.env.ACCOUNTS_FILE ?? new URL("../data/accounts.json", import.meta.url);

export async function getAccounts() {
  return JSON.parse(await readFile(FILE, "utf8"));
}

export async function setStage({ account, stage }) {
  const accounts = await getAccounts();
  if (!Object.hasOwn(accounts, account)) throw new Error(`No account named ${account}`);
  accounts[account].stage = stage;
  await writeFile(FILE, JSON.stringify(accounts, null, 2) + "\n");
}
