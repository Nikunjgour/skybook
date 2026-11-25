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

// Ye function MongoDB se cached connection banata ya existing connection return karta hai. Input: koi nahi (env se MONGODB_URI leta hai). Output: connected Mongoose instance.
export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn) {
    return cached.conn;
  }

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error(
      "MONGODB_URI environment variable .env.local me set nahi hai."
    );
  }

  // Agar connection promise pehle se chal raha hai to naya connection start karne ki jagah wahi reuse karte hain
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(mongoUri, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 5000,
      })
      .then((mongooseInstance) => mongooseInstance);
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
