import { Connection, PublicKey } from "@solana/web3.js";

const QUICKNODE_RPC_URL = "https://smart-young-star.solana-devnet.quiknode.pro/8b22eda346620189a489962c1602c4638a06ec9a/";

const connection = new Connection(QUICKNODE_RPC_URL, "confirmed");

async function getRecentTransactions(limit: number = 10): Promise<void> {
  console.log("Fetching recent transactions from Solana devnet via QuickNode...\n");

  const slot = await connection.getSlot();
  console.log(`Current slot: ${slot}\n`);

  const block = await connection.getBlock(slot, {
    maxSupportedTransactionVersion: 0,
    transactionDetails: "full",
  });

  if (!block) {
    console.log("No block found at current slot");
    return;
  }

  console.log(`Block time: ${block.blockTime ? new Date(block.blockTime * 1000).toISOString() : "N/A"}`);
  console.log(`Transactions in block: ${block.transactions.length}\n`);

  const txsToShow = block.transactions.slice(0, limit);

  for (let i = 0; i < txsToShow.length; i++) {
    const tx = txsToShow[i];
    if (!tx) continue;

    console.log(`--- Transaction ${i + 1} ---`);
    console.log(`Signature: ${tx.transaction.signatures[0]}`);
    console.log(`Fee: ${tx.meta?.fee ?? "N/A"} lamports`);
    console.log(`Status: ${tx.meta?.err ? "Failed" : "Success"}`);
    console.log("");
  }
}

async function getTransactionsByAddress(address: string, limit: number = 10): Promise<void> {
  console.log(`\nFetching transactions for address: ${address}\n`);

  const pubkey = new PublicKey(address);
  const signatures = await connection.getSignaturesForAddress(pubkey, { limit });

  if (signatures.length === 0) {
    console.log("No transactions found for this address");
    return;
  }

  console.log(`Found ${signatures.length} transactions:\n`);

  for (const sig of signatures) {
    console.log(`Signature: ${sig.signature}`);
    console.log(`Slot: ${sig.slot}`);
    console.log(`Block Time: ${sig.blockTime ? new Date(sig.blockTime * 1000).toISOString() : "N/A"}`);
    console.log(`Status: ${sig.err ? "Failed" : "Success"}`);
    console.log(`Memo: ${sig.memo ?? "N/A"}`);
    console.log("");
  }
}

async function getTransactionDetails(signature: string): Promise<void> {
  console.log(`\nFetching transaction details for: ${signature}\n`);

  const tx = await connection.getParsedTransaction(signature, {
    maxSupportedTransactionVersion: 0,
  });

  if (!tx) {
    console.log("Transaction not found");
    return;
  }

  console.log("=== Transaction Details ===");
  console.log(`Slot: ${tx.slot}`);
  console.log(`Block Time: ${tx.blockTime ? new Date(tx.blockTime * 1000).toISOString() : "N/A"}`);
  console.log(`Fee: ${tx.meta?.fee ?? "N/A"} lamports`);
  console.log(`Status: ${tx.meta?.err ? "Failed" : "Success"}`);

  console.log("\n--- Account Keys ---");
  tx.transaction.message.accountKeys.forEach((key, index) => {
    console.log(`  ${index}: ${key.pubkey.toBase58()} (signer: ${key.signer}, writable: ${key.writable})`);
  });

  console.log("\n--- Instructions ---");
  tx.transaction.message.instructions.forEach((ix, index) => {
    console.log(`  Instruction ${index + 1}:`);
    console.log(`    Program: ${ix.programId.toBase58()}`);
    if ("parsed" in ix) {
      console.log(`    Type: ${ix.parsed?.type ?? "unknown"}`);
      console.log(`    Info: ${JSON.stringify(ix.parsed?.info, null, 2)}`);
    }
  });

  if (tx.meta?.logMessages) {
    console.log("\n--- Logs ---");
    tx.meta.logMessages.forEach((log) => {
      console.log(`  ${log}`);
    });
  }
}

async function subscribeToTransactions(): Promise<void> {
  console.log("\nSubscribing to new transactions (WebSocket)...\n");
  console.log("Press Ctrl+C to stop\n");

  connection.onSlotChange((slotInfo) => {
    console.log(`New slot: ${slotInfo.slot} (parent: ${slotInfo.parent}, root: ${slotInfo.root})`);
  });

  // Keep the process running
  await new Promise(() => {});
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0] ?? "recent";

  switch (command) {
    case "recent":
      await getRecentTransactions(parseInt(args[1] ?? "10"));
      break;

    case "address":
      if (!args[1]) {
        console.error("Please provide an address: npx tsx main.ts address <ADDRESS>");
        process.exit(1);
      }
      await getTransactionsByAddress(args[1], parseInt(args[2] ?? "10"));
      break;

    case "tx":
      if (!args[1]) {
        console.error("Please provide a signature: npx tsx main.ts tx <SIGNATURE>");
        process.exit(1);
      }
      await getTransactionDetails(args[1]);
      break;

    case "subscribe":
      await subscribeToTransactions();
      break;

    default:
      console.log("QuickNode Solana Transaction Fetcher");
      console.log("=====================================\n");
      console.log("Usage:");
      console.log("  npx tsx main.ts recent [limit]           - Get recent transactions from latest block");
      console.log("  npx tsx main.ts address <ADDRESS> [limit] - Get transactions for an address");
      console.log("  npx tsx main.ts tx <SIGNATURE>           - Get transaction details");
      console.log("  npx tsx main.ts subscribe                - Subscribe to new slots (WebSocket)");
  }
}

main().catch(console.error);
