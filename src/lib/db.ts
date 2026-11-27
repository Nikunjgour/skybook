import dns from "node:dns";
import mongoose from "mongoose";

// Ye interface development hot-reload ke dauran MongoDB connection aur pending promise cache karne ke liye hai
interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

// Global object par typed cache attach karte hain taaki TypeScript strict mode me 'any' use na ho
const globalForMongoose = globalThis as typeof globalThis & {
  mongooseCache?: MongooseCache;
};

// Agar pehle se cache exist nahi karta to naya empty cache initialize karte hain
const cached: MongooseCache = globalForMongoose.mongooseCache ?? {
  conn: null,
  promise: null,
};

if (!globalForMongoose.mongooseCache) {
  globalForMongoose.mongooseCache = cached;
}

// Ye helper Windows DNS SRV block hone par public DNS (8.8.8.8, 1.1.1.1) se mongodb+srv:// URI ko standard mongodb:// URI me convert karta hai. Input: srvUri string. Output: resolved standard MongoDB URI string.
async function resolveSrvToStandardUri(srvUri: string): Promise<string> {
  const parsed = new URL(srvUri);
  const resolver = new dns.promises.Resolver();
  resolver.setServers(["8.8.8.8", "1.1.1.1"]);

  const srvRecords = await resolver.resolveSrv(`_mongodb._tcp.${parsed.hostname}`);
  if (srvRecords.length === 0) {
    throw new Error("No MongoDB SRV records found.");
  }

  const txtRecords = await resolver
    .resolveTxt(parsed.hostname)
    .catch((): string[][] => []);

  const mergedParams = new URLSearchParams();
  // TXT records se default replicaSet aur authSource options add karte hain
  for (const chunk of txtRecords) {
    const txtParams = new URLSearchParams(chunk.join(""));
    txtParams.forEach((value, key) => {
      mergedParams.set(key, value);
    });
  }

  // mongodb+srv hamesha TLS enable rakhta hai jab tak explicitly disable na ho
  if (!mergedParams.has("tls") && !mergedParams.has("ssl")) {
    mergedParams.set("tls", "true");
  }

  // Original URI ke query params (jaise retryWrites, w, appName) ko priority dete hain
  parsed.searchParams.forEach((value, key) => {
    mergedParams.set(key, value);
  });

  const authPart = parsed.username
    ? `${parsed.username}${parsed.password ? `:${parsed.password}` : ""}@`
    : "";
  const hostsPart = srvRecords
    .map((record) => `${record.name}:${record.port}`)
    .join(",");
  const dbPath = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "/";
  const queryString = mergedParams.toString();

  return `mongodb://${authPart}${hostsPart}${dbPath}${queryString ? `?${queryString}` : ""}`;
}

// Ye helper MongoDB connect karta hai aur Windows par querySrv DNS error aane par fallback Resolver use karta hai. Input: mongoUri string. Output: connected Mongoose instance.
async function connectWithFallback(mongoUri: string): Promise<typeof mongoose> {
  const options: mongoose.ConnectOptions = {
    bufferCommands: false,
    serverSelectionTimeoutMS: 8000,
    maxPoolSize: 10,
  };

  if (mongoUri.startsWith("mongodb+srv://")) {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  }

  try {
    return await mongoose.connect(mongoUri, options);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const isSrvDnsError =
      mongoUri.startsWith("mongodb+srv://") &&
      (message.includes("querySrv") || message.includes("ECONNREFUSED"));

    if (!isSrvDnsError) {
      throw error;
    }

    // Next.js runtime me agar driver ka built-in SRV lookup fail ho to direct Resolver fallback chalate hain
    const standardUri = await resolveSrvToStandardUri(mongoUri);
    return await mongoose.connect(standardUri, options);
  }
}

// Ye function MongoDB se cached connection banata ya existing active connection return karta hai (serverless safe). Input: koi nahi (env se MONGODB_URI leta hai). Output: connected Mongoose instance.
export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  // Agar serverless container me purana connection drop ho gaya ho to cache reset karte hain
  if (cached.conn && mongoose.connection.readyState !== 1) {
    cached.conn = null;
    cached.promise = null;
  }

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error(
      "MONGODB_URI environment variable is missing. Please configure it in .env or your deployment environment."
    );
  }

  // Agar connection promise pehle se chal raha hai to naya connection start karne ki jagah wahi reuse karte hain
  if (!cached.promise) {
    cached.promise = connectWithFallback(mongoUri);
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    // Connection fail hone par promise reset karte hain taaki agla request dubara try kar sake
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}
