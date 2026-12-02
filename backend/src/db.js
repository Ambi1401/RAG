import { MongoClient } from "mongodb";
import dns from "node:dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);

let client;
let database;

async function connectToDatabase() {
  if (database) {
    return database;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI must be set in the environment.");
  }

  client = new MongoClient(uri);
  await client.connect();
  database = client.db(process.env.MONGODB_DB || "rag");
  return database;
}

function getCollection(name) {
  if (!database) {
    throw new Error("The database is not connected.");
  }
  return database.collection(
    name || process.env.MONGODB_COLLECTION || "chunks",
  );
}

async function closeDatabase() {
  if (client) {
    await client.close();
    client = undefined;
    database = undefined;
  }
}

export { closeDatabase, connectToDatabase, getCollection };
